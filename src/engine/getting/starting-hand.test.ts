import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { startingHand } from "./starting-hand";

const meta = { now: 0, seed: 1 };

describe("startingHand", () => {
  it("gives no card yet", () => {
    const hand = [{ card: "shield" as const, faceUp: false, roundsLeft: null }];
    const state = makeState({
      players: ["ana", "bruno", "carla"].map((id) => makePlayer(id, { hand })),
    });
    const next = startingHand(state, meta);
    expect(next).toBe(state);
    expect(next.pendingCards).toEqual([]);
  });
});
