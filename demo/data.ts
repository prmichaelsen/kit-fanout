import type { FanItem, FanNode } from "../src";

export type Kind = "Page" | "Track" | "Action" | "Category";
export interface Entry { id: string; label: string; kind: Kind; icon: string }
export type Extra = { id?: string; kind?: Kind };
export type Item = FanItem<Extra>;

const rows: Array<[string, string, Kind, string]> = [
  ["threads", "Threads", "Page", "threads"], ["inbox", "Inbox", "Page", "inbox"],
  ["wakes", "Wakes", "Page", "clock"], ["reports", "Reports", "Page", "file"],
  ["channels", "Channels", "Page", "hash"], ["insights-cost", "Insights: cost by track", "Page", "chart"],
  ["settings", "Settings", "Page", "sliders"],
  ["architect", "Architect", "Track", "compass"], ["reflect-worker", "reflect-worker", "Track", "activity"],
  ["scry-worker", "scry-worker", "Track", "activity"], ["benchmarks-runner", "benchmarks-runner", "Track", "chart"],
  ["stagebase-validator", "stagebase-validator", "Track", "activity"],
  ["security-auditor", "security-auditor", "Track", "shield"],
  ["test-coverage-auditor", "test-coverage-auditor", "Track", "shield"],
  ["substrate-auditor", "substrate-auditor", "Track", "shield"],
  ["needs-reply", "Needs reply", "Action", "reply"], ["voice-ask", "Voice ask", "Action", "mic"],
  ["new-thread", "New thread", "Action", "plus"],
  ["new-category", "New category", "Category", "folderPlus"],
];
export const CATALOG: Entry[] = rows.map(([id, label, kind, icon]) => ({ id, label, kind, icon }));
export const GROUPS: Array<[Kind, string]> = [["Page", "Pages"], ["Track", "Tracks"], ["Action", "Actions"], ["Category", "Categories"]];

const E = (id: string): Item => {
  const e = CATALOG.find((c) => c.id === id)!;
  return { id: e.id, label: e.label, kind: e.kind, icon: e.icon };
};
const cat = (label: string, children: Array<Item | null>): Item => ({ label, icon: "folder", children });

/** Mock 1's Kit: Saved Tracks holds Auditors, two levels deep. */
export const START: FanNode<Extra> = {
  label: "Kit",
  icon: "zap",
  children: [
    E("architect"), E("needs-reply"),
    cat("Saved Tracks", [E("benchmarks-runner"), E("scry-worker"), E("reflect-worker"),
      cat("Auditors", [E("security-auditor"), E("test-coverage-auditor"), E("substrate-auditor"), null, null]), null]),
    null, null,
  ],
};

export const make = (e: Entry): Item =>
  e.id === "new-category" ? cat("New category", [null, null, null, null, null]) : E(e.id);

/** A copy of the tree with slot k of the node at `path` set to `value`. */
export function setSlot(root: FanNode<Extra>, path: number[], k: number, value: Item | null): FanNode<Extra> {
  const copy = (n: FanNode<Extra>, depth: number): FanNode<Extra> => {
    const children = n.children.slice();
    if (depth === path.length) children[k] = value;
    else children[path[depth]] = copy(children[path[depth]] as FanNode<Extra>, depth + 1) as Item;
    return { ...n, children };
  };
  return copy(root, 0);
}
