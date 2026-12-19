import { expect, it } from 'vitest';
import { ALPHA, ANN, BETA, BOB, CAT, DELTA, fixture, GAMMA } from './fixture';
import { cheapestChain } from './solver';

it('prefers the better-known link when costs tie', () => {
  expect(cheapestChain(fixture, ALPHA, GAMMA, () => 1)).toEqual({
    links: [ALPHA, ANN, BETA, BOB, GAMMA],
    cost: 3,
  });
});

it('avoids links whose price has risen', () => {
  expect(cheapestChain(fixture, ALPHA, GAMMA, (id) => (id === ANN ? 2 : 1))).toEqual({
    links: [ALPHA, CAT, BETA, BOB, GAMMA],
    cost: 3,
  });
});

it('reports movies that cannot be connected', () => {
  expect(cheapestChain(fixture, ALPHA, DELTA, () => 1)).toBeUndefined();
});
