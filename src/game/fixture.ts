import { createDataset, type DatasetFile } from './dataset';

/**
 * Alpha - Ann - Beta - Bob - Gamma, with Cat offering a second route from
 * Alpha to Beta. Delta shares no one with the rest.
 */
export const fixtureFile: DatasetFile = {
  version: 'fixture',
  famousCount: 4,
  movies: [
    ['Alpha', 2001, [0, 2]],
    ['Gamma', 2003, [1]],
    ['Beta', 2002, [0, 1, 2]],
    ['Delta', 2004, [3]],
  ],
  people: ['Ann Archer', 'Bob Baker', 'Cat Cole', 'Dan Drake'],
};

export const fixture = createDataset(fixtureFile);

export const [ALPHA, GAMMA, BETA, DELTA, ANN, BOB, CAT] = [0, 1, 2, 3, 4, 5, 6] as const;

/**
 * Spokes 0 to 3 each connect to any other through Hub, and to nothing else.
 * Spoke n's one actor has id 5 + n.
 */
export const HUB = 4;
export const wheel = createDataset({
  version: 'wheel',
  famousCount: 5,
  movies: [
    ['Spoke 0', 2000, [0]],
    ['Spoke 1', 2001, [1]],
    ['Spoke 2', 2002, [2]],
    ['Spoke 3', 2003, [3]],
    ['Hub', 2004, [0, 1, 2, 3]],
  ],
  people: ['Actor 0', 'Actor 1', 'Actor 2', 'Actor 3'],
});
