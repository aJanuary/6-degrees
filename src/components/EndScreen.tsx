import { Fragment, useEffect, useMemo, useRef } from 'react';
import type { Dataset, NodeId } from '../game/dataset';
import { chainsMade, priceOf, STARTING_COINS, type Run } from '../game/run';
import { cheapestChain } from '../game/solver';
import type { Best } from '../storage';
import { coins, plural } from '../text';
import { CoinAmount } from './CoinAmount';
import { LinkName } from './LinkName';

interface Props {
  dataset: Dataset;
  run: Run;
  best: Best | undefined;
  onNewRun(): void;
}

export function EndScreen({ dataset, run, best, onNewRun }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);
  const score = chainsMade(run);
  const answer = useMemo(
    () => cheapestChain(dataset, ...run.pair, (id) => priceOf(run, id)),
    [dataset, run],
  );

  useEffect(() => heading.current?.focus(), []);

  return (
    <>
      <header>
        <p className="name">6 degrees</p>
      </header>
      <h1 ref={heading} tabIndex={-1} className="score">
        You made {plural(score, 'chain')}
      </h1>
      <p>{bestText(score, best)}</p>
      <div className="actions">
        <button className="primary" onClick={onNewRun}>
          New run
        </button>
      </div>

      {answer && (
        <section>
          <h2>The last pair</h2>
          <p>
            {answer.cost <= run.coins
              ? `You could have connected it for ${coins(answer.cost)}, and you had ${run.coins}:`
              : `You couldn’t have afforded it. The cheapest chain was ${coins(answer.cost)}, and you had ${run.coins}:`}
          </p>
          <ChainText dataset={dataset} links={answer.links} />
        </section>
      )}

      <section>
        <h2>Your run</h2>
        <table>
          <thead className="visually-hidden">
            <tr>
              <th>Round</th>
              <th>Coins</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Starting coins</td>
              <td>
                <CoinAmount coins={STARTING_COINS} />
              </td>
            </tr>
            {run.history.map((entry, index) => (
              <tr key={index}>
                <td>
                  {entry.kind === 'chain' ? (
                    <ChainText dataset={dataset} links={entry.links} />
                  ) : (
                    <p className="revealed">
                      Revealed <LinkName dataset={dataset} id={entry.link} />
                    </p>
                  )}
                </td>
                <td>
                  <CoinAmount coins={entry.cost} spent />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td>Coins left</td>
              <td>
                <CoinAmount coins={run.coins} />
              </td>
            </tr>
          </tfoot>
        </table>
      </section>
    </>
  );
}

function ChainText({ dataset, links }: { dataset: Dataset; links: NodeId[] }) {
  return (
    <p className="chain-text">
      {links.map((id, index) => (
        <Fragment key={id}>
          {index > 0 && '\u00a0– '}
          <LinkName dataset={dataset} id={id} />
        </Fragment>
      ))}
    </p>
  );
}

function bestText(score: number, best: Best | undefined): string {
  if (!best || best.previous === null) {
    return 'That’s your first score to beat.';
  }
  if (score > best.previous) {
    return `That’s a new personal best, up from ${best.previous}.`;
  }
  return `Your personal best is ${best.score}.`;
}
