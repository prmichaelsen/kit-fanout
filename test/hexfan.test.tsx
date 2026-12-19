import { act, render, screen } from "@testing-library/react";
import { useState } from "react";
import { HexFan } from "../src";
import type { FanItem, FanNode, HexFanOptions } from "../src";

// Mock 1's tree: a nested category two levels deep.
type Extra = { id?: string };
const I = (id: string): FanItem<Extra> => ({ id, label: id, icon: "activity" });
const C = (label: string, children: Array<FanItem<Extra> | null>): FanItem<Extra> => ({ label, icon: "folder", children });
const tree = (): FanNode<Extra> => ({
  label: "Kit",
  children: [
    I("architect"), I("needs-reply"),
    C("Saved Tracks", [I("benchmarks-runner"), I("scry-worker"), I("reflect-worker"),
      C("Auditors", [I("security-auditor"), I("test-coverage-auditor"), I("substrate-auditor"), null, null]), null]),
    null, null,
  ],
});

// Phone bounds; the trigger's control lands at (248, 780), the root
// centre at (248, 680). Root slots: k0 (162,730), k1 (162,630),
// k2 Saved Tracks (248,580), k3 empty (334,630), k4 empty (334,730).
const opts = (over: Partial<HexFanOptions<Extra>> = {}): HexFanOptions<Extra> => ({
  root: tree(),
  renderIcon: (name) => <svg data-icon={name} />,
  control: () => ({ icon: "edit", label: "Edit", role: "edit" }),
  bounds: () => ({ left: 56, right: 334, top: 40, bottom: 780 }),
  anchor: () => ({ x: 273, y: 790 }),
  ...over,
});

function fire(type: string, target: EventTarget, x: number, y: number, extra: object = {}) {
  const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, ...extra });
  act(() => {
    target.dispatchEvent(e);
  });
}
const layer = () => document.querySelector(".hf-layer") as HTMLElement;
const roles = () => [...document.querySelectorAll<HTMLElement>(".hf-bub")].map((b) => b.getAttribute("aria-label"));
const bub = (label: string) => screen.getByRole("menuitem", { name: label });
const pos = (label: string) => {
  const s = bub(label).style;
  return [parseFloat(s.left), parseFloat(s.top)] as const;
};
/** A tap: press and lift in place. */
function tap(label: string) {
  const [x, y] = pos(label);
  fire("pointerdown", layer(), x, y);
  fire("pointerup", window, x, y);
}
function setup(over: Partial<HexFanOptions<Extra>> = {}) {
  const o = opts(over);
  render(<HexFan<Extra> {...o} trigger={(p) => <button {...p}>Kit</button>} />);
  return screen.getByText("Kit", { selector: "button" });
}
function tapTrigger(t: HTMLElement) {
  fire("pointerdown", t, 273, 800);
  fire("pointerup", window, 273, 800);
}

afterEach(() => vi.useRealTimers());

describe("tap through", () => {
  it("opens on a tap of the trigger and closes on a second tap", () => {
    const t = setup();
    tapTrigger(t);
    expect(roles()).toEqual(["Edit", "architect", "needs-reply", "Saved Tracks", "Add to slot 4", "Add to slot 5"]);
    expect(pos("Edit")).toEqual([248, 780]);
    expect(pos("Saved Tracks")).toEqual([248, 580]);
    expect(t.getAttribute("aria-expanded")).toBe("true");
    tapTrigger(t);
    expect(layer()).toBeNull();
  });

  it("re-centres on a category, puts Back on the node it came from, and goes two levels deep", () => {
    const onChoose = vi.fn(), onNavigate = vi.fn();
    tapTrigger(setup({ onChoose, onNavigate }));
    tap("Saved Tracks");
    const centre = document.querySelector(".hf-bub.centre") as HTMLElement;
    expect(centre.getAttribute("aria-label")).toBe("Saved Tracks");
    expect([parseFloat(centre.style.left), parseFloat(centre.style.top)]).toEqual([248, 580]);
    expect(pos("Back to Kit")).toEqual([248, 680]); // the previous centre
    expect(bub("Back to Kit").querySelector("svg")!.getAttribute("data-hf-arrow")).toBe("90.0");
    expect(onNavigate).toHaveBeenLastCalledWith(expect.objectContaining({ label: "Saved Tracks" }), 1);

    tap("Auditors"); // drawn at the right edge (334, 530)
    expect(pos("Back to Saved Tracks")).toEqual([248, 580]);
    // Four positions drawn at a side edge: Back and three slots.
    expect(roles()).toEqual(["Auditors", "Back to Saved Tracks", "security-auditor", "test-coverage-auditor", "Add to slot 5"]);
    tap("test-coverage-auditor");
    expect(onChoose).toHaveBeenCalledWith(
      expect.objectContaining({ id: "test-coverage-auditor" }),
      expect.objectContaining({ k: 1, depth: 2 }),
    );
    expect(onChoose.mock.calls[0][1].path.map((n: FanNode) => n.label)).toEqual(["Kit", "Saved Tracks", "Auditors"]);
  });

  it("goes back on Back and on Escape, then closes", () => {
    tapTrigger(setup());
    tap("Saved Tracks");
    tap("Auditors");
    tap("Back to Saved Tracks");
    expect(document.querySelector(".hf-bub.centre")!.getAttribute("aria-label")).toBe("Saved Tracks");
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(document.querySelector(".hf-bub.centre")).toBeNull();
    expect(roles()).toContain("Edit");
    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(layer()).toBeNull();
  });

  it("hands empty slots and the control to the caller", () => {
    const onEmpty = vi.fn(), onControl = vi.fn();
    tapTrigger(setup({ onEmpty, onControl }));
    tap("Add to slot 4");
    expect(onEmpty).toHaveBeenCalledWith(3, expect.objectContaining({ depth: 0 }));
    tap("Edit");
    expect(onControl).toHaveBeenCalledWith("edit", expect.objectContaining({ k: -1 }));
  });

  it("closes on a tap of empty space", () => {
    tapTrigger(setup());
    fire("pointerdown", layer(), 60, 100);
    fire("pointerup", window, 60, 100);
    expect(layer()).toBeNull();
  });
});

describe("press, slide and lift", () => {
  it("picks the item it lifts on", () => {
    const onChoose = vi.fn();
    const t = setup({ onChoose });
    fire("pointerdown", t, 273, 800);
    fire("pointermove", window, 200, 700);
    fire("pointermove", window, 165, 640); // near needs-reply (162, 630)
    expect(bub("needs-reply").classList.contains("hot")).toBe(true);
    fire("pointerup", window, 165, 640);
    expect(onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "needs-reply" }), expect.objectContaining({ k: 1 }));
  });

  it("opens a category after resting on it and keeps going into nested ones", () => {
    vi.useFakeTimers();
    const onChoose = vi.fn();
    const t = setup({ onChoose });
    fire("pointerdown", t, 273, 800);
    fire("pointermove", window, 248, 585); // rest on Saved Tracks
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(document.querySelector(".hf-bub.centre")!.getAttribute("aria-label")).toBe("Saved Tracks");
    fire("pointermove", window, 330, 535); // rest on Auditors
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(document.querySelector(".hf-bub.centre")!.getAttribute("aria-label")).toBe("Auditors");
    const [x, y] = pos("security-auditor");
    fire("pointermove", window, x + 5, y + 5);
    fire("pointerup", window, x + 5, y + 5);
    expect(onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "security-auditor" }), expect.objectContaining({ depth: 2 }));
  });

  it("takes Back by resting on it", () => {
    vi.useFakeTimers();
    const t = setup();
    fire("pointerdown", t, 273, 800);
    fire("pointermove", window, 248, 585);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    fire("pointermove", window, 248, 676); // rest on Back (248, 680)
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(document.querySelector(".hf-bub.centre")).toBeNull();
    fire("pointerup", window, 248, 676);
    expect(layer()).not.toBeNull(); // the Back press does not close the fan
  });

  it("cancels when it lifts on nothing, and stays open when it lifts on the centre", () => {
    vi.useFakeTimers();
    const t = setup();
    fire("pointerdown", t, 273, 800);
    fire("pointermove", window, 248, 585);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    fire("pointermove", window, 250, 560);
    fire("pointerup", window, 248, 562); // on the centre's disc, not a slot
    expect(layer()).not.toBeNull();
    fire("pointerdown", t, 273, 800);
    fire("pointerup", window, 273, 800); // tap of the open trigger closes
    expect(layer()).toBeNull();
    fire("pointerdown", t, 273, 800);
    fire("pointermove", window, 80, 300);
    fire("pointerup", window, 80, 300);
    expect(layer()).toBeNull();
  });

  it("does both gestures in one open fan", () => {
    vi.useFakeTimers();
    const onChoose = vi.fn();
    const t = setup({ onChoose });
    tapTrigger(t);
    tap("Saved Tracks"); // tap through one level
    const [x, y] = pos("reflect-worker"); // then press and slide
    fire("pointerdown", layer(), 100, 400);
    fire("pointermove", window, x, y + 3);
    fire("pointerup", window, x, y + 3);
    expect(onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "reflect-worker" }), expect.objectContaining({ depth: 1 }));
  });
});

describe("caller-owned content", () => {
  it("opens and picks from the keyboard", () => {
    const onChoose = vi.fn();
    const t = setup({ onChoose });
    act(() => {
      t.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    });
    expect(layer()).not.toBeNull();
    act(() => {
      bub("architect").dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 0 }));
    });
    expect(onChoose).toHaveBeenCalledWith(expect.objectContaining({ id: "architect" }), expect.anything());
  });

  it("draws the caller's icons and labels and follows changes to the tree", () => {
    function Host() {
      const [root, setRoot] = useState(tree());
      return (
        <HexFan<Extra>
          {...opts({ root, renderLabel: (it) => (it ? it.label.toUpperCase() : "Empty") })}
          onChoose={(_it, c) => {
            const next = { ...root, children: root.children.slice() };
            next.children[c.k] = null;
            setRoot(next);
          }}
          trigger={(p, fan) => <button {...p} onDoubleClick={() => fan.refresh({ landed: 3 })}>Kit</button>}
        />
      );
    }
    render(<Host />);
    const t = screen.getByText("Kit", { selector: "button" });
    tapTrigger(t);
    expect(bub("architect").textContent).toBe("ARCHITECT");
    expect(bub("Saved Tracks").querySelector("svg")!.getAttribute("data-icon")).toBe("folder");
    expect(bub("Edit").querySelector("svg")!.getAttribute("data-icon")).toBe("edit");
    tap("architect");
    expect(bub("Add to slot 1").textContent).toBe("Empty");
    fire("dblclick", t, 0, 0);
    expect(bub("Add to slot 4").classList.contains("landed")).toBe(true);
  });
});
