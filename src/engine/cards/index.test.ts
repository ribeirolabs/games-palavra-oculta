import { describe, expect, it } from "vitest";
import type { CardDefinition } from "../types";
import { collectCards } from "./index";

function fakeCard(id: CardDefinition["id"]): CardDefinition {
  return {
    id,
    type: "attack",
    timing: "turn",
    needs: "nothing",
    canPlay: () => true,
    play: (state) => state,
  };
}

describe("card list", () => {
  it("keys the cards by id", () => {
    const block = fakeCard("block");
    const toll = fakeCard("toll");
    expect(
      collectCards({
        "./block.ts": { default: block },
        "./toll.ts": { default: toll },
      }),
    ).toEqual({ block, toll });
  });

  it("throws naming both files when two cards share an id", () => {
    expect(() =>
      collectCards({
        "./block.ts": { default: fakeCard("block") },
        "./other.ts": { default: fakeCard("block") },
      }),
    ).toThrow(/block.*\.\/block\.ts.*\.\/other\.ts/);
  });
});
