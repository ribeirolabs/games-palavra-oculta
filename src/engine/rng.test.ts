import { describe, expect, it } from "vitest";
import { createRng, pick, randomInt, type Rng } from "./rng";

function draw(rng: Rng, count: number): number[] {
  return Array.from({ length: count }, () => rng());
}

describe("createRng", () => {
  it("gives the same sequence for the same seed", () => {
    expect(draw(createRng(42), 10)).toEqual(draw(createRng(42), 10));
  });

  it("gives different sequences for different seeds", () => {
    expect(draw(createRng(1), 10)).not.toEqual(draw(createRng(2), 10));
  });

  it("doesn't collapse fractional seeds", () => {
    expect(draw(createRng(0.25), 10)).not.toEqual(draw(createRng(0.75), 10));
  });

  it("gives independent sequences per stream", () => {
    expect(draw(createRng(42, "streak"), 10)).not.toEqual(
      draw(createRng(42, "prize"), 10),
    );
    expect(draw(createRng(42, "prize"), 10)).toEqual(
      draw(createRng(42, "prize"), 10),
    );
  });

  it("keeps numbers in [0, 1)", () => {
    for (const n of draw(createRng(7), 10_000)) {
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(1);
    }
  });
});

describe("randomInt", () => {
  it("gives only integers from 0 to max - 1 and hits each of them", () => {
    const rng = createRng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 1000; i++) {
      const n = randomInt(rng, 6);
      expect(Number.isInteger(n)).toBe(true);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(6);
      seen.add(n);
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it("throws when max is not a positive integer", () => {
    expect(() => randomInt(createRng(1), 0)).toThrow();
    expect(() => randomInt(createRng(1), 2.5)).toThrow();
  });
});

describe("pick", () => {
  it("returns the only item of a one-item list", () => {
    expect(pick(createRng(1), ["only"])).toBe("only");
  });

  it("returns each item of a list over many draws", () => {
    const rng = createRng(5);
    const seen = new Set(
      Array.from({ length: 300 }, () => pick(rng, ["a", "b", "c"])),
    );
    expect([...seen].sort()).toEqual(["a", "b", "c"]);
  });

  it("throws on an empty list", () => {
    expect(() => pick(createRng(1), [])).toThrow();
  });
});
