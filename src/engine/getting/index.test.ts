import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeState, sampleSettings } from "../../fixtures";
import type { GameState, Reveal } from "../types";
import { afterReveal, beforeRound, dealStartingHands } from "./index";
import { lastPlaceCard } from "./last-place";
import { prizeCard } from "./prize";
import { openShop } from "./shop";
import { streakCard } from "./streak";

// Each rule is replaced by a spy that tags the state with its name, so these
// tests hold whatever the real rules do.
const { tag } = vi.hoisted(() => ({
  tag:
    (name: string) =>
    (state: GameState): GameState => ({
      ...state,
      events: [...state.events, { id: 0, kind: "shopSkipped", player: name }],
    }),
}));
vi.mock("./starting-hand", () => ({
  startingHand: vi.fn(tag("startingHand")),
}));
vi.mock("./streak", () => ({ streakCard: vi.fn(tag("streakCard")) }));
vi.mock("./prize", () => ({ prizeCard: vi.fn(tag("prizeCard")) }));
vi.mock("./last-place", () => ({ lastPlaceCard: vi.fn(tag("lastPlaceCard")) }));
vi.mock("./shop", () => ({ openShop: vi.fn(tag("openShop")) }));

const meta = { now: 0, seed: 1 };
const reveal: Reveal = { player: "ana", positions: [0], source: "letter" };
const shopOff = makeState();
const shopOn = makeState({ settings: { ...sampleSettings, shop: true } });

function ran(state: GameState): string[] {
  return state.events.map((e) =>
    e.kind === "shopSkipped" ? (e.player ?? "") : "",
  );
}

beforeEach(() => vi.clearAllMocks());

describe("getting cards", () => {
  it("deals starting hands with the shop off and on", () => {
    expect(ran(dealStartingHands(shopOff, meta))).toEqual(["startingHand"]);
    expect(ran(dealStartingHands(shopOn, meta))).toEqual(["startingHand"]);
  });

  it("gives streak and prize cards on a reveal with the shop off", () => {
    expect(ran(afterReveal(shopOff, reveal, meta)).sort()).toEqual([
      "prizeCard",
      "streakCard",
    ]);
    expect(vi.mocked(streakCard).mock.calls[0]?.[1]).toBe(reveal);
    expect(vi.mocked(prizeCard).mock.calls[0]?.[1]).toBe(reveal);
  });

  it("gives only the prize card on a reveal with the shop on", () => {
    expect(ran(afterReveal(shopOn, reveal, meta))).toEqual(["prizeCard"]);
    expect(streakCard).not.toHaveBeenCalled();
  });

  it("gives only the last-place card before a round with the shop off", () => {
    expect(ran(beforeRound(shopOff, meta))).toEqual(["lastPlaceCard"]);
    expect(openShop).not.toHaveBeenCalled();
  });

  it("opens the shop after the last-place card with the shop on", () => {
    expect(ran(beforeRound(shopOn, meta))).toEqual([
      "lastPlaceCard",
      "openShop",
    ]);
    const lastPlaceResult = vi.mocked(lastPlaceCard).mock.results[0]?.value;
    expect(vi.mocked(openShop).mock.calls[0]?.[0]).toBe(lastPlaceResult);
  });
});
