import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { lastPlaceCard } from "./last-place";

const meta = { now: 0, seed: 1 };

describe("lastPlaceCard", () => {
  it("gives no card yet", () => {
    const hand = [{ card: "shield" as const, faceUp: false, roundsLeft: null }];
    const state = makeState({
      players: ["ana", "bruno", "carla"].map((id) => makePlayer(id, { hand })),
    });
    const next = lastPlaceCard(state, meta);
    expect(next).toBe(state);
    expect(next.pendingCards).toEqual([]);
  });
});
