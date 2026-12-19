import type { Dataset, NodeId } from './dataset';

export interface Solution {
  links: NodeId[];
  cost: number;
}

// Small enough that a whole chain of obscure links never outweighs one coin.
const OBSCURITY_WEIGHT = 1e-4;

/**
 * Finds the cheapest chain between two movies, preferring better-known links
 * when costs tie. The two movies themselves are free.
 */
export function cheapestChain(
  dataset: Dataset,
  from: NodeId,
  to: NodeId,
  priceOf: (id: NodeId) => number,
): Solution | undefined {
  const distance = new Float64Array(dataset.nodeCount).fill(Infinity);
  const previous = new Int32Array(dataset.nodeCount).fill(-1);
  const heap = new MinHeap();
  distance[from] = 0;
  heap.push(0, from);

  for (let item = heap.pop(); item; item = heap.pop()) {
    const [reached, id] = item;
    if (id === to) {
      break;
    }
    if (reached > distance[id]!) {
      continue;
    }
    for (const next of dataset.neighbours(id)) {
      const step =
        next === to ? 0 : priceOf(next) + dataset.obscurity(next) * OBSCURITY_WEIGHT;
      if (reached + step < distance[next]!) {
        distance[next] = reached + step;
        previous[next] = id;
        heap.push(reached + step, next);
      }
    }
  }

  if (distance[to] === Infinity) {
    return undefined;
  }
  const links = [to];
  while (links[0] !== from) {
    links.unshift(previous[links[0]!]!);
  }
  const cost = links.slice(1, -1).reduce((sum, id) => sum + priceOf(id), 0);
  return { links, cost };
}

class MinHeap {
  private items: [number, NodeId][] = [];

  push(priority: number, id: NodeId) {
    const items = this.items;
    let index = items.length;
    items.push([priority, id]);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (items[parent]![0] <= items[index]![0]) {
        break;
      }
      this.swap(parent, index);
      index = parent;
    }
  }

  pop(): [number, NodeId] | undefined {
    const items = this.items;
    if (items.length === 0) {
      return undefined;
    }
    this.swap(0, items.length - 1);
    const top = items.pop();
    let index = 0;
    while (true) {
      const left = 2 * index + 1;
      const right = left + 1;
      let smallest = index;
      if (left < items.length && items[left]![0] < items[smallest]![0]) {
        smallest = left;
      }
      if (right < items.length && items[right]![0] < items[smallest]![0]) {
        smallest = right;
      }
      if (smallest === index) {
        return top;
      }
      this.swap(smallest, index);
      index = smallest;
    }
  }

  private swap(a: number, b: number) {
    const held = this.items[a]!;
    this.items[a] = this.items[b]!;
    this.items[b] = held;
  }
}
