import type { ReactNode } from "react";
import type { Bounds, FanItem, FanNode, Frame, Point, Spacing } from "./geometry";

/** The control drawn on the root level, for example Edit. */
export interface ControlSpec {
  icon: string;
  label: string;
  /** Passed back to onControl. */
  role: string;
}

/** Where a pick happened. k is -1 for the control. */
export interface FanContext<T = unknown> {
  k: number;
  node: FanNode<T>;
  depth: number;
  /** Nodes from the root to the current level. */
  path: FanNode<T>[];
}

export type BubbleRole = "centre" | "control" | "back" | "slot";

/** One drawn position of the current level. */
export interface Bubble<T = unknown> {
  key: string;
  role: BubbleRole;
  x: number;
  y: number;
  /** Ring index, 0 top then clockwise. The centre has none. */
  ring?: number;
  /** Slot index, for role "slot". */
  k?: number;
  /** The slot's item; null for an empty slot. */
  item?: FanItem<T> | null;
  /** The control's role, for role "control". */
  kind?: string;
  /** Degrees of the Back arrow, for role "back". */
  angle?: number;
}

export interface HexFanOptions<T = unknown> {
  /** The top-level node. Its children are the root slots. */
  root: FanNode<T>;
  /** Renders item, category and control icons by name. */
  renderIcon: (name: string, size: number) => ReactNode;
  /** Label under a slot (default: the item's label, or "Add" when empty). */
  renderLabel?: (item: FanItem<T> | null, k: number) => ReactNode;
  /** The control on the root level. Nested levels always draw Back. */
  control?: (depth: number) => ControlSpec | null;
  /** Where the root control sits (default: top centre of the trigger). */
  anchor?: (trigger: HTMLElement) => Point;
  /** Ring index of the root control (default 3, bottom). */
  rootControlAt?: number;
  /** Box the bubble centres must stay inside (default: the viewport). */
  bounds?: () => Bounds;
  spacing?: Partial<Spacing>;
  /** While pressing, resting this long on a category or Back opens it. */
  holdMs?: number;
  /** A non-category item was picked. */
  onChoose?: (item: FanItem<T>, ctx: FanContext<T>) => void;
  /** An empty slot was picked. */
  onEmpty?: (k: number, ctx: FanContext<T>) => void;
  /** The root control was picked. */
  onControl?: (role: string, ctx: FanContext<T>) => void;
  /** A category opened or Back was taken. */
  onNavigate?: (node: FanNode<T>, depth: number) => void;
  onOpen?: () => void;
  onClose?: () => void;
  /** Extra elements drawn in the layer per bubble (badges and the like). */
  renderExtra?: (bubble: Bubble<T>, fan: HexFanApi<T>) => ReactNode;
  /** Extra class names for a bubble. */
  bubbleClassName?: (bubble: Bubble<T>) => string | undefined;
  /** Extra class names for the layer. */
  layerClassName?: string;
  /** Bind Escape: Back, then close (default true). */
  escape?: boolean;
  /** Base z-index of the scrim; the layer is one above (default 3). */
  zIndex?: number;
}

/** Spread on each element that opens the fan. */
export interface TriggerProps {
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  onClick: (e: React.MouseEvent<HTMLElement>) => void;
  "aria-expanded": boolean;
  "aria-haspopup": "menu";
  "data-hf-open": "true" | undefined;
  style: React.CSSProperties;
}

export interface HexFanApi<T = unknown> {
  isOpen: boolean;
  depth: number;
  node: FanNode<T> | null;
  frame: Frame | null;
  bubbles: Bubble<T>[];
  /** Slots of the current level that have no drawn position. */
  hidden: Array<{ k: number; item: FanItem<T> | null }>;
  open: (trigger?: HTMLElement) => void;
  close: () => void;
  back: () => void;
  openCategory: (k: number) => void;
  /** Back on a nested level, close on the root. */
  escape: () => void;
  /** Redraw the current level, optionally pulsing slot `landed`. */
  refresh: (opts?: { landed?: number }) => void;
  getTriggerProps: () => TriggerProps;
  /** The portal with the scrim and the bubbles. Render it once. */
  element: ReactNode;
}
