import { describe, expect, it } from "vitest";

import { ARC, LOOP, loopAt } from "./anim-all-or-nothing.timing";

// Measured on the stage
const number = { x: 1284, y: 737 };
const places = {
  "the first of three places": { x: 1323.5, y: 936, s: 0.95 },
  "the last of three places": { x: 1725.5, y: 936, s: 0.95 },
  "the first of five places": { x: 1283.3, y: 936, s: 0.547 },
  "the last of five places": { x: 1765.7, y: 936, s: 0.547 },
};

describe.each(Object.entries(places))("the card played from %s", (_, from) => {
  const lift = { ...from, y: from.y - 28 };
  const at = (seconds: number) => loopAt(seconds / LOOP, from, number, lift);
  /** How far it is to one side of the straight line from `end` to the number. */
  const aside = (p: number, end: typeof from) => {
    const spot = loopAt(p, from, number, lift);
    const dx = number.x - end.x;
    const dy = number.y - end.y;
    return ((spot.x - end.x) * dy - (spot.y - end.y) * dx) / Math.hypot(dx, dy);
  };

  it("never stops", () => {
    for (let t = 0.1; t + 1 / 60 <= LOOP - 0.1; t += 1 / 60) {
      const a = at(t);
      const b = at(t + 1 / 60);
      expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeGreaterThan(1);
    }
  });

  it("goes from its place to the number, and ends lifted", () => {
    const near = (p: number, to: { x: number; y: number }) => {
      const spot = loopAt(p, from, number, lift);
      expect(spot.x).toBeCloseTo(to.x);
      expect(spot.y).toBeCloseTo(to.y);
    };
    near(0, from);
    near(0.5, number);
    near(1, lift);
    expect(loopAt(0, from, number, lift).s).toBeCloseTo(from.s);
    expect(loopAt(1, from, number, lift).s).toBeCloseTo(lift.s);
  });

  it("goes there and back on opposite sides of a thin loop", () => {
    const side = Math.sign(aside(0.25, from));
    for (let p = 0.01; p < 0.5; p += 0.01) {
      expect(aside(p, from) * side).toBeGreaterThan(0);
      expect(aside(p, from) * side).toBeLessThanOrEqual(ARC + 1e-9);
      expect(aside(p + 0.5, lift) * side).toBeLessThan(0);
      expect(aside(p + 0.5, lift) * side).toBeGreaterThanOrEqual(-ARC - 1e-9);
    }
  });

  it("never grows on the way there", () => {
    for (let p = 0.01; p <= 0.5; p += 0.01)
      expect(loopAt(p, from, number, lift).s).toBeLessThanOrEqual(
        loopAt(p - 0.01, from, number, lift).s,
      );
  });
});
