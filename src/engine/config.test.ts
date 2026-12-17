import { describe, expect, it } from "vitest";
import { config } from "./config";

const allCards = [
  "block",
  "toll",
  "banned-letter",
  "pressure",
  "card-steal",
  "curse",
  "cut-in",
  "shield",
  "reverse",
  "deflect",
  "capture",
  "double",
  "x-ray",
  "second-chance",
  "extra-life",
  "all-or-nothing",
  "remove-1-letter",
  "remove-3-letters",
];

describe("config", () => {
  it("puts every card in exactly one rarity: 6 common, 8 uncommon, 4 rare", () => {
    const { common, uncommon, rare } = config.rarity;
    expect(common).toHaveLength(6);
    expect(uncommon).toHaveLength(8);
    expect(rare).toHaveLength(4);
    expect([...common, ...uncommon, ...rare].sort()).toEqual(
      [...allCards].sort(),
    );
  });

  it("makes Shield and Deflect common and Reverse and Capture uncommon, so the defense option follows rarity", () => {
    const common: readonly string[] = config.rarity.common;
    const uncommon: readonly string[] = config.rarity.uncommon;
    expect(common).toEqual(expect.arrayContaining(["shield", "deflect"]));
    expect(uncommon).toEqual(expect.arrayContaining(["reverse", "capture"]));
  });

  it("has prize odds that add up to 1", () => {
    const { common, uncommon, rare } = config.prizeOdds;
    expect(common + uncommon + rare).toBeCloseTo(1);
  });

  it("keeps the default streak length within the maximum", () => {
    expect(config.streakLength.default).toBe(3);
    expect(config.streakLength.default).toBeLessThanOrEqual(
      config.streakLength.max,
    );
  });
});
