import type { CSSProperties, ReactNode } from "react";
import type { FanNode } from "./geometry";
import type { Bubble, HexFanApi, HexFanOptions } from "./types";

const ARROW = (
  <>
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </>
);

/** The Back arrow, Lucide arrow-right rotated to point at Back. */
function BackArrow({ angle }: { angle: number }) {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ transform: "rotate(" + angle.toFixed(1) + "deg)" }} data-hf-arrow={angle.toFixed(1)}>
      {ARROW}
    </svg>
  );
}

interface Props<T> {
  b: Bubble<T>;
  api: HexFanApi<T>;
  opts: HexFanOptions<T>;
  /** The node of the level above, for Back's label. */
  prev: FanNode<T> | null;
  /** The node of the current level. */
  node: FanNode<T>;
  hot: boolean;
  landed: boolean;
  onKey: () => void;
}

export function BubbleView<T>({ b, api, opts, prev, node, hot, landed, onKey }: Props<T>) {
  const f = api.frame!;
  let cls = "hf-bub";
  let icon: ReactNode;
  let label: ReactNode;
  let aria: string;
  if (b.role === "centre") {
    cls += " centre cat";
    icon = opts.renderIcon(node.icon || "folder", 24);
    label = opts.renderLabel ? opts.renderLabel(node as never, -1) : node.label;
    aria = node.label;
  } else if (b.role === "back") {
    cls += " ctl back";
    icon = <BackArrow angle={b.angle ?? 0} />;
    label = "Back";
    aria = "Back to " + (prev ? prev.label : "");
  } else if (b.role === "control") {
    const c = opts.control!(api.depth)!;
    cls += " ctl " + c.role;
    icon = opts.renderIcon(c.icon, 24);
    label = c.label;
    aria = c.label;
  } else {
    const it = b.item ?? null;
    cls += it ? (it.children ? " cat" : " item") : " add";
    icon = opts.renderIcon(it ? it.icon || (it.children ? "folder" : "plus") : "plus", 24);
    label = opts.renderLabel ? opts.renderLabel(it, b.k!) : it ? it.label : "Add";
    aria = it ? it.label : "Add to slot " + (b.k! + 1);
  }
  if (hot) cls += " hot";
  if (landed) cls += " landed";
  const extra = opts.bubbleClassName?.(b);
  if (extra) cls += " " + extra;
  const style = {
    left: b.x + "px",
    top: b.y + "px",
    "--fx": f.from.x - b.x + "px",
    "--fy": f.from.y - b.y + "px",
  } as CSSProperties;
  return (
    <button
      type="button"
      className={cls}
      style={style}
      aria-label={aria}
      role="menuitem"
      tabIndex={b.role === "centre" ? -1 : undefined}
      data-hf-role={b.role}
      data-hf-ring={b.ring}
      data-hf-k={b.k}
      onClick={(e) => {
        // Pointers are handled by the layer; this is keyboard activation.
        if (e.detail === 0 && b.role !== "centre") onKey();
      }}
    >
      <span className="hf-disc">{icon}</span>
      <span className="hf-lab">{label}</span>
    </button>
  );
}
