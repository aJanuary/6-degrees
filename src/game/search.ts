import type { Dataset, NodeId } from './dataset';

export const MIN_QUERY_LENGTH = 3;
export const MAX_SUGGESTIONS = 8;

// Letters that Unicode decomposition leaves intact.
const PLAIN_LETTERS: Record<string, string> = {
  ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ß: 'ss', æ: 'ae', œ: 'oe', ı: 'i', '&': ' and ',
};

export function toWords(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\p{M}'’‘.]/gu, '')
    .replace(/[øłđðþßæœı&]/g, (letter) => PLAIN_LETTERS[letter]!)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
}

export interface SearchResult {
  tooShort: boolean;
  matches: NodeId[];
  /** A match left out because it is already in the chain. */
  alreadyUsed?: NodeId;
}

export function search(
  dataset: Dataset,
  candidates: readonly NodeId[],
  query: string,
  inChain: readonly NodeId[],
): SearchResult {
  // Joining words lets "spiderman" and "spider man" both find "Spider-Man".
  const wanted = toWords(query).join('');
  const tooShort = [...wanted].length < MIN_QUERY_LENGTH;
  const exact: NodeId[] = [];
  const partial: NodeId[] = [];

  if (wanted !== '') {
    for (const id of candidates) {
      const words = toWords(dataset.name(id));
      if (words.join('') === wanted) {
        exact.push(id);
      } else if (!tooShort && words.some((_, i) => words.slice(i).join('').startsWith(wanted))) {
        partial.push(id);
      }
    }
  }

  const found = [...exact, ...partial];
  return {
    tooShort,
    matches: found.filter((id) => !inChain.includes(id)).slice(0, MAX_SUGGESTIONS),
    alreadyUsed: found.find((id) => inChain.includes(id)),
  };
}
