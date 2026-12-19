import type { Run } from './game/run';

// Change the version whenever the shape of `Run` or the starting coins change.
const RUN_KEY = '6-degrees-legacy:run-v4';
const BEST_KEY = '6-degrees-legacy:best';

// Storage throws when it is full or blocked by privacy settings. The game is
// still playable then, just not remembered.
function read(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

/** Link ids only mean something within the dataset that the run started on. */
export function loadRun(datasetVersion: string): Run | undefined {
  const run = read(RUN_KEY) as Run | null;
  return run?.datasetVersion === datasetVersion ? run : undefined;
}

export function saveRun(run: Run) {
  write(RUN_KEY, run);
}

export interface Best {
  score: number;
  /** The best before the latest run ended, to tell whether that run beat it. */
  previous: number | null;
}

export function loadBest(): Best | undefined {
  return (read(BEST_KEY) as Best | null) ?? undefined;
}

export function recordScore(score: number): Best {
  const previous = loadBest()?.score ?? null;
  const best = { score: Math.max(score, previous ?? 0), previous };
  write(BEST_KEY, best);
  return best;
}
