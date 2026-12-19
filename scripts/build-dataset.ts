import { createHash } from 'node:crypto';
import { createDataset, type DatasetFile } from '../src/game/dataset';
import { pairableWith } from '../src/game/pairs';

export interface SourceMovie {
  title: string;
  year: number;
  votes: number;
  /** In billing order. */
  cast: { key: string | number; name: string }[];
}

export function buildDataset(
  sourceMovies: SourceMovie[],
  famousCount: number,
  minPartners: number,
): DatasetFile {
  const ranked = sourceMovies
    .filter((movie) => movie.cast.length > 0)
    .sort((a, b) => b.votes - a.votes);

  // TMDB's own person popularity tracks this week's page views, so fame is
  // derived from how widely seen someone's movies are and how high they billed.
  const people = new Map<string | number, { name: string; fame: number }>();
  for (const movie of ranked) {
    movie.cast.forEach(({ key, name }, billing) => {
      const person = people.get(key) ?? { name, fame: 0 };
      person.fame += movie.votes / (billing + 1);
      people.set(key, person);
    });
  }
  const rankedPeople = [...people].sort(([, a], [, b]) => b.fame - a.fame);
  const indexOf = new Map(rankedPeople.map(([key], index) => [key, index]));

  const content = withoutIsolated(
    {
      famousCount: Math.min(famousCount, ranked.length),
      movies: ranked.map((movie): DatasetFile['movies'][number] => [
        movie.title,
        movie.year,
        // One person can be credited several times for different roles.
        [...new Set(movie.cast.map(({ key }) => indexOf.get(key)!))],
      ]),
      people: rankedPeople.map(([, person]) => person.name),
    },
    minPartners,
  );
  const version = createHash('sha256').update(JSON.stringify(content)).digest('hex').slice(0, 12);
  return { version, ...content };
}

type Content = Omit<DatasetFile, 'version'>;

/**
 * Takes movies with too few possible partners off the famous list, where they
 * would keep coming up opposite the same few others.
 */
function withoutIsolated(content: Content, minPartners: number): Content {
  const dataset = createDataset({ ...content, version: '' });
  const famous = content.movies.slice(0, content.famousCount);
  const isIsolated = famous.map((_, id) => pairableWith(dataset, id).size < minPartners);
  if (!isIsolated.includes(true)) {
    return content;
  }
  const kept = famous.filter((_, id) => !isIsolated[id]);
  const dropped = famous.filter((_, id) => isIsolated[id]);
  // Repeats because the remaining movies may have been paired with, or
  // connected through, the ones just dropped.
  return withoutIsolated(
    {
      ...content,
      famousCount: kept.length,
      movies: [...kept, ...dropped, ...content.movies.slice(content.famousCount)],
    },
    minPartners,
  );
}
