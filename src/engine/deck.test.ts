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

  it("a held face-down defense is never drawn again", () => {
    expect(sweep(defenseOption, ["shield"])).not.toContain("shield");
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
    for (let b = 0; b < 100; b++) {
      const card = drawCard(streak, config.rarity.uncommon, seq(0.1, b / 100));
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
