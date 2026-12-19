/* @scry.entry
id: code.kit-fanout-geometry~5e8da386
kind: code
status: active
weight: 0.7
tags: ["topic:kit-fanout", "kit-fanout", "topic:geometry", "geometry", "hexfan", "hexagon-menu", "radial-menu", "re-centre", "edge-clipping", "back-arrow"]
summary: >
  Pure layout functions of the kit-fanout hexagon menu, with no DOM and
  no React: the six ring offsets, which ring position a slot takes, the
  root frame (placed from the trigger and clamped into bounds), the
  nested frame (a category becomes the centre of a new hexagon where it
  was drawn, with Back on the opposite position, which is the previous
  centre), which positions fit the bounds (Back always drawn), the Back
  arrow angle and the hit test for taps and slides. Also: ring
  positions, rootFrame, nestFrame, drawnPositions, backAngle, hitTest,
  hexagon layout, re-centre on category, edge clipping, four drawn at a
  side edge.
rationale: >
  Keeps the layout rules of the approved Kit mock 1 (hexfan.js,
  code.hexfan-component~ffd1df31) in one place that tests can call
  directly, apart from pointer handling and rendering.
applies: changing re-centre rules, changing edge clipping, changing Back placement, testing hexagon layout
seeded_questions:
  - "How does kit-fanout re-centre a category?"
  - "Where does Back go in kit-fanout?"
  - "kit-fanout edge clipping drawn positions"
depends_on:
  - "code.hexfan-component~ffd1df31"
@scry.entry.end */

/** A node is a category: a label, an icon and slots. */
export interface FanNode<T = unknown> {
  label: string;
  icon?: string;
  /** Slots, five for a full hexagon. null is an empty slot. */
  children: Array<FanItem<T> | null>;
}

/** An item in a slot. An item with children is a category. */
export type FanItem<T = unknown> = {
  label: string;
  icon?: string;
  children?: Array<FanItem<T> | null>;
} & T;

export interface Spacing {
  /** Horizontal offset of the side positions. */
  dx: number;
  /** Vertical step; the top and bottom positions sit at 2 * dy. */
  dy: number;
  /** Width of a bubble's label column. */
  colw: number;
}

export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Point {
  x: number;
  y: number;
}

/** One level of the open fan. */
export interface Frame {
  /** Slot indices from the root to this level's node. [] is the root. */
  path: number[];
  cx: number;
  cy: number;
  /** Ring index of the control (root) or Back (nested levels). */
  ctl: number;
  /** Ring indices that are drawn. */
  drawn: number[];
  /** Where the bubbles fly in from. */
  from: Point;
}

export const DEFAULT_SPACING: Spacing = { dx: 86, dy: 50, colw: 104 };

/**
 * Ring offsets in units of (dx, dy): 0 top, 1 upper right, 2 lower
 * right, 3 bottom, 4 lower left, 5 upper left.
 */
export const RING: ReadonlyArray<readonly [number, number]> = [
  [0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1],
];

/** The ring index slot k takes: slots fill clockwise after the control. */
export function slotRing(ctl: number, k: number): number {
  return (ctl + 1 + k) % 6;
}

/** The slot index at ring position i, or -1 for the control position. */
export function ringSlot(ctl: number, i: number): number {
  const k = (i - ctl - 1 + 12) % 6;
  return k === 5 ? -1 : k;
}

export function ringPos(cx: number, cy: number, i: number, sp: Spacing): Point {
  return { x: cx + RING[i][0] * sp.dx, y: cy + RING[i][1] * sp.dy };
}

export function fits(p: Point, b: Bounds): boolean {
  return p.x >= b.left - 0.5 && p.x <= b.right + 0.5 && p.y >= b.top - 0.5 && p.y <= b.bottom + 0.5;
}

/** Ring indices of a hexagon centred at (cx, cy) that fit; ctl always. */
export function drawnPositions(cx: number, cy: number, ctl: number, b: Bounds, sp: Spacing): number[] {
  return [0, 1, 2, 3, 4, 5].filter((i) => i === ctl || fits(ringPos(cx, cy, i, sp), b));
}

/**
 * The top level. The control at ring index rootAt sits on the anchor;
 * the centre is then clamped so the whole hexagon is inside bounds.
 */
export function rootFrame(anchor: Point, b: Bounds, rootAt: number, sp: Spacing): Frame {
  let cx = anchor.x - RING[rootAt][0] * sp.dx;
  let cy = anchor.y - RING[rootAt][1] * sp.dy;
  cx = Math.max(b.left + sp.dx, Math.min(b.right - sp.dx, cx));
  cy = Math.max(b.top + 2 * sp.dy, Math.min(b.bottom - 2 * sp.dy, cy));
  return { path: [], cx, cy, ctl: rootAt, drawn: [0, 1, 2, 3, 4, 5], from: anchor };
}

/**
 * Opening slot k of frame f. The category becomes the centre of a new
 * hexagon exactly where it was drawn. Back takes the opposite ring
 * position (i + 3), which is the previous centre, the node travelled
 * from. Positions outside bounds are not drawn; Back always is.
 */
export function nestFrame(f: Frame, k: number, b: Bounds, sp: Spacing): Frame {
  const i = slotRing(f.ctl, k);
  const p = ringPos(f.cx, f.cy, i, sp);
  const ctl = (i + 3) % 6;
  return { path: [...f.path, k], cx: p.x, cy: p.y, ctl, drawn: drawnPositions(p.x, p.y, ctl, b, sp), from: p };
}

/** Degrees of the arrow from the centre of f to its Back position. */
export function backAngle(f: Frame, sp: Spacing): number {
  const p = ringPos(f.cx, f.cy, f.ctl, sp);
  return (Math.atan2(p.y - f.cy, p.x - f.cx) * 180) / Math.PI;
}

/** The node at a path from the root. */
export function nodeAt<T>(root: FanNode<T>, path: number[]): FanNode<T> {
  let n: FanNode<T> = root;
  for (const k of path) {
    const next = n.children[k];
    if (!next || !next.children) throw new Error("kit-fanout: path " + path.join("/") + " is not a category");
    n = next as FanNode<T>;
  }
  return n;
}

export interface Target {
  x: number;
  y: number;
}

/** Disc radius and label height used by the hit test, in px. */
export const DISC = 30;
export const LABEL_H = 36;

/**
 * The target under a point. A tap counts only inside a bubble's box (the
 * disc plus its label column). While sliding (fuzzy) the nearest disc
 * within reach also counts, so a slide does not need to land exactly.
 */
export function hitTest<B extends Target>(bubbles: B[], x: number, y: number, sp: Spacing, fuzzy: boolean): B | null {
  // Boxes of neighbouring bubbles overlap a little; the nearest disc wins.
  let inBox: B | null = null;
  let id = Infinity;
  for (const b of bubbles) {
    if (x >= b.x - sp.colw / 2 && x <= b.x + sp.colw / 2 && y >= b.y - DISC && y <= b.y + DISC + LABEL_H) {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < id) {
        id = d;
        inBox = b;
      }
    }
  }
  if (inBox || !fuzzy) return inBox;
  let best: B | null = null;
  let bd = Math.min(44, sp.dy * 0.9);
  for (const b of bubbles) {
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bd) {
      bd = d;
      best = b;
    }
  }
  return best;
}
