import { useEffect, useRef, useState } from 'react';
import type { Dataset, NodeId } from '../game/dataset';
import {
  addLink,
  canAffordReveal,
  canSubmit,
  chainCost,
  chainsMade,
  isConnected,
  nextReveal,
  priceOf,
  removeLink,
  REVEAL_COST,
  revealLink,
  STARTING_COINS,
  submitChain,
  tipOf,
  type Run,
  type Side,
} from '../game/run';
import { coins } from '../text';
import { CoinAmount } from './CoinAmount';
import { LinkName } from './LinkName';
import { LinkPicker, Price } from './LinkPicker';

interface Props {
  dataset: Dataset;
  run: Run;
  isFirstVisit: boolean;
  onChange(run: Run): void;
  onEnd(): void;
}

export function Round({ dataset, run, isFirstVisit, onChange, onEnd }: Props) {
  const [confirmingEnd, setConfirmingEnd] = useState(false);
  const [showRules, setShowRules] = useState(isFirstVisit);
  const inputs = {
    top: useRef<HTMLInputElement>(null),
    bottom: useRef<HTMLInputElement>(null),
  };
  const submitButton = useRef<HTMLButtonElement>(null);
  const focusNext = useRef<Side | 'submit'>(null);

  const connected = isConnected(dataset, run);
  const cost = chainCost(run);
  const submittable = canSubmit(dataset, run);

  // The control just used is usually gone after a change, which would drop
  // keyboard focus back to the top of the page.
  useEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (target === 'submit') {
      submitButton.current?.focus();
    } else if (target) {
      inputs[target].current?.focus();
    }
  }, [run]);

  function change(next: Run, side: Side) {
    // On a touch screen, focusing an input opens a keyboard over the chain, so
    // only do that for someone already typing.
    const isTyping = document.activeElement instanceof HTMLInputElement;
    const hasKeyboard = window.matchMedia?.('(pointer: fine)').matches ?? true;
    if (isConnected(dataset, next)) {
      focusNext.current = 'submit';
    } else {
      focusNext.current = isTyping || hasKeyboard ? side : null;
    }
    setConfirmingEnd(false);
    onChange(next);
  }

  const revealButton = (side: Side) => (
    <button
      className="reveal"
      disabled={!canAffordReveal(run)}
      onClick={() => change(revealLink(dataset, run, side), side)}
    >
      Reveal{' '}
      <span className="visually-hidden">link after {dataset.name(tipOf(run, side))}</span>{' '}
      {canAffordReveal(run) ? 'for' : 'needs'} {coins(REVEAL_COST)}
    </button>
  );

  const picker = (side: Side) => (
    <li className={`row gap-${side}`}>
      <LinkPicker
        key={`${chainsMade(run)}-${tipOf(run, side)}`}
        dataset={dataset}
        from={tipOf(run, side)}
        inChain={[...run.pair, ...run.top, ...run.bottom]}
        priceOf={(id) => priceOf(run, id)}
        onPick={(id) => change(addLink(dataset, run, side, id), side)}
        inputRef={inputs[side]}
        action={nextReveal(run, side) !== undefined && revealButton(side)}
      />
    </li>
  );

  const added = (id: NodeId, side: Side) => (
    <li key={id} className={`row link ${dataset.isMovie(id) ? 'movie' : 'person'}`}>
      <LinkName dataset={dataset} id={id} />
      <button
        className="remove"
        aria-label={`Remove ${dataset.name(id)}`}
        onClick={() => change(removeLink(dataset, run, id), side)}
      >
        Remove
      </button>
      <Price coins={priceOf(run, id)} />
    </li>
  );

  const given = (id: NodeId) => (
    <li className="row link movie given">
      <LinkName dataset={dataset} id={id} />
    </li>
  );

  return (
    <>
      <header>
        <h1>6 degrees</h1>
        <dl className="standing">
          <div>
            <dt>Coins</dt>
            <dd>
              <CoinAmount coins={run.coins} />
            </dd>
          </div>
          <div>
            <dt>Chains</dt>
            <dd>{chainsMade(run)}</dd>
          </div>
        </dl>
      </header>

      <details
        className="rules"
        open={showRules}
        onToggle={(event) => setShowRules(event.currentTarget.open)}
      >
        <summary>How to play</summary>
        <p>
          Connect the two movies by naming an actor, then another of their movies, and so on. Work
          from either end.
        </p>
        <p>
          You start with {STARTING_COINS} coins. Every actor and movie starts at 1 coin, and its
          price doubles each time you use it in a chain.
        </p>
        <p>Make as many chains as you can.</p>
      </details>

      <section aria-label="Chain">
        <ol className={connected ? 'chain connected' : 'chain'}>
          {given(run.pair[0])}
          {run.top.map((id) => added(id, 'top'))}
          {!connected && picker('top')}
          {!connected && picker('bottom')}
          {run.bottom.toReversed().map((id) => added(id, 'bottom'))}
          {given(run.pair[1])}
        </ol>
      </section>

      <p role="status" className="status">
        {statusText(dataset, run, connected, cost)}
      </p>

      <div className="actions">
        <button
          ref={submitButton}
          className={cost > run.coins ? 'primary unaffordable' : 'primary'}
          // Not `disabled`: focus lands here on connecting, even when the
          // chain turns out to be unaffordable.
          aria-disabled={!submittable}
          onClick={() => {
            if (submittable) {
              setShowRules(false);
              change(submitChain(dataset, run), 'top');
            }
          }}
        >
          Submit chain
          {cost > 0 && ` ${cost > run.coins ? 'needs' : 'for'} ${coins(cost)}`}
        </button>
        {!confirmingEnd && <button onClick={() => setConfirmingEnd(true)}>End run</button>}
      </div>
      {confirmingEnd && (
        <div className="confirm" role="group" aria-labelledby="confirm-end">
          <p id="confirm-end">End this run? You can’t come back to it.</p>
          <div className="actions">
            <button onClick={onEnd}>End run</button>
            <button autoFocus onClick={() => setConfirmingEnd(false)}>
              Keep playing
            </button>
          </div>
        </div>
      )}
    </>
  );
}

function statusText(dataset: Dataset, run: Run, connected: boolean, cost: number): string {
  if (connected && cost > run.coins) {
    return `Connected, but you’re ${coins(cost - run.coins)} short. Remove a link to try a cheaper route.`;
  }
  if (connected) {
    return `Connected. Submitting leaves you with ${coins(run.coins - cost)}.`;
  }
  const last = run.history.at(-1);
  if (last?.kind === 'chain' && run.top.length + run.bottom.length === 0) {
    return `Chain submitted for ${coins(last.cost)}. Here’s a new pair.`;
  }
  if (last?.kind === 'reveal' && tipOf(run, last.side) === last.link) {
    return `Revealed ${dataset.name(last.link)} for ${coins(last.cost)}.`;
  }
  return 'Connect the two movies to submit.';
}
