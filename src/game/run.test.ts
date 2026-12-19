import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createDataset } from './dataset';
import { ALPHA, ANN, BETA, BOB, CAT, fixture, GAMMA, HUB, wheel } from './fixture';
import {
  addLink, canAffordReveal, canSubmit, chainCost, chainsMade, endRun, isConnected, linksInOrder, nextReveal,
  priceOf, removeLink, REVEAL_COST, revealLink, startRun, STARTING_COINS, submitChain, tipOf, type Run,
} from './run';

const fresh = (changes: Partial<Run> = {}): Run => ({
  ...startRun(fixture, 1),
  pair: [ALPHA, GAMMA],
  ...changes,
});
const add = (run: Run, side: 'top' | 'bottom', ...ids: number[]) =>
  ids.reduce((current, id) => addLink(fixture, current, side, id), run);

describe('pairs', () => {
  it('only deals connectable pairs that share no actor', () => {
    for (let seed = 0; seed < 50; seed++) {
      expect([...startRun(fixture, seed).pair].sort()).toEqual([ALPHA, GAMMA]);
    }
  });

  it('gives no movie twice until the list runs out', () => {
    const full = createDataset(JSON.parse(readFileSync('public/dataset.json', 'utf8')));
    let run = { ...startRun(full, 7), coins: 1e6 };
    for (let i = 0; i < 5; i++) {
      run = submitChain(full, { ...run, top: run.route.slice(1, -1) });
    }
    expect(run.alreadyGiven).toHaveLength(12);
    expect(new Set(run.alreadyGiven).size).toBe(12);
  });

  it('keeps dealing after the list runs out', () => {
    const run = submitChain(fixture, add(fresh(), 'top', ANN, BETA, BOB));
    expect([...run.pair].sort()).toEqual([ALPHA, GAMMA]);
  });

  it('deals the same sequence for the same seed', () => {
    expect(startRun(fixture, 42)).toEqual(startRun(fixture, 42));
  });
});

describe('building a chain', () => {
  it('joins when built from the top only', () => {
    const run = add(fresh(), 'top', ANN, BETA, BOB);
    expect(isConnected(fixture, run)).toBe(true);
    expect(linksInOrder(run)).toEqual([ALPHA, ANN, BETA, BOB, GAMMA]);
  });

  it('joins when the two sides meet', () => {
    const run = add(add(fresh(), 'bottom', BOB, BETA), 'top', ANN);
    expect(isConnected(fixture, run)).toBe(true);
    expect(linksInOrder(run)).toEqual([ALPHA, ANN, BETA, BOB, GAMMA]);
  });

  it('rejects links that are not in the movie', () => {
    expect(() => add(fresh(), 'top', BOB)).toThrow('does not link');
  });

  it('rejects repeats and links added to a finished chain', () => {
    expect(() => add(fresh(), 'top', ANN, ALPHA)).toThrow('already in the chain');
    expect(() => add(fresh(), 'top', ANN, BETA, BOB, BETA)).toThrow('cannot take');
  });

  it('removing from an open chain also removes what it strands', () => {
    const run = removeLink(fixture, add(fresh(), 'top', ANN, BETA), ANN);
    expect(run.top).toEqual([]);
  });

  it('removing from a connected chain keeps both sides', () => {
    const run = removeLink(fixture, add(fresh(), 'top', ANN, BETA, BOB), ANN);
    expect(run.top).toEqual([]);
    expect(run.bottom).toEqual([BOB, BETA]);
    expect(tipOf(run, 'bottom')).toBe(BETA);
    expect(isConnected(fixture, add(run, 'top', CAT))).toBe(true);
  });
});

describe('coins', () => {
  it('charges only added links, and only on submission', () => {
    const run = add(fresh(), 'top', ANN, BETA, BOB);
    expect(run.coins).toBe(STARTING_COINS);
    expect(chainCost(run)).toBe(3);
    expect(submitChain(fixture, run).coins).toBe(STARTING_COINS - 3);
  });

  it('raises the price of added links but not given movies', () => {
    const run = submitChain(fixture, add(fresh(), 'top', ANN, BETA, BOB));
    expect([ANN, BETA, BOB].map((id) => priceOf(run, id))).toEqual([2, 2, 2]);
    expect([ALPHA, GAMMA, CAT].map((id) => priceOf(run, id))).toEqual([1, 1, 1]);
    expect(chainsMade(run)).toBe(1);
  });

  it('doubles the price with each submitted use', () => {
    let run = fresh();
    const prices = [];
    for (let i = 0; i < 4; i++) {
      prices.push(priceOf(run, ANN));
      run = submitChain(fixture, { ...run, pair: [ALPHA, GAMMA], top: [ANN, BETA, BOB] });
    }
    expect(prices).toEqual([1, 2, 4, 8]);
    expect(run.coins).toBe(STARTING_COINS - 3 * (1 + 2 + 4 + 8));
  });

  it('allows spending the last coin but no more', () => {
    const links = { top: [ANN, BETA, BOB] };
    expect(canSubmit(fixture, fresh({ ...links, coins: 3 }))).toBe(true);
    expect(canSubmit(fixture, fresh({ ...links, coins: 2 }))).toBe(false);
    expect(() => submitChain(fixture, fresh({ ...links, coins: 2 }))).toThrow();
  });

  it('cannot submit an unconnected chain', () => {
    expect(canSubmit(fixture, add(fresh(), 'top', ANN))).toBe(false);
  });

  it('allows nothing after the run ends', () => {
    const run = endRun(add(fresh(), 'top', ANN, BETA, BOB));
    expect(canSubmit(fixture, run)).toBe(false);
    expect(nextReveal(run, 'top')).toBeUndefined();
  });
});

describe('revealing the route', () => {
  // The route is Spoke 0 - Actor 0 - Hub - Actor 1 - Spoke 1.
  const [A0, A1] = [5, 6];
  const spokes = (changes: Partial<Run> = {}): Run => ({
    ...startRun(wheel, 1),
    pair: [0, 1],
    route: [0, A0, HUB, A1, 1],
    ...changes,
  });

  it('deals a route that connects the pair', () => {
    const run = startRun(wheel, 1);
    expect(isConnected(wheel, { ...run, top: run.route.slice(1, -1) })).toBe(true);
  });

  it('starts at either given movie and continues from revealed links', () => {
    let run = revealLink(wheel, spokes(), 'top');
    expect(run.top).toEqual([A0]);
    expect(nextReveal(run, 'top')).toBe(HUB);
    run = revealLink(wheel, run, 'bottom');
    expect(run.bottom).toEqual([A1]);
    run = revealLink(wheel, run, 'top');
    expect(isConnected(wheel, run)).toBe(true);
    expect(linksInOrder(run)).toEqual(run.route);
  });

  it('is not offered after a link the player added, even one on the route', () => {
    const run = addLink(wheel, spokes(), 'top', A0);
    expect(nextReveal(run, 'top')).toBeUndefined();
    expect(nextReveal(run, 'bottom')).toBe(A1);
    expect(() => revealLink(wheel, run, 'top')).toThrow();

    const extended = addLink(wheel, revealLink(wheel, spokes(), 'top'), 'top', HUB);
    expect(nextReveal(extended, 'top')).toBeUndefined();
  });

  it('never charges for the same link twice', () => {
    const removed = removeLink(wheel, revealLink(wheel, spokes(), 'top'), A0);
    expect(nextReveal(removed, 'top')).toBeUndefined();
    expect(nextReveal(addLink(wheel, removed, 'top', A0), 'top')).toBe(HUB);
  });

  it('costs the same each time, on top of the link costs', () => {
    const run = revealLink(wheel, revealLink(wheel, spokes(), 'top'), 'bottom');
    expect(run.coins).toBe(STARTING_COINS - 2 * REVEAL_COST);
    expect(chainCost(run)).toBe(2);
  });

  it('needs enough coins', () => {
    expect(canAffordReveal(spokes({ coins: 5 }))).toBe(true);
    expect(canAffordReveal(spokes({ coins: 4 }))).toBe(false);
    expect(() => revealLink(wheel, spokes({ coins: 4 }), 'top')).toThrow();
  });

  it('starts afresh with the next pair', () => {
    let run = revealLink(wheel, spokes(), 'top');
    run = submitChain(wheel, addLink(wheel, addLink(wheel, run, 'top', HUB), 'top', A1));
    expect(run.revealed).toEqual({ top: [], bottom: [] });
    expect(nextReveal(run, 'top')).toBe(run.route[1]);
  });
});
