import { expect, it } from 'vitest';
import { createDataset } from './dataset';
import { MAX_SUGGESTIONS, search } from './search';

const titles = [
  'Spider-Man', 'The Dark Knight', 'Up', 'Amélie', 'L.A. Confidential', "Ocean's Eleven",
  'Upgrade', 'Julie & Julia', 'Søren', 'Darkest Hour', ...Array.from({ length: 12 }, (_, i) => `Rocky ${i}`),
  'Rocky',
];
const dataset = createDataset({
  version: 'v', famousCount: 0, people: [],
  movies: titles.map((title) => [title, 2000, []]),
});
const all = titles.map((_, id) => id);
const find = (query: string, inChain: number[] = []) =>
  search(dataset, all, query, inChain).matches.map((id) => titles[id]);

it.each([
  ['spiderman', 'Spider-Man'],
  ['spider man', 'Spider-Man'],
  ['amelie', 'Amélie'],
  ['la conf', 'L.A. Confidential'],
  ['oceans', "Ocean's Eleven"],
  ['julie and', 'Julie & Julia'],
  ['soren', 'Søren'],
])('%s finds %s', (query, title) => {
  expect(find(query)).toEqual([title]);
});

it('matches the start of any word, best known first', () => {
  expect(find('dark')).toEqual(['The Dark Knight', 'Darkest Hour']);
  expect(find('night')).toEqual([]);
});

it('needs three letters unless the whole name is shorter', () => {
  expect(search(dataset, all, 'da', [])).toMatchObject({ matches: [], tooShort: true });
  expect(find('up')).toEqual(['Up']);
  expect(find('upg')).toEqual(['Upgrade']);
});

it('puts an exact match first and caps the list', () => {
  expect(find('rocky')[0]).toBe('Rocky');
  expect(find('rocky')).toHaveLength(MAX_SUGGESTIONS);
});

it('leaves out links already in the chain and says which', () => {
  expect(search(dataset, all, 'amelie', [3])).toMatchObject({ matches: [], alreadyUsed: 3 });
});
