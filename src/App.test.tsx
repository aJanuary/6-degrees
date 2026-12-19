import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { Game } from './App';
import { ALPHA, ANN, BETA, BOB, fixture, GAMMA, HUB, wheel } from './game/fixture';
import { startRun } from './game/run';
import { saveRun } from './storage';

beforeEach(() => {
  localStorage.clear();
  saveRun({ ...startRun(fixture, 1), pair: [ALPHA, GAMMA] });
});
afterEach(cleanup);

it('plays a round by keyboard, survives a reload and ends with a summary', async () => {
  const user = userEvent.setup();
  const { unmount } = render(<Game dataset={fixture} />);

  await user.type(screen.getByRole('combobox', { name: 'Actor in Alpha' }), 'ann{Enter}');
  expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Movie with Ann Archer' }));
  await user.keyboard('bet{Enter}');

  unmount();
  render(<Game dataset={fixture} />);
  await user.type(screen.getByRole('combobox', { name: 'Actor in Gamma' }), 'bob{Enter}');

  expect(screen.queryByRole('combobox')).toBeNull();
  const submit = screen.getByRole('button', { name: 'Submit chain for 3 coins' });
  expect(document.activeElement).toBe(submit);
  expect(screen.getByText('Connected. Submitting leaves you with 47 coins.')).toBeTruthy();
  await user.keyboard('{Enter}');
  expect(screen.getByText('Chain submitted for 3 coins. Here’s a new pair.')).toBeTruthy();

  await user.click(screen.getByRole('button', { name: 'End run' }));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Keep playing' }));
  await user.click(screen.getByRole('button', { name: 'End run' }));
  expect(screen.getByRole('heading', { name: 'You made 1 chain' })).toBeTruthy();
  expect(screen.getByText('That’s your first score to beat.')).toBeTruthy();
  expect(screen.getByText('−3')).toBeTruthy();
});

it('explains why an unaffordable chain cannot be submitted', async () => {
  const user = userEvent.setup();
  saveRun({ ...startRun(fixture, 1), pair: [ALPHA, GAMMA], coins: 1, route: [ALPHA, ANN, BETA, BOB, GAMMA] });
  render(<Game dataset={fixture} />);
  expect(
    screen.getByRole('button', { name: 'Reveal link after Alpha needs 5 coins' }),
  ).toHaveProperty('disabled', true);
  await user.type(screen.getByRole('combobox', { name: 'Actor in Alpha' }), 'ann{Enter}');
  await user.keyboard('bet{Enter}bob{Enter}');
  expect(screen.getByText(/you’re 2 coins short/)).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Submit chain needs 3 coins' }));
  expect(screen.getByText(/you’re 2 coins short/)).toBeTruthy();
});

it('reveals links along the route and lists them in the summary', async () => {
  const user = userEvent.setup();
  saveRun({ ...startRun(wheel, 1), pair: [0, 1], route: [0, 5, HUB, 6, 1] });
  render(<Game dataset={wheel} />);

  await user.click(screen.getByRole('button', { name: 'Reveal link after Spoke 0 for 5 coins' }));
  expect(screen.getByText('Revealed Actor 0 for 5 coins.')).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole('combobox', { name: 'Movie with Actor 0' }));
  expect(
    screen.getByRole('button', { name: 'Reveal link after Actor 0 for 5 coins' }),
  ).toBeTruthy();

  await user.type(screen.getByRole('combobox', { name: 'Actor in Spoke 1' }), 'actor{Enter}');
  expect(screen.queryByRole('button', { name: /Reveal link after Actor 1/ })).toBeNull();

  await user.click(screen.getByRole('button', { name: 'End run' }));
  await user.click(screen.getByRole('button', { name: 'End run' }));
  expect(screen.getByText(/^Revealed/).textContent).toBe('Revealed Actor 0');
  expect(screen.getByText('−5')).toBeTruthy();
});
