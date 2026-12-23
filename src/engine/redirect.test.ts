import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../fixtures";
import { canRedirectTo, redirectAttack, withoutPlayed } from "./redirect";
import type { Attack, CardDefinition, GameState, HeldCard } from "./types";

// A fake Toll whose limit refuses out players, so these tests hold whatever
// the real card does.
const { fakes } = vi.hoisted(() => ({
  fakes: {} as Partial<Record<string, CardDefinition>>,
}));
vi.mock("./cards", () => ({ getCard: (id: string) => fakes[id] }));

beforeEach(() => {
  fakes.toll = {
    id: "toll",
    type: "attack",
    timing: "turn",
    needs: "target",
    canPlay: () => true,
    canTarget: vi.fn(
      (state: GameState, _from: string, target: string) =>
        !state.players.find((p) => p.id === target)?.out,
    ),
    play: (state) => state,
  };
});

const base: Attack = { card: "block", from: "ana", target: "bruno", chain: [] };

function game(out: string[] = []): GameState {
  return makeState({
    players: ["ana", "bruno", "carla", "dani"].map((id) =>
      makePlayer(id, { out: out.includes(id) }),
    ),
  });
}

/** The same game with these players away. */
const away = (state: GameState, ...ids: string[]): GameState => ({
  ...state,
  players: state.players.map((p) =>
    ids.includes(p.id) ? { ...p, away: true } : p,
  ),
});

describe("redirectAttack", () => {
  it("records who sent it where", () => {
    expect(redirectAttack(base, "deflect", "carla")).toEqual({
      card: "block",
      from: "bruno",
      target: "carla",
      chain: [{ by: "bruno", defense: "deflect", to: "carla" }],
    });
  });

  it("adds up the links", () => {
    const once = redirectAttack(base, "deflect", "carla");
    expect(redirectAttack(once, "reverse", "bruno")).toEqual({
      card: "block",
      from: "carla",
      target: "bruno",
      chain: [
        { by: "bruno", defense: "deflect", to: "carla" },
        { by: "carla", defense: "reverse", to: "bruno" },
      ],
    });
  });

  it("sends Reverse after Deflect back to the deflector", () => {
    const deflected = redirectAttack(base, "deflect", "carla");
    const reversed = redirectAttack(deflected, "reverse", deflected.from);
    expect(reversed.target).toBe("bruno");
  });
});

describe("canRedirectTo", () => {
  it("refuses sending it to yourself", () => {
    expect(canRedirectTo(game(), base, "bruno")).toBe(false);
  });

  it("refuses a player not in the game", () => {
    expect(canRedirectTo(game(), base, "zoe")).toBe(false);
  });

  it("accepts an out player", () => {
    expect(canRedirectTo(game(["carla"]), base, "carla")).toBe(true);
  });

  it("refuses an away player", () => {
    expect(canRedirectTo(away(game(), "carla"), base, "carla")).toBe(false);
    expect(canRedirectTo(away(game(), "carla"), base, "dani")).toBe(true);
  });

  it("keeps the attack card's limit", () => {
    const state = game(["carla"]);
    const toll: Attack = { ...base, card: "toll" };
    expect(canRedirectTo(state, toll, "carla")).toBe(false);
    expect(fakes.toll!.canTarget).toHaveBeenCalledWith(state, "bruno", "carla");
  });
});

describe("withoutPlayed", () => {
  const reverse = (faceUp: boolean): HeldCard => ({
    card: "reverse",
    faceUp,
    roundsLeft: null,
  });
  const state = makeState({
    players: [
      makePlayer("ana", { hand: [reverse(true)] }),
      makePlayer("bruno", { hand: [reverse(true), reverse(false)] }),
    ],
  });

  it("takes out one copy, the first, when two are held", () => {
    const next = withoutPlayed(state, "bruno", "reverse");
    expect(next.players[1]!.hand).toEqual([reverse(false)]);
    expect(next.players[0]).toBe(state.players[0]);
  });

  it("leaves the hand alone when the card isn't held", () => {
    expect(withoutPlayed(state, "bruno", "shield").players).toEqual(
      state.players,
    );
  });
});
