import { expect, it } from 'vitest';
import { buildDataset } from './build-dataset';

const person = (key: number, name: string) => ({ key, name });

it('ranks by votes, merges repeat credits and drops movies with no cast', () => {
  const file = buildDataset(
    [
      { title: 'Small', year: 2001, votes: 10, cast: [person(1, 'Lead'), person(2, 'Same Name')] },
      { title: 'Empty', year: 2002, votes: 500, cast: [] },
      {
        title: 'Big', year: 2003, votes: 100,
        cast: [person(3, 'Same Name'), person(1, 'Lead'), person(3, 'Same Name')],
      },
    ],
    500,
    0,
  );
  expect(file.famousCount).toBe(2);
  expect(file.people).toEqual(['Same Name', 'Lead', 'Same Name']);
  expect(file.movies).toEqual([
    ['Big', 2003, [0, 1]],
    ['Small', 2001, [1, 2]],
  ]);
});

it('keeps movies with too few partners, but off the famous list', () => {
  const movie = (title: string, votes: number, ...cast: number[]) => ({
    title, year: 2000, votes, cast: cast.map((key) => person(key, `Actor ${key}`)),
  });
  const file = buildDataset(
    [
      movie('Isolated', 900, 9),
      movie('A', 800, 1),
      movie('B', 700, 1, 2),
      movie('C', 600, 2, 3),
      movie('D', 500, 3),
    ],
    5,
    1,
  );
  expect(file.famousCount).toBe(4);
  expect(file.movies.map(([title]) => title)).toEqual(['A', 'B', 'C', 'D', 'Isolated']);
});
