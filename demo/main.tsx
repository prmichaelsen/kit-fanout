import { StrictMode, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { useHexFan, type FanNode } from "../src";
import "../src/styles.css";
import "./demo.css";
import { CATALOG, GROUPS, START, make, setSlot, type Entry, type Extra } from "./data";
import { Icon } from "./icons";

const desk = () => innerWidth >= 1024;
const LOG: Array<[string, string]> = [
  ["architect", "wake 412 done: spec sheet v3 committed"], ["reflect-worker", "picked up q246 voice picker"],
  ["scry-worker", "subdir marker fix in review"], ["originator", "2 needs reply"],
  ["benchmarks-runner", "image build green"], ["reflect-worker", "scrim fix deployed"],
  ["architect", "U5 update queued"], ["overseer", "all tracks healthy"],
  ["stagebase-validator", "3 checks passed"], ["security-auditor", "no new findings"],
];

interface GoState { title: string; onPick: (e: Entry) => void }

function Go({ go, onClose }: { go: GoState; onClose: () => void }) {
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { setTimeout(() => input.current?.focus(), 30); }, []);
  const s = q.trim().toLowerCase();
  const hits = CATALOG.filter((c) => !s || c.label.toLowerCase().includes(s) || c.kind.toLowerCase().includes(s));
  const pick = (e: Entry) => { onClose(); go.onPick(e); };
  return (
    <div className="go" role="dialog" aria-label={go.title}>
      <div className="go-head">
        <div className="go-title">{go.title}</div>
        <button className="icon-btn" aria-label="Cancel" onClick={onClose}><Icon name="x" /></button>
      </div>
      <label className="field">
        <Icon name="search" size={18} />
        <input ref={input} type="search" placeholder="Search pages, tracks, actions" autoComplete="off" value={q}
          onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) pick(hits[0]); }} />
      </label>
      <div className="go-list">
        {!hits.length && <div className="go-empty">No entries match "{q}"</div>}
        {GROUPS.map(([kind, title]) => {
          const rows = hits.filter((c) => c.kind === kind);
          if (!rows.length) return null;
          return (
            <div key={kind}>
              <div className="go-group">{title}</div>
              {rows.map((c) => (
                <button key={c.id} className="go-row" onClick={() => pick(c)}>
                  <span className="ic"><Icon name={c.icon} size={20} /></span>
                  <span className="nm">{c.label}</span>
                  <span className="kd">{c.kind}</span>
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function App() {
  const [root, setRoot] = useState<FanNode<Extra>>(START);
  const [editing, setEditing] = useState(false);
  const [go, setGo] = useState<GoState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const say = (m: string) => {
    setToast(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 1600);
  };

  const fan = useHexFan<Extra>({
    root,
    renderIcon: (name, size) => <Icon name={name} size={size} />,
    // Long names wrap to two lines; break after hyphens first.
    renderLabel: (it) => (it ? it.label.split("-").flatMap((p, i) => (i ? [<wbr key={i} />, "-" + p] : [p])) : "Add"),
    control: () => (editing ? { icon: "check", label: "Done", role: "done" } : { icon: "edit", label: "Edit", role: "edit" }),
    anchor: (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: desk() ? r.top + r.height / 2 : r.top };
    },
    bounds: () => ({ left: 56, right: innerWidth - 56, top: 40, bottom: innerHeight - (desk() ? 70 : 64) }),
    escape: false,
    layerClassName: editing ? "editing" : undefined,
    bubbleClassName: (b) => (b.role === "control" && b.kind === "done" ? "done" : undefined),
    onClose: () => setEditing(false),
    onControl: () => setEditing((e) => !e),
    onEmpty: (k) => fill(k, "Add to slot " + (k + 1)),
    onChoose: (it, c) => {
      if (editing) return fill(c.k, "Replace " + it.label);
      say("Opening " + it.label);
      fan.close();
    },
    renderExtra: (b, f) =>
      editing && b.role === "slot" && b.item ? (
        <button className="rm" data-hf-skip="1" aria-label={"Remove " + b.item.label}
          style={{ left: b.x + 24, top: b.y - 24 }}
          onClick={() => {
            setRoot((r) => setSlot(r, f.frame!.path, b.k!, null));
            say(b.item!.label + " removed");
          }}>
          <span><Icon name="x" size={14} /></span>
        </button>
      ) : null,
  });

  function fill(k: number, title: string) {
    const path = fan.frame!.path;
    setGo({ title, onPick: (e) => {
      setRoot((r) => setSlot(r, path, k, make(e)));
      fan.refresh({ landed: k });
      say(e.label + " added to Kit");
    } });
  }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (go) setGo(null);
      else if (fan.isOpen) fan.escape();
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  const kit = fan.getTriggerProps();
  const nav = (icon: string, label: string, size?: number, hideLabel?: boolean) => (
    <button className="nav" aria-label={label} onClick={() => say("Opening " + label)}>
      <Icon name={icon} size={size} />{!hideLabel && <span>{label}</span>}
    </button>
  );
  const kitBtn = (
    <button {...kit} className={"nav kit-btn" + (fan.isOpen ? " on" : "")} aria-label="Kit">
      <Icon name="zap" /><span>Kit</span>
    </button>
  );
  return (
    <div className="app">
      <aside className="side">
        <div className="brand">kit-fanout</div>
        {nav("threads", "Threads")}{nav("inbox", "Inbox")}{nav("overseer", "Overseer")}{nav("search", "Go")}
        <div className="grow" />
        {kitBtn}
      </aside>
      <main className="main">
        <header className="top">Log</header>
        <div className="log">
          {LOG.map(([who, what], i) => <div key={i} className="row"><b>{who}</b>{what}</div>)}
        </div>
      </main>
      <nav className="bar">
        {nav("threads", "Threads")}{nav("inbox", "Inbox")}{nav("overseer", "Overseer", 34, true)}
        {kitBtn}
        {nav("search", "Go")}
      </nav>
      {fan.isOpen && <div className="kit-hint">Tap, or press Kit and slide, then lift. Rest on a folder to open it.</div>}
      {fan.element}
      {go && <Go go={go} onClose={() => setGo(null)} />}
      <div className={"toast" + (toast ? " on" : "")} role="status">{toast}</div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
