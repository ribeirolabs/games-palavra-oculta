import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../fixtures";
import { canRedirectTo, redirectAttack } from "./redirect";
import type { Attack, CardDefinition, GameState } from "./types";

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

  it("keeps the attack card's limit", () => {
    const state = game(["carla"]);
    const toll: Attack = { ...base, card: "toll" };
    expect(canRedirectTo(state, toll, "carla")).toBe(false);
    expect(fakes.toll!.canTarget).toHaveBeenCalledWith(state, "bruno", "carla");
  });
});
