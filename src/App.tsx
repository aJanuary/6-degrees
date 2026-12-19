import { useEffect, useState } from 'react';
import { EndScreen } from './components/EndScreen';
import { Round } from './components/Round';
import { createDataset, type Dataset, type DatasetFile } from './game/dataset';
import { chainsMade, endRun, startRun, type Run } from './game/run';
import { loadBest, loadRun, recordScore, saveRun } from './storage';

export function App() {
  const [dataset, setDataset] = useState<Dataset>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    fetch(`${import.meta.env.BASE_URL}dataset.json`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.json() as Promise<DatasetFile>;
      })
      .then((file) => setDataset(createDataset(file)))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          console.error(error);
          setFailed(true);
        }
      });
    return () => controller.abort();
  }, [attempt]);

  if (failed) {
    return (
      <main>
        <h1>6 degrees</h1>
        <p>The movie list didn’t load. Check your connection, then try again.</p>
        <button className="primary" onClick={() => setAttempt(attempt + 1)}>
          Try again
        </button>
      </main>
    );
  }
  if (!dataset) {
    return (
      <main>
        <h1>6 degrees</h1>
        <p role="status">Loading movies…</p>
      </main>
    );
  }
  return <Game dataset={dataset} />;
}

const newRun = (dataset: Dataset) =>
  startRun(dataset, crypto.getRandomValues(new Uint32Array(1))[0]!);

export function Game({ dataset }: { dataset: Dataset }) {
  const [run, setRun] = useState<Run>(() => loadRun(dataset.version) ?? newRun(dataset));
  const [best, setBest] = useState(loadBest);

  useEffect(() => saveRun(run), [run]);

  return (
    <main>
      {run.ended ? (
        <EndScreen
          dataset={dataset}
          run={run}
          best={best}
          onNewRun={() => setRun(newRun(dataset))}
        />
      ) : (
        <Round
          dataset={dataset}
          run={run}
          isFirstVisit={!best && run.history.length === 0}
          onChange={setRun}
          onEnd={() => {
            setBest(recordScore(chainsMade(run)));
            setRun(endRun(run));
          }}
        />
      )}
      <footer>
        <p>
          Movie data from <a href="https://www.themoviedb.org">TMDB</a>. This product uses the
          TMDB API but is not endorsed or certified by TMDB.
        </p>
      </footer>
    </main>
  );
}
