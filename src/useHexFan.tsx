/* @scry.entry
id: code.kit-fanout-component~f8c89cdf
kind: code
status: active
weight: 0.8
tags: ["topic:kit-fanout", "kit-fanout", "topic:react", "react", "topic:components", "components", "hexfan", "hexagon-menu", "radial-menu", "press-and-slide", "tap-through", "useHexFan"]
summary: >
  useHexFan, the React hook of @prmichaelsen/kit-fanout. It returns
  trigger props for any number of triggers, a portal element with the
  scrim and bubbles, and open, close, back, openCategory, escape and
  refresh. One instance takes both gestures: tap through slot by slot,
  or press, slide and lift, with resting on a category or Back opening
  it, into nested categories. Items, labels, icons, the control and the
  choose, empty, control and navigate callbacks come from the caller;
  nothing is Kit-specific. Port of hexfan.js from the approved Kit
  mock 1. Also: useHexFan, HexFan hook, trigger props, getTriggerProps,
  portal, pointer gestures, dwell to open, lift to pick, Escape back,
  keyboard activation, landed pulse.
rationale: >
  The originator asked for the Kit hexagon fanout to be extracted as a
  standalone package for future use, following the Periscope precedent
  (directive 22d7210a, 2026-12-19). This hook is that package's core.
applies: using the hexagon fanout in React, changing fanout gestures, adding a fanout trigger, debugging tap or slide picks
seeded_questions:
  - "How do I use kit-fanout in React?"
  - "useHexFan options and return value"
  - "kit-fanout press slide lift gesture"
depends_on:
  - "code.kit-fanout-geometry~5e8da386"
  - "code.hexfan-component~ffd1df31"
@scry.entry.end */
import { useCallback, useEffect, useReducer, useRef } from "react";
import { createPortal } from "react-dom";
import {
  DEFAULT_SPACING, backAngle, hitTest, nestFrame, nodeAt, ringPos, rootFrame, slotRing,
  type Bounds, type FanItem, type FanNode, type Frame, type Spacing,
} from "./geometry";
import { BubbleView } from "./BubbleView";
import type { Bubble, FanContext, HexFanApi, HexFanOptions, TriggerProps } from "./types";

interface Track {
  x: number;
  y: number;
  moved: boolean;
  fromTrigger: boolean;
  wasOpen: boolean;
  /** A dwell opened a category or took Back during this press. */
  nav: boolean;
}

function defaultBounds(sp: Spacing): Bounds {
  return { left: sp.colw / 2 + 4, right: innerWidth - sp.colw / 2 - 4, top: 40, bottom: innerHeight - 72 };
}

function defaultAnchor(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top };
}

export function useHexFan<T = unknown>(options: HexFanOptions<T>): HexFanApi<T> {
  const o = useRef(options);
  o.current = options;
  const sp: Spacing = { ...DEFAULT_SPACING, ...options.spacing };
  const spRef = useRef(sp);
  spRef.current = sp;

  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const stack = useRef<Frame[]>([]);
  const track = useRef<Track | null>(null);
  const hot = useRef<string | null>(null);
  const dwell = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const seq = useRef(0);
  const landed = useRef<number | null>(null);

  const bounds = () => (o.current.bounds ? o.current.bounds() : defaultBounds(spRef.current));
  const cur = () => stack.current[stack.current.length - 1];

  /** Drops levels whose path no longer leads to a category. */
  const trimStack = () => {
    while (stack.current.length > 1) {
      try {
        nodeAt(o.current.root, cur().path);
        return;
      } catch {
        stack.current.pop();
      }
    }
  };

  const layout = (): { bubbles: Bubble<T>[]; hidden: Array<{ k: number; item: FanItem<T> | null }> } => {
    const bubbles: Bubble<T>[] = [];
    const hidden: Array<{ k: number; item: FanItem<T> | null }> = [];
    if (!stack.current.length) return { bubbles, hidden };
    trimStack();
    const f = cur();
    const depth = stack.current.length - 1;
    const node = nodeAt(o.current.root, f.path);
    const s = spRef.current;
    const tag = seq.current + "-";
    if (depth > 0) bubbles.push({ key: tag + "centre", role: "centre", x: f.cx, y: f.cy });
    const cp = ringPos(f.cx, f.cy, f.ctl, s);
    if (depth > 0) {
      bubbles.push({ key: tag + "back", role: "back", x: cp.x, y: cp.y, ring: f.ctl, angle: backAngle(f, s) });
    } else {
      const c = o.current.control ? o.current.control(depth) : null;
      if (c) bubbles.push({ key: tag + "control", role: "control", x: cp.x, y: cp.y, ring: f.ctl, kind: c.role });
    }
    node.children.forEach((item, k) => {
      const i = slotRing(f.ctl, k);
      if (f.drawn.indexOf(i) < 0) {
        hidden.push({ k, item });
        return;
      }
      const p = ringPos(f.cx, f.cy, i, s);
      bubbles.push({ key: tag + "slot" + i, role: "slot", x: p.x, y: p.y, ring: i, k, item });
    });
    return { bubbles, hidden };
  };

  const ctxOf = (k: number): FanContext<T> => ({
    k,
    node: nodeAt(o.current.root, cur().path),
    depth: stack.current.length - 1,
    path: stack.current.map((f) => nodeAt(o.current.root, f.path)),
  });

  const isOpen = () => stack.current.length > 0;
  const bump = () => {
    seq.current += 1;
    landed.current = null;
    hot.current = null;
    clearTimeout(dwell.current);
  };

  const open = (trigger?: HTMLElement) => {
    if (isOpen()) return;
    const el = trigger ?? document.querySelector<HTMLElement>("[data-hf-trigger]") ?? document.body;
    const a = (o.current.anchor ?? defaultAnchor)(el);
    stack.current = [rootFrame(a, bounds(), o.current.rootControlAt ?? 3, spRef.current)];
    bump();
    rerender();
    o.current.onOpen?.();
  };
  const close = () => {
    if (!isOpen()) return;
    stack.current = [];
    track.current = null;
    bump();
    rerender();
    o.current.onClose?.();
  };
  const navigated = () => {
    bump();
    rerender();
    const f = cur();
    o.current.onNavigate?.(nodeAt(o.current.root, f.path), stack.current.length - 1);
  };
  const openCategory = (k: number) => {
    if (!isOpen()) return;
    stack.current = [...stack.current, nestFrame(cur(), k, bounds(), spRef.current)];
    navigated();
  };
  const back = () => {
    if (stack.current.length <= 1) return close();
    stack.current = stack.current.slice(0, -1);
    navigated();
  };
  const escape = () => (stack.current.length > 1 ? back() : close());
  const refresh = (opts?: { landed?: number }) => {
    bump();
    landed.current = opts?.landed ?? null;
    rerender();
  };

  const act = (b: Bubble<T>) => {
    clearTimeout(dwell.current);
    if (b.role === "back") return back();
    if (b.role === "control") return o.current.onControl?.(b.kind ?? "", ctxOf(-1));
    if (b.role !== "slot" || b.k == null) return;
    if (!b.item) return o.current.onEmpty?.(b.k, ctxOf(b.k));
    if (b.item.children) return openCategory(b.k);
    o.current.onChoose?.(b.item, ctxOf(b.k));
  };

  const setHot = (b: Bubble<T> | null) => {
    const key = b ? b.key : null;
    if (key === hot.current) return;
    hot.current = key;
    clearTimeout(dwell.current);
    rerender();
    // Press and slide: resting on a category or Back opens it.
    if (b && track.current && (b.role === "back" || (b.role === "slot" && b.item && b.item.children))) {
      dwell.current = setTimeout(() => {
        if (hot.current === b.key && track.current) {
          track.current.nav = true;
          act(b);
        }
      }, o.current.holdMs ?? 380);
    }
  };

  const hit = (x: number, y: number, fuzzy: boolean) =>
    hitTest(layout().bubbles.filter((b) => b.role !== "centre"), x, y, spRef.current, fuzzy);

  const down = (x: number, y: number, b: Bubble<T> | null, fromTrigger: boolean, wasOpen: boolean) => {
    track.current = { x, y, moved: false, fromTrigger, wasOpen, nav: false };
    setHot(b);
  };

  // Window listeners read the latest closures through this ref.
  const live = useRef({ hit, setHot, act, close, isOpen, cur, escape });
  live.current = { hit, setHot, act, close, isOpen, cur, escape };

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const L = live.current, t = track.current;
      if (!t || !L.isOpen()) return;
      if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 10) t.moved = true;
      L.setHot(L.hit(e.clientX, e.clientY, true));
    };
    const up = (e: PointerEvent) => {
      const L = live.current, t = track.current;
      if (!t) return;
      track.current = null;
      clearTimeout(dwell.current);
      if (!L.isOpen()) return;
      const b = L.hit(e.clientX, e.clientY, t.moved), f = L.cur();
      const onCentre = !b && stack.current.length > 1 && Math.hypot(e.clientX - f.cx, e.clientY - f.cy) < 36;
      if (!t.moved) {
        if (t.fromTrigger) return t.wasOpen ? L.close() : L.setHot(null); // tap the trigger: toggle
        if (t.nav) return L.setHot(null); // held on a category; it opened
        if (b) return L.act(b); // tap a bubble
        if (!onCentre) L.close(); // tap empty space
        return;
      }
      if (b) return L.act(b); // lift on a bubble picks it
      if (onCentre || t.nav) return L.setHot(null); // lift where you are: stay open
      L.close(); // lift on nothing: cancel
    };
    const cancel = () => {
      track.current = null;
      clearTimeout(dwell.current);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape" && o.current.escape !== false && live.current.isOpen()) {
        e.preventDefault();
        live.current.escape();
      }
    };
    const resize = () => live.current.close();
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", cancel);
    addEventListener("keydown", key);
    addEventListener("resize", resize);
    return () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", cancel);
      removeEventListener("keydown", key);
      removeEventListener("resize", resize);
      clearTimeout(dwell.current);
    };
  }, []);

  const getTriggerProps = useCallback((): TriggerProps => ({
    onPointerDown: (e) => {
      if (e.button > 0) return;
      e.preventDefault();
      const was = live.current.isOpen();
      if (!was) open(e.currentTarget);
      down(e.clientX, e.clientY, null, true, was);
    },
    onClick: (e) => {
      if (e.detail !== 0) return; // keyboard only; pointers are handled above
      if (live.current.isOpen()) close();
      else open(e.currentTarget);
    },
    "aria-expanded": isOpen(),
    "aria-haspopup": "menu",
    "data-hf-open": isOpen() ? "true" : undefined,
    style: { touchAction: "none" },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [stack.current.length]);

  const { bubbles, hidden } = layout();
  const frame = isOpen() ? cur() : null;
  const node = frame ? nodeAt(o.current.root, frame.path) : null;
  const api: HexFanApi<T> = {
    isOpen: isOpen(), depth: stack.current.length - 1, node, frame, bubbles, hidden,
    open, close, back, openCategory, escape, refresh, getTriggerProps, element: null,
  };

  const layerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button > 0 || (e.target as HTMLElement).closest("[data-hf-skip]")) return;
    e.preventDefault();
    down(e.clientX, e.clientY, hit(e.clientX, e.clientY, false), false, true);
  };

  if (frame && node && typeof document !== "undefined") {
    const z = options.zIndex ?? 3;
    const prev = stack.current.length > 1 ? nodeAt(options.root, stack.current[stack.current.length - 2].path) : null;
    api.element = createPortal(
      <>
        <div className="hf-scrim" style={{ zIndex: z }} onPointerDown={layerDown} />
        <div
          className={"hf-layer" + (options.layerClassName ? " " + options.layerClassName : "")}
          style={{ zIndex: z + 1, ["--hf-colw" as string]: sp.colw + "px" }}
          onPointerDown={layerDown}
          role="menu"
          aria-label={node.label}
        >
          {bubbles.map((b) => (
            <BubbleView key={b.key} b={b} api={api} opts={options} prev={prev} node={node}
              hot={hot.current === b.key} landed={b.role === "slot" && landed.current === b.k}
              onKey={() => act(b)} />
          ))}
          {options.renderExtra ? bubbles.map((b) => <Extra key={"x" + b.key}>{options.renderExtra!(b, api)}</Extra>) : null}
        </div>
      </>,
      document.body,
    );
  }
  return api;
}

function Extra({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

