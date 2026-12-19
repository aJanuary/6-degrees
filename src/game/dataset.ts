/**
 * Movies and people share one number space: movies are 0..movieCount-1 and
 * people follow. Within each kind, a lower id means better known.
 */
export type NodeId = number;

export interface DatasetFile {
  version: string;
  /** The first `famousCount` movies can be given as a pair. */
  famousCount: number;
  /** Title, release year, indexes into `people`. */
  movies: [string, number, number[]][];
  people: string[];
}

export interface Dataset {
  version: string;
  famousCount: number;
  nodeCount: number;
  isMovie(id: NodeId): boolean;
  name(id: NodeId): string;
  /** Undefined for people. */
  year(id: NodeId): number | undefined;
  /** A movie's cast or a person's movies, best known first. */
  neighbours(id: NodeId): readonly NodeId[];
  areLinked(a: NodeId, b: NodeId): boolean;
  /** From 0 for the best known of its kind, up to 1 for the least known. */
  obscurity(id: NodeId): number;
}

export function createDataset(file: DatasetFile): Dataset {
  const movieCount = file.movies.length;
  const nodeCount = movieCount + file.people.length;
  const adjacency: NodeId[][] = Array.from({ length: nodeCount }, () => []);

  file.movies.forEach(([, , cast], movie) => {
    for (const person of cast) {
      adjacency[movie]!.push(movieCount + person);
      adjacency[movieCount + person]!.push(movie);
    }
  });
  for (const list of adjacency) {
    list.sort((a, b) => a - b);
  }

  const isMovie = (id: NodeId) => id < movieCount;
  const neighbours = (id: NodeId) => adjacency[id]!;

  return {
    version: file.version,
    famousCount: file.famousCount,
    nodeCount,
    isMovie,
    neighbours,
    name: (id) => (isMovie(id) ? file.movies[id]![0] : file.people[id - movieCount]!),
    year: (id) => file.movies[id]?.[1],
    areLinked: (a, b) => neighbours(a).includes(b),
    // Logarithmic because fame falls away quickly: ranks 20 and 2,000 are worlds
    // apart, while ranks 50,000 and 52,000 are equally unknown.
    obscurity: (id) =>
      isMovie(id)
        ? Math.log1p(id) / Math.log1p(movieCount)
        : Math.log1p(id - movieCount) / Math.log1p(file.people.length),
  };
}
