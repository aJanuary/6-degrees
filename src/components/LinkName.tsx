import type { Dataset, NodeId } from '../game/dataset';

export function LinkName({ dataset, id }: { dataset: Dataset; id: NodeId }) {
  if (!dataset.isMovie(id)) {
    return <span>{dataset.name(id)}</span>;
  }
  return (
    <span>
      <cite>{dataset.name(id)}</cite>
      {'\u00a0'}
      <span className="year">({dataset.year(id)})</span>
    </span>
  );
}
