import type { Position } from "geojson";
import { turn } from "./Graph.js";
import type { Face } from "./faces.js";

export interface Segment {
  left: Position;
  right: Position;
  above: Face;
}

// Segments present at the same time have overlapping x ranges. In noded
// linework they cannot cross in their interiors, so their order is fixed.
// Compare at the later left endpoint, using slope for a shared origin.
function compare(a: Segment, b: Segment) {
  if (a === b) return 0;
  if (a.left[0] < b.left[0]) return -turn(a.left, a.right, b.left);
  if (a.left[0] > b.left[0]) return turn(b.left, b.right, a.left);
  return a.left[1] - b.left[1] || turn(a.left, b.right, a.right);
}

export interface ActiveNode {
  segment: Segment;
  height: number;
  lower?: ActiveNode;
  upper?: ActiveNode;
}

function height(node?: ActiveNode) {
  return node?.height ?? 0;
}

function update(node: ActiveNode) {
  node.height = 1 + Math.max(height(node.lower), height(node.upper));
  return node;
}

function rotateLeft(node: ActiveNode) {
  const pivot = node.upper!;
  node.upper = pivot.lower;
  pivot.lower = update(node);
  return update(pivot);
}

function rotateRight(node: ActiveNode) {
  const pivot = node.lower!;
  node.lower = pivot.upper;
  pivot.upper = update(node);
  return update(pivot);
}

function balance(node: ActiveNode) {
  const delta = height(node.lower) - height(node.upper);
  if (delta > 1) {
    const child = node.lower!;
    if (height(child.upper) > height(child.lower))
      node.lower = rotateLeft(child);
    return rotateRight(node);
  }
  if (delta < -1) {
    const child = node.upper!;
    if (height(child.lower) > height(child.upper))
      node.upper = rotateRight(child);
    return rotateLeft(node);
  }
  return update(node);
}

// AVL rotations bound the recursion depth by O(log active segments),
// including when thousands of parallel edges arrive in sorted order.
export function insert(
  node: ActiveNode | undefined,
  segment: Segment
): ActiveNode {
  if (!node) return { segment, height: 1 };
  if (compare(segment, node.segment) < 0)
    node.lower = insert(node.lower, segment);
  else node.upper = insert(node.upper, segment);
  return balance(node);
}

export function remove(
  node: ActiveNode | undefined,
  segment: Segment
): ActiveNode | undefined {
  if (!node) return;
  const order = compare(segment, node.segment);
  if (order < 0) node.lower = remove(node.lower, segment);
  else if (order > 0) node.upper = remove(node.upper, segment);
  else {
    if (!node.lower) return node.upper;
    if (!node.upper) return node.lower;
    let successor = node.upper;
    while (successor.lower) successor = successor.lower;
    node.segment = successor.segment;
    node.upper = remove(node.upper, successor.segment);
  }
  return balance(node);
}

// At the query x, locate the highest segment strictly below the point.
export function faceAt(node: ActiveNode | undefined, point: Position) {
  let face: Face | undefined;
  while (node) {
    const { left, right, above } = node.segment;
    if (turn(left, right, point) > 0) {
      face = above;
      node = node.upper;
    } else node = node.lower;
  }
  return face;
}
