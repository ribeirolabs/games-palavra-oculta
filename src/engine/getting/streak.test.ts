import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import type { Reveal } from "../types";
import { streakCard } from "./streak";

const meta = { now: 0, seed: 1 };
const reveal: Reveal = { player: "ana", positions: [0], source: "letter" };

describe("streakCard", () => {
  it("gives no card yet", () => {
    const hand = [{ card: "shield" as const, faceUp: false, roundsLeft: null }];
    const state = makeState({
      players: ["ana", "bruno", "carla"].map((id) => makePlayer(id, { hand })),
    });
    const next = streakCard(state, reveal, meta);
    expect(next).toBe(state);
    expect(next.pendingCards).toEqual([]);
  });
});
