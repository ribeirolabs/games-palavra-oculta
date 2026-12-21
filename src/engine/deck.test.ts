import { describe, expect, it } from "vitest";
import { config } from "./config";
import { cardType, defenses, drawCard, type Pool } from "./deck";
import type { CardId } from "./types";

/** Returns the values in order, one per call. */
function seq(...values: number[]): () => number {
  let i = 0;
  return () => values[i++] ?? 0;
}

/** Every card a pool can give: every pair of random values in steps of 0.01. */
function sweep(
  pool: Pool,
  exclude: readonly CardId[] = [],
): Set<CardId | null> {
  const seen = new Set<CardId | null>();
  for (let a = 0; a < 100; a++) {
    for (let b = 0; b < 100; b++) {
      seen.add(drawCard(pool, exclude, seq(a / 100, b / 100)));
    }
  }
  return seen;
}

const prize: Pool = { odds: config.prizeOdds, only: "advantage" };
const streak: Pool = {
  odds: {
    uncommon: 1 - config.streakRareChance,
    rare: config.streakRareChance,
  },
};
const defenseOption: Pool = {
  odds: { common: 1, uncommon: 1 },
  only: "defense",
};
const advantageCards = (Object.keys(cardType) as CardId[]).filter(
  (card) => cardType[card] === "advantage",
);

describe("drawCard", () => {
  it("prize odds pick the level", () => {
    expect(drawCard(prize, [], seq(0.59, 0))).toBe("remove-1-letter");
    expect(drawCard(prize, [], seq(0.61, 0))).toBe("double");
    expect(drawCard(prize, [], seq(0.89, 0))).toBe("double");
    expect(drawCard(prize, [], seq(0.91, 0))).toBe("all-or-nothing");
  });

  it("streak odds pick the level", () => {
    const uncommon: readonly CardId[] = config.rarity.uncommon;
    const rare: readonly CardId[] = config.rarity.rare;
    expect(uncommon).toContain(drawCard(streak, [], seq(0.66, 0)));
    expect(rare).toContain(drawCard(streak, [], seq(0.67, 0)));
  });

  it("each card in a level is equally likely", () => {
    const pool: Pool = { odds: { common: 1 }, only: "advantage" };
    expect(drawCard(pool, [], seq(0, 0))).toBe("remove-1-letter");
    expect(drawCard(pool, [], seq(0, 0.49))).toBe("remove-1-letter");
    expect(drawCard(pool, [], seq(0, 0.5))).toBe("second-chance");
    expect(drawCard(pool, [], seq(0, 0.99))).toBe("second-chance");
  });

  it("a level left out is never drawn", () => {
    expect(sweep({ odds: { common: 1 } })).toEqual(
      new Set(config.rarity.common),
    );
  });

  it("the prize card is never an attack or a defense", () => {
    expect(advantageCards).toHaveLength(7);
    expect(sweep(prize)).toEqual(new Set(advantageCards));
  });

  it("the defense option gives only defenses, by rarity", () => {
    expect(sweep(defenseOption)).toEqual(new Set(defenses));
    expect(sweep({ ...defenseOption, odds: { common: 1 } })).toEqual(
      new Set(["shield", "deflect"]),
    );
    expect(sweep({ ...defenseOption, odds: { uncommon: 1 } })).toEqual(
      new Set(["reverse", "capture"]),
    );
  });

  it("common and uncommon never give a defense in the shop", () => {
    for (const odds of [{ common: 1 }, { uncommon: 1 }]) {
      const seen = sweep({ odds, only: "notDefense" });
      for (const defense of defenses) expect(seen).not.toContain(defense);
    }
  });

  it("held cards are left out of the draw", () => {
    expect(
      sweep({ odds: { uncommon: 1 }, only: "advantage" }, ["x-ray"]),
    ).toEqual(new Set(["double", "extra-life"]));
  });

  it("a held defense can be drawn again", () => {
    expect(sweep(defenseOption, ["shield"])).toEqual(new Set(defenses));
  });

  it("a held card that isn't a defense is still left out next to a held defense", () => {
    const seen = sweep(streak, ["reverse", "x-ray"]);
    expect(seen).toContain("reverse");
    expect(seen).not.toContain("x-ray");
  });

  it("a waiting card counts as held", () => {
    expect(
      sweep({ odds: { uncommon: 1 }, only: "advantage" }, ["double", "x-ray"]),
    ).toEqual(new Set(["extra-life"]));
  });

  it("the same random values give the same card", () => {
    expect(drawCard(prize, [], seq(0.42, 0.17))).toBe(
      drawCard(prize, [], seq(0.42, 0.17)),
    );
  });

  it("a draw uses exactly two random numbers", () => {
    const counted = (pool: Pool, exclude: readonly CardId[]) => {
      let calls = 0;
      drawCard(pool, exclude, () => {
        calls++;
        return 0.1;
      });
      return calls;
    };
    expect(counted({ odds: { common: 1 } }, [])).toBe(2);
    expect(counted(prize, [])).toBe(2);
    expect(counted(prize, ["remove-1-letter", "second-chance"])).toBe(2);
  });

  it("the level is still picked by its odds when part of it is held", () => {
    expect(drawCard(prize, ["remove-1-letter"], seq(0.59, 0))).toBe(
      "second-chance",
    );
  });

  it("a level with nothing left falls back to any allowed card", () => {
    const exclude: CardId[] = ["remove-1-letter", "second-chance"];
    const seen = new Set<CardId | null>();
    for (let b = 0; b < 100; b++) {
      seen.add(drawCard(prize, exclude, seq(0.59, b / 100)));
    }
    expect(seen).toEqual(
      new Set(advantageCards.filter((card) => !exclude.includes(card))),
    );
  });

  it("the fallback stays inside the trigger's levels", () => {
    const rare: readonly CardId[] = config.rarity.rare;
    // Without defenses, which are never left out, the uncommon level can empty.
    const pool: Pool = { ...streak, only: "notDefense" };
    for (let b = 0; b < 100; b++) {
      const card = drawCard(pool, config.rarity.uncommon, seq(0.1, b / 100));
      expect(rare).toContain(card);
    }
  });

  it("no card when nothing is left", () => {
    expect(
      drawCard(
        { odds: { common: 1 }, only: "advantage" },
        ["remove-1-letter", "second-chance"],
        seq(0.3, 0.3),
      ),
    ).toBeNull();
  });
});

describe("drawCard edge cases", () => {
  const justBelow1 = 1 - Number.EPSILON / 2;
  const levelOf = (card: CardId | null) =>
    (["common", "uncommon", "rare"] as const).find((level) =>
      (config.rarity[level] as readonly CardId[]).includes(card as CardId),
    );
  /** How many draws land on each level, over evenly spaced first values. */
  const levelCounts = (pool: Pool, steps: number) => {
    const counts: Record<string, number> = {};
    for (let i = 0; i < steps; i++) {
      const level = levelOf(drawCard(pool, [], seq((i + 0.5) / steps, 0)));
      counts[level ?? "none"] = (counts[level ?? "none"] ?? 0) + 1;
    }
    return counts;
  };

  it("a random value of 0 picks the first level and its first card", () => {
    expect(drawCard(prize, [], seq(0, 0))).toBe("remove-1-letter");
    expect(drawCard(streak, [], seq(0, 0))).toBe("block");
  });

  it("a random value just below 1 picks the last level and its last card", () => {
    expect(drawCard(prize, [], seq(justBelow1, justBelow1))).toBe(
      "remove-3-letters",
    );
    expect(drawCard(streak, [], seq(justBelow1, justBelow1))).toBe(
      "remove-3-letters",
    );
  });

  it("the prize card is common 60%, uncommon 30% and rare 10% of the time", () => {
    expect(levelCounts(prize, 10000)).toEqual({
      common: 6000,
      uncommon: 3000,
      rare: 1000,
    });
  });

  it("the streak card is rare 1 time in 3", () => {
    expect(levelCounts(streak, 3000)).toEqual({ uncommon: 2000, rare: 1000 });
  });

  it("odds are relative, whatever they sum to", () => {
    const scaled = (factor: number): Pool => ({
      odds: { common: 6 * factor, uncommon: 3 * factor, rare: 1 * factor },
      only: "advantage",
    });
    for (const factor of [0.05, 1, 10]) {
      for (let a = 0; a < 100; a++) {
        for (let b = 0; b < 10; b++) {
          const random = () => seq((a + 0.5) / 100, (b + 0.5) / 10);
          expect(drawCard(scaled(factor), [], random())).toBe(
            drawCard(prize, [], random()),
          );
        }
      }
    }
  });

  it("a level with zero odds is never drawn, even as the fallback", () => {
    const pool: Pool = {
      odds: { common: 0, uncommon: 1, rare: 0 },
      only: "advantage",
    };
    expect(sweep(pool)).toEqual(new Set(["double", "x-ray", "extra-life"]));
    expect(sweep(pool, ["double", "x-ray", "extra-life"])).toEqual(
      new Set([null]),
    );
  });

  it("with every uncommon and rare held, an uncommon or rare draw gives only an uncommon defense, never a common card", () => {
    expect(
      sweep(streak, [...config.rarity.uncommon, ...config.rarity.rare]),
    ).toEqual(new Set(["reverse", "capture"]));
  });

  it("every card held gives no card and still uses two random numbers", () => {
    let calls = 0;
    const all = Object.keys(cardType) as CardId[];
    const card = drawCard(prize, all, () => {
      calls++;
      return 0.5;
    });
    expect(card).toBeNull();
    expect(calls).toBe(2);
  });

  it("the shop's common option gives no card rather than a defense", () => {
    const common: Pool = { odds: { common: 1 }, only: "notDefense" };
    expect(
      sweep(common, [
        "remove-1-letter",
        "second-chance",
        "pressure",
        "banned-letter",
      ]),
    ).toEqual(new Set([null]));
  });

  it("the shop's uncommon option gives no card rather than a defense", () => {
    const uncommon: Pool = { odds: { uncommon: 1 }, only: "notDefense" };
    expect(
      sweep(uncommon, [
        "block",
        "double",
        "x-ray",
        "extra-life",
        "curse",
        "card-steal",
      ]),
    ).toEqual(new Set([null]));
  });

  it("held defenses don't move the defense option off its level", () => {
    expect(
      sweep({ ...defenseOption, odds: { common: 1 } }, ["shield", "deflect"]),
    ).toEqual(new Set(["shield", "deflect"]));
  });

  it("holding every defense, the defense option still gives one", () => {
    expect(sweep(defenseOption, [...defenses])).toEqual(new Set(defenses));
  });

  it("the prize fallback reaches the only Advantage card left, whatever level was picked", () => {
    const held = advantageCards.filter((card) => card !== "remove-3-letters");
    expect(sweep(prize, held)).toEqual(new Set(["remove-3-letters"]));
  });

  it("the prize fallback never gives an attack or a defense", () => {
    const held: CardId[] = ["remove-1-letter", "second-chance", "double"];
    for (const card of sweep(prize, held)) {
      expect(advantageCards).toContain(card);
      expect(held).not.toContain(card);
    }
  });

  it("the order of the held cards doesn't change the draw", () => {
    const held: CardId[] = ["second-chance", "x-ray", "remove-1-letter"];
    for (let a = 0; a < 100; a++) {
      for (let b = 0; b < 10; b++) {
        expect(drawCard(prize, held, seq(a / 100, b / 10))).toBe(
          drawCard(prize, [...held].reverse(), seq(a / 100, b / 10)),
        );
      }
    }
  });
});
