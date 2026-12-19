import {
  DEFAULT_SPACING as sp, RING, backAngle, drawnPositions, fits, hitTest, nestFrame, ringPos, ringSlot,
  rootFrame, slotRing, type Bounds,
} from "../src/geometry";

// A 390x844 phone with mock 1's bounds.
const B: Bounds = { left: 56, right: 334, top: 40, bottom: 780 };

describe("ring order", () => {
  it("fills slots clockwise starting after the control", () => {
    expect([0, 1, 2, 3, 4].map((k) => slotRing(3, k))).toEqual([4, 5, 0, 1, 2]);
    expect([0, 1, 2, 3, 4].map((k) => slotRing(0, k))).toEqual([1, 2, 3, 4, 5]);
    for (let ctl = 0; ctl < 6; ctl++) {
      for (let k = 0; k < 5; k++) expect(ringSlot(ctl, slotRing(ctl, k))).toBe(k);
      expect(ringSlot(ctl, ctl)).toBe(-1);
    }
  });
});

describe("root frame", () => {
  it("puts the control on the anchor when the hexagon fits", () => {
    const f = rootFrame({ x: 195, y: 700 }, B, 3, sp);
    expect(ringPos(f.cx, f.cy, 3, sp)).toEqual({ x: 195, y: 700 });
    expect(f.drawn).toEqual([0, 1, 2, 3, 4, 5]);
  });
  it("clamps the centre so the whole hexagon is inside bounds", () => {
    const f = rootFrame({ x: 273, y: 790 }, B, 3, sp);
    expect(f.cx).toBe(B.right - sp.dx);
    expect(f.cy).toBe(B.bottom - 2 * sp.dy);
    for (let i = 0; i < 6; i++) expect(fits(ringPos(f.cx, f.cy, i, sp), B)).toBe(true);
  });
});

describe("re-centring on a category", () => {
  const root = rootFrame({ x: 195, y: 700 }, B, 3, sp);
  it("opens the category as the centre of a new hexagon where it was drawn", () => {
    for (let k = 0; k < 5; k++) {
      const drawnAt = ringPos(root.cx, root.cy, slotRing(root.ctl, k), sp);
      const nf = nestFrame(root, k, B, sp);
      expect({ x: nf.cx, y: nf.cy }).toEqual(drawnAt);
      expect(nf.path).toEqual([k]);
    }
  });
  it("puts Back on the node travelled from, for every ring position", () => {
    for (let ctl = 0; ctl < 6; ctl++) {
      const f = { ...root, ctl };
      for (let k = 0; k < 5; k++) {
        const nf = nestFrame(f, k, B, sp);
        expect(nf.ctl).toBe((slotRing(ctl, k) + 3) % 6);
        const back = ringPos(nf.cx, nf.cy, nf.ctl, sp);
        expect(back.x).toBeCloseTo(f.cx);
        expect(back.y).toBeCloseTo(f.cy);
      }
    }
  });
  it("points the Back arrow from the centre to Back", () => {
    const at = (ctl: number) => backAngle({ ...root, ctl }, sp);
    expect(at(3)).toBeCloseTo(90); // Back below: arrow points down
    expect(at(0)).toBeCloseTo(-90); // Back above: arrow points up
    expect(at(4)).toBeCloseTo((Math.atan2(sp.dy, -sp.dx) * 180) / Math.PI);
    for (let ctl = 0; ctl < 6; ctl++) {
      const rad = (at(ctl) * Math.PI) / 180;
      const [ux, uy] = RING[ctl];
      const len = Math.hypot(ux * sp.dx, uy * sp.dy);
      expect(Math.cos(rad) * len).toBeCloseTo(ux * sp.dx);
      expect(Math.sin(rad) * len).toBeCloseTo(uy * sp.dy);
    }
  });
});

describe("edge clipping", () => {
  it("draws four positions at a side edge, Back among them", () => {
    // A category drawn at the right edge, opened from the left.
    const right = drawnPositions(B.right, 400, 4, B, sp);
    expect(right).toEqual([0, 3, 4, 5]);
    const left = drawnPositions(B.left, 400, 1, B, sp);
    expect(left).toEqual([0, 1, 2, 3]);
  });
  it("always draws Back, at all four edges, and nothing else outside", () => {
    const cases: Array<[number, number]> = [
      [B.left, 400], [B.right, 400], [195, B.top], [195, B.bottom],
      [B.left, B.top], [B.right, B.bottom],
    ];
    for (const [cx, cy] of cases) {
      for (let ctl = 0; ctl < 6; ctl++) {
        const d = drawnPositions(cx, cy, ctl, B, sp);
        expect(d).toContain(ctl);
        for (const i of d) if (i !== ctl) expect(fits(ringPos(cx, cy, i, sp), B)).toBe(true);
        for (let i = 0; i < 6; i++) if (!d.includes(i)) expect(fits(ringPos(cx, cy, i, sp), B)).toBe(false);
      }
    }
    // At the top edge the top and both upper positions are cut; Back
    // above the edge is still drawn.
    expect(drawnPositions(195, B.top, 0, B, sp)).toEqual([0, 2, 3, 4]);
  });
});

describe("hit test", () => {
  const bubbles = [
    { x: 100, y: 100, id: "a" },
    { x: 186, y: 50, id: "b" },
  ];
  it("counts a tap only inside a bubble's box", () => {
    expect(hitTest(bubbles, 100, 100, sp, false)?.id).toBe("a");
    expect(hitTest(bubbles, 100, 160, sp, false)?.id).toBe("a"); // on the label
    expect(hitTest(bubbles, 100, 175, sp, false)).toBeNull();
  });
  it("picks the nearest disc where boxes overlap", () => {
    expect(hitTest(bubbles, 145, 75, sp, false)?.id).toBe("b");
    expect(hitTest(bubbles, 140, 95, sp, false)?.id).toBe("a");
  });
  it("lets a slide land near a disc", () => {
    expect(hitTest([{ x: 100, y: 100 }], 100, 172, sp, false)).toBeNull();
    expect(hitTest([{ x: 100, y: 100 }], 100, 168, sp, true)).toBeNull();
    expect(hitTest([{ x: 300, y: 300 }], 300, 260, sp, false)).toBeNull();
    expect(hitTest([{ x: 300, y: 300 }], 300, 262, sp, true)).not.toBeNull();
  });
});
