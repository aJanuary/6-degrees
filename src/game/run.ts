import type { Dataset, NodeId } from './dataset';
import { famousRoute, pairableWith } from './pairs';
import { createRandom } from './random';

export const STARTING_COINS = 50;
export const REVEAL_COST = 5;

export type Side = 'top' | 'bottom';

export interface ChainEntry {
  kind: 'chain';
  /** Includes the given movies at both ends. */
  links: NodeId[];
  cost: number;
}

export interface RevealEntry {
  kind: 'reveal';
  side: Side;
  link: NodeId;
  cost: number;
}

export interface Run {
  datasetVersion: string;
  randomState: number;
  coins: number;
  /** How many submitted chains the player has added each link to. */
  uses: Record<NodeId, number>;
  alreadyGiven: NodeId[];
  pair: [NodeId, NodeId];
  /** The connection that reveals follow, including the given movies. */
  route: NodeId[];
  /** Links of the route revealed from each end, ordered towards the gap. */
  revealed: Record<Side, NodeId[]>;
  /** Links added after each given movie, ordered from it towards the gap. */
  top: NodeId[];
  bottom: NodeId[];
  history: (ChainEntry | RevealEntry)[];
  ended: boolean;
}

export function startRun(dataset: Dataset, seed: number): Run {
  return dealPair(dataset, {
    datasetVersion: dataset.version,
    randomState: seed,
    coins: STARTING_COINS,
    uses: {},
    alreadyGiven: [],
    pair: [0, 0],
    route: [],
    revealed: { top: [], bottom: [] },
    top: [],
    bottom: [],
    history: [],
    ended: false,
  });
}

function dealPair(dataset: Dataset, run: Run): Run {
  const random = createRandom(run.randomState);
  const famous = Array.from({ length: dataset.famousCount }, (_, id) => id);
  const unused = famous.filter((id) => !run.alreadyGiven.includes(id));

  for (const pool of [unused, famous]) {
    const firsts = [...pool];
    while (firsts.length > 0) {
      const first = firsts.splice(random.below(firsts.length), 1)[0]!;
      const pairable = pairableWith(dataset, first);
      const seconds = pool.filter((id) => pairable.has(id));
      if (seconds.length > 0) {
        const second = seconds[random.below(seconds.length)]!;
        const previouslyGiven = pool === unused ? run.alreadyGiven : [];
        return {
          ...run,
          randomState: random.state(),
          alreadyGiven: [...previouslyGiven, first, second],
          pair: [first, second],
          route: famousRoute(dataset, [first, second]),
          revealed: { top: [], bottom: [] },
          top: [],
          bottom: [],
        };
      }
    }
  }
  throw new Error('The dataset has no pair of movies the right distance apart');
}

export function tipOf(run: Run, side: Side): NodeId {
  return run[side].at(-1) ?? run.pair[side === 'top' ? 0 : 1];
}

export function isConnected(dataset: Dataset, run: Run): boolean {
  return dataset.areLinked(tipOf(run, 'top'), tipOf(run, 'bottom'));
}

/** Every link placed so far from top to bottom, including the given movies. */
export function linksInOrder(run: Run): NodeId[] {
  return [run.pair[0], ...run.top, ...run.bottom.toReversed(), run.pair[1]];
}

export function priceOf(run: Run, id: NodeId): number {
  return 2 ** (run.uses[id] ?? 0);
}

export function chainCost(run: Run): number {
  return [...run.top, ...run.bottom].reduce((sum, id) => sum + priceOf(run, id), 0);
}

export function chainsMade(run: Run): number {
  return run.history.filter((entry) => entry.kind === 'chain').length;
}

export function addLink(dataset: Dataset, run: Run, side: Side, id: NodeId): Run {
  if (run.ended || isConnected(dataset, run)) {
    throw new Error('This chain cannot take another link');
  }
  if (!dataset.areLinked(tipOf(run, side), id)) {
    throw new Error(`${dataset.name(id)} does not link to ${dataset.name(tipOf(run, side))}`);
  }
  if (linksInOrder(run).includes(id)) {
    throw new Error(`${dataset.name(id)} is already in the chain`);
  }
  return { ...run, [side]: [...run[side], id] };
}

/**
 * Removes a link and whatever it strands. In a connected chain the links
 * beyond it are still held by the other given movie, so only it goes.
 */
export function removeLink(dataset: Dataset, run: Run, id: NodeId): Run {
  if (isConnected(dataset, run)) {
    const added = linksInOrder(run).slice(1, -1);
    const index = added.indexOf(id);
    if (index === -1) {
      return run;
    }
    return {
      ...run,
      top: added.slice(0, index),
      bottom: added.slice(index + 1).reverse(),
    };
  }
  const cut = (links: NodeId[]) => {
    const index = links.indexOf(id);
    return index === -1 ? links : links.slice(0, index);
  };
  return { ...run, top: cut(run.top), bottom: cut(run.bottom) };
}

export function canSubmit(dataset: Dataset, run: Run): boolean {
  return !run.ended && isConnected(dataset, run) && chainCost(run) <= run.coins;
}

export function submitChain(dataset: Dataset, run: Run): Run {
  if (!canSubmit(dataset, run)) {
    throw new Error('This chain cannot be submitted');
  }
  const cost = chainCost(run);
  const uses = { ...run.uses };
  for (const id of [...run.top, ...run.bottom]) {
    uses[id] = (uses[id] ?? 0) + 1;
  }
  return dealPair(dataset, {
    ...run,
    uses,
    coins: run.coins - cost,
    history: [...run.history, { kind: 'chain', links: linksInOrder(run), cost }],
  });
}

/**
 * The link a reveal would add on this side, if one is on offer. The route only
 * continues from the given movie or from links already revealed, so a side
 * holding anything else has left it.
 */
export function nextReveal(run: Run, side: Side): NodeId | undefined {
  const revealed = run.revealed[side];
  const onRoute =
    run[side].length === revealed.length && revealed.every((id, i) => run[side][i] === id);
  if (run.ended || !onRoute) {
    return undefined;
  }
  const fromSide = side === 'top' ? run.route : run.route.toReversed();
  const next = fromSide[revealed.length + 1];
  const alreadyShown = [...run.revealed.top, ...run.revealed.bottom, ...linksInOrder(run)];
  return next === undefined || alreadyShown.includes(next) ? undefined : next;
}

export function canAffordReveal(run: Run): boolean {
  return REVEAL_COST <= run.coins;
}

export function revealLink(dataset: Dataset, run: Run, side: Side): Run {
  const link = nextReveal(run, side);
  if (link === undefined || !canAffordReveal(run)) {
    throw new Error('No reveal is available here');
  }
  return {
    ...addLink(dataset, run, side, link),
    coins: run.coins - REVEAL_COST,
    revealed: { ...run.revealed, [side]: [...run.revealed[side], link] },
    history: [...run.history, { kind: 'reveal', side, link, cost: REVEAL_COST }],
  };
}

export function endRun(run: Run): Run {
  return { ...run, ended: true };
}
