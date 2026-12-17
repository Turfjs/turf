import type { BBox, Position } from "geojson";
import { distance } from "@turf/distance";
import TinyQueue from "tinyqueue";

interface Cell {
  x: number;
  y: number;
  position: Position;
  cost: number;
  estimate: number;
  parent?: Cell;
}

type Visible = (from: Position, to: Position) => boolean;

// Pull the route taut without introducing an unchecked segment.
function simplify(last: Cell, end: Position, visible: Visible) {
  const path = [end];
  let anchor = end;
  let cell = last;
  while (cell.parent) {
    if (!visible(anchor, cell.parent.position)) {
      anchor = cell.position;
      path.push(anchor);
    }
    cell = cell.parent;
  }
  path.push(cell.position);
  return path.reverse();
}

// Search a grid anchored at the actual start. Materialise only reached cells.
// Costs and the straight-line lower bound use the same great-circle metric.
export function route(
  start: Position,
  end: Position,
  box: BBox,
  step: number,
  visible: Visible
) {
  const [west, south, east, north] = box;
  const dx = step / Math.cos((((start[1] + end[1]) / 2) * Math.PI) / 180);
  const minX =
    Math.floor((Math.min(west, end[0], start[0]) - start[0]) / dx) - 1;
  const maxX =
    Math.ceil((Math.max(east, end[0], start[0]) - start[0]) / dx) + 1;
  const minY =
    Math.floor((Math.min(south, end[1], start[1]) - start[1]) / step) - 1;
  const maxY =
    Math.ceil((Math.max(north, end[1], start[1]) - start[1]) / step) + 1;
  const width = maxX - minX + 1;
  if (!Number.isSafeInteger(width * (maxY - minY + 1))) {
    throw new Error("resolution is too fine for the search area");
  }
  const key = (x: number, y: number) => (y - minY) * width + x - minX;
  const best = new Map<number, number>();
  const queue = new TinyQueue<Cell>([], (a, b) => a.estimate - b.estimate);
  best.set(key(0, 0), 0);
  queue.push({
    x: 0,
    y: 0,
    position: start,
    cost: 0,
    estimate: distance(start, end),
  });

  while (queue.length) {
    const current = queue.pop()!;
    if (current.cost !== best.get(key(current.x, current.y))) continue;
    // A clear link realises this cell's lower bound. Since it was the
    // minimum in the queue, no remaining grid path can improve on it.
    if (visible(current.position, end)) return simplify(current, end, visible);

    for (let y = current.y - 1; y <= current.y + 1; y++) {
      if (y < minY || y > maxY) continue;
      for (let x = current.x - 1; x <= current.x + 1; x++) {
        if (x < minX || x > maxX || (x === current.x && y === current.y))
          continue;
        const position = [start[0] + x * dx, start[1] + y * step];
        if (Math.abs(position[0]) > 180 || Math.abs(position[1]) > 90) continue;
        const id = key(x, y);
        const cost = current.cost + distance(current.position, position);
        if (
          cost >= (best.get(id) ?? Infinity) ||
          !visible(current.position, position)
        )
          continue;
        best.set(id, cost);
        queue.push({
          x,
          y,
          position,
          cost,
          estimate: cost + distance(position, end),
          parent: current,
        });
      }
    }
  }
  throw new Error("No path found at the requested resolution");
}
