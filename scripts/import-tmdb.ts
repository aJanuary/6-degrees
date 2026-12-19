import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { buildDataset, type SourceMovie } from './build-dataset';

const MOVIE_COUNT = 5000;
const FAMOUS_COUNT = 500;
const MIN_PARTNERS = 50;
const PAGE_SIZE = 20;
const CONCURRENCY = 16;
const MAX_ATTEMPTS = 6;
const DOCUMENTARY_GENRE = '99';
const CACHE_DIR = new URL('../.cache/tmdb/', import.meta.url);
const OUTPUT = new URL('../public/dataset.json', import.meta.url);

interface DiscoverPage {
  results: { id: number; title: string; release_date?: string; vote_count: number }[];
}

interface Credits {
  cast: { id: number; name: string; order: number }[];
}

const apiKey = process.env.TMDB_API_KEY;
if (!apiKey) {
  console.error(
    'Set TMDB_API_KEY in .env.local, using a key from https://www.themoviedb.org/settings/api',
  );
  process.exit(1);
}

async function request<T>(path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(`https://api.themoviedb.org/3/${path}`);
  url.search = new URLSearchParams(params).toString();
  const headers: Record<string, string> = { accept: 'application/json' };
  // TMDB issues both a short v3 key and a JWT; they authenticate differently.
  if (apiKey!.startsWith('eyJ')) {
    headers.authorization = `Bearer ${apiKey}`;
  } else {
    url.searchParams.set('api_key', apiKey!);
  }

  for (let attempt = 1; ; attempt++) {
    let failure: string;
    let retryAfter = 0;
    try {
      const response = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
      if (response.ok) {
        return (await response.json()) as T;
      }
      failure = `HTTP ${response.status}`;
      retryAfter = Number(response.headers.get('retry-after')) || 0;
      if (response.status !== 429 && response.status < 500) {
        attempt = MAX_ATTEMPTS;
      }
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
    }
    if (attempt >= MAX_ATTEMPTS) {
      // The path only: the full URL can contain the API key.
      throw new Error(`TMDB request for ${path} failed: ${failure}`);
    }
    const delay = Math.max(retryAfter * 1000, 500 * 2 ** attempt);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}

async function cachedCredits(movieId: number): Promise<Credits> {
  const file = new URL(`${movieId}.json`, CACHE_DIR);
  try {
    return JSON.parse(await readFile(file, 'utf8')) as Credits;
  } catch {
    const { cast } = await request<Credits>(`movie/${movieId}/credits`);
    const credits = { cast: cast.map(({ id, name, order }) => ({ id, name, order })) };
    // Renaming keeps an interrupted import from leaving a half-written entry.
    const partial = new URL(`${movieId}.partial`, CACHE_DIR);
    await writeFile(partial, JSON.stringify(credits));
    await rename(partial, file);
    return credits;
  }
}

async function mapConcurrently<T, R>(
  items: T[],
  label: string,
  work: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  let done = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await work(items[index]!);
        done++;
        if (done % 250 === 0 || done === items.length) {
          console.log(`${label}: ${done}/${items.length}`);
        }
      }
    }),
  );
  return results;
}

await mkdir(CACHE_DIR, { recursive: true });

const pageNumbers = Array.from({ length: Math.ceil(MOVIE_COUNT / PAGE_SIZE) }, (_, i) => i + 1);
const pages = await mapConcurrently(pageNumbers, 'Movie list pages', (page) =>
  request<DiscoverPage>('discover/movie', {
    sort_by: 'vote_count.desc',
    without_genres: DOCUMENTARY_GENRE,
    include_adult: 'false',
    include_video: 'false',
    language: 'en-US',
    page: String(page),
  }),
);

// Votes arriving mid-import can shift a movie onto two pages.
const listed = new Map(pages.flatMap((page) => page.results).map((movie) => [movie.id, movie]));
const released = [...listed.values()].filter((movie) => movie.release_date);

const movies = await mapConcurrently(released, 'Casts', async (movie): Promise<SourceMovie> => {
  const { cast } = await cachedCredits(movie.id);
  return {
    title: movie.title,
    year: Number(movie.release_date!.slice(0, 4)),
    votes: movie.vote_count,
    cast: cast.sort((a, b) => a.order - b.order).map(({ id, name }) => ({ key: id, name })),
  };
});

const dataset = buildDataset(movies, FAMOUS_COUNT, MIN_PARTNERS);
const json = JSON.stringify(dataset);
await writeFile(OUTPUT, json);
console.log(
  `Wrote ${dataset.movies.length} movies (${dataset.famousCount} can be given) and ${dataset.people.length} people ` +
    `(${(json.length / 1e6).toFixed(1)} MB before compression)`,
);
