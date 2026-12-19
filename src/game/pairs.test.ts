import { expect, it } from 'vitest';
import { createDataset } from './dataset';
import { famousRoute, pairableWith } from './pairs';

/** Movies 0 to 5 in a line, each sharing one actor with the next. */
const line = (famousCount: number) =>
  createDataset({
    version: 'line',
    famousCount,
    movies: Array.from({ length: 6 }, (_, i) => [`Movie ${i}`, 2000, i === 0 ? [0] : [i - 1, i]]),
    people: Array.from({ length: 6 }, (_, i) => `Person ${i}`),
  });

it('allows one to three movies in between', () => {
  expect([...pairableWith(line(6), 0)]).toEqual([2, 3, 4]);
});

it('ignores connections that rely on a movie outside the famous list', () => {
  const dataset = createDataset({
    version: 'detour',
    famousCount: 2,
    movies: [
      ['Famous A', 2000, [0]],
      ['Famous B', 2000, [1]],
      ['Obscure', 2000, [0, 1]],
    ],
    people: ['Ann', 'Bob'],
  });
  expect(pairableWith(dataset, 0).size).toBe(0);
});

/** A - B - C - D through famous movies, plus obscure movies as given. */
const withObscure = (...obscureCasts: number[][]) =>
  createDataset({
    version: 'obscure',
    famousCount: 4,
    movies: [[0], [0, 1], [1, 2], [2], ...obscureCasts].map((cast, i) => [`Movie ${i}`, 2000, cast]),
    people: ['Ann', 'Bob', 'Cat', 'Dan'],
  });

it('rejects a pair with a shorter route through an obscure movie', () => {
  expect([...pairableWith(withObscure(), 0)]).toEqual([2, 3]);
  expect([...pairableWith(withObscure([0, 2]), 0)]).toEqual([2]);
});

it('accepts an obscure route that is no shorter', () => {
  expect([...pairableWith(withObscure([0, 3], [3, 2]), 0)]).toEqual([2, 3]);
});

it('routes a pair through famous movies, even when an obscure one ties', () => {
  // Movies 0 and 2 also connect through Ann, obscure movie 4 and Cat.
  const route = famousRoute(withObscure([0, 2]), [0, 2]);
  expect(route).toEqual([0, 5, 1, 6, 2]);
});
