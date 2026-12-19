import type { Dataset, NodeId } from './dataset';
import { cheapestChain } from './solver';

export const MIN_MOVIES_BETWEEN = 1;
export const MAX_MOVIES_BETWEEN = 3;

/**
 * The famous movies that can be paired with this one: those an allowed number
 * of famous movies away, with no shorter route through obscure ones.
 *
 * Routes are compared by length, not by a run's current prices. Famous links
 * get dearer as a run goes on, so comparing prices would leave ever fewer pairs.
 */
export function pairableWith(dataset: Dataset, movie: NodeId): Set<NodeId> {
  const viaFamous = moviesBetween(dataset, movie, (id) => id < dataset.famousCount);
  const viaAny = moviesBetween(dataset, movie, () => true);
  const pairable = new Set<NodeId>();
  for (const [id, between] of viaFamous) {
    if (between >= MIN_MOVIES_BETWEEN && between === viaAny.get(id)) {
      pairable.add(id);
    }
  }
  return pairable;
}

/** The fewest movies between this one and each other movie within range. */
function moviesBetween(
  dataset: Dataset,
  start: NodeId,
  isAllowed: (movie: NodeId) => boolean,
): Map<NodeId, number> {
  const found = new Map<NodeId, number>();
  const seen = new Set([start]);
  let frontier = [start];

  for (let between = 0; between <= MAX_MOVIES_BETWEEN; between++) {
    const next: NodeId[] = [];
    for (const from of frontier) {
      for (const person of dataset.neighbours(from)) {
        if (seen.has(person)) {
          continue;
        }
        seen.add(person);
        for (const to of dataset.neighbours(person)) {
          if (!seen.has(to) && isAllowed(to)) {
            seen.add(to);
            found.set(to, between);
            next.push(to);
          }
        }
      }
    }
    frontier = next;
  }
  return found;
}

/** The shortest route between a pair through famous movies, ends included. */
export function famousRoute(dataset: Dataset, [from, to]: [NodeId, NodeId]): NodeId[] {
  const isAllowed = (id: NodeId) => !dataset.isMovie(id) || id < dataset.famousCount;
  const route = cheapestChain(dataset, from, to, (id) => (isAllowed(id) ? 1 : Infinity));
  if (!route) {
    throw new Error(`No famous route from ${dataset.name(from)} to ${dataset.name(to)}`);
  }
  return route.links;
}
