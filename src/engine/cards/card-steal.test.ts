import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { landAttack, startAttack } from "../reaction";
import { redirectAttack } from "../redirect";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type { Action, Attack, GameState, HeldCard } from "../types";
import { getCard } from "./index";

const meta = { now: 1000, seed: 1 };
const up = (card: HeldCard["card"]): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});

/**
 * Ana, bruno and carla, ana to play, turn timer started at 0. Ana holds
 * Card Steal; bruno holds `double` and `x-ray` face up.
 */
function setup(hands: Partial<Record<string, HeldCard[]>> = {}): GameState {
  const all: Record<string, HeldCard[]> = {
    ana: [up("card-steal")],
    bruno: [up("double"), up("x-ray")],
    carla: [],
    ...hands,
  };
  return startTimer(
    makeState({
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, { hand: all[id] ?? [] }),
      ),
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const act = (state: GameState, ...actions: Action[]) =>
  actions.reduce((s, a) => reduce(s, { ...a, ...meta } as Action), state);

const aim = (state: GameState, target: string) =>
  act(
    state,
    { type: "playCard", player: "ana", card: "card-steal" } as Action,
    { type: "chooseTarget", target } as Action,
  );

const through = { type: "letAttackThrough" } as Action;

const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!.hand;
const markers = (state: GameState) =>
  state.effects.filter((e) => e.card === "card-steal");

const attack: Attack = {
  card: "card-steal",
  from: "ana",
  target: "bruno",
  chain: [],
};

describe("card-steal", () => {
  it("Card Steal is registered", () => {
    expect(getCard("card-steal")).toMatchObject({
      type: "attack",
      timing: "turn",
      needs: "target",
    });
  });

  it("Card Steal opens the card choice once it lands", () => {
    const next = aim(setup(), "bruno");
    expect(next.phase).toEqual({
      kind: "choosingSteal",
      play: { player: "ana", card: "card-steal" },
    });
    expect(markers(next)).toMatchObject([{ from: "ana", on: "bruno" }]);
  });

  it("Shield cancels Card Steal", () => {
    const state = setup({
      bruno: [up("double"), toHeldCard("shield")],
    });
    const next = act(aim(state, "bruno"), {
      type: "playDefense",
      card: "shield",
    } as Action);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(markers(next)).toEqual([]);
    expect(hand(next, "bruno").map((h) => h.card)).toEqual(["double"]);
  });

  it("A reversed Card Steal lets the reverser steal", () => {
    const reversed = redirectAttack(attack, "reverse", "ana");
    const state = setup({ ana: [up("extra-life")] });
    const next = landAttack(state, reversed, meta);
    expect(next.phase).toEqual({
      kind: "choosingSteal",
      play: { player: "bruno", card: "card-steal" },
    });
    expect(markers(next)).toMatchObject([{ from: "bruno", on: "ana" }]);

    const shielded = setup({ ana: [up("extra-life"), toHeldCard("shield")] });
    const opened = startAttack(shielded, reversed, meta);
    expect(opened.phase.kind).toBe("reaction");
    const landed = act(opened, through);
    expect(landed.phase).toEqual(next.phase);
  });

  it("A deflected Card Steal lets the deflector steal from the new target", () => {
    const state = {
      ...setup({ carla: [up("curse")] }),
      phase: { kind: "choosingRedirectTarget", attack },
    } as GameState;
    const next = act(state, {
      type: "chooseRedirectTarget",
      target: "carla",
    } as Action);
    expect(next.phase).toEqual({
      kind: "choosingSteal",
      play: { player: "bruno", card: "card-steal" },
    });
    expect(markers(next)).toMatchObject([{ from: "bruno", on: "carla" }]);
  });

  it("A player with nothing to take can't be targeted", () => {
    const state = setup({
      ana: [up("card-steal"), up("double")],
      carla: [up("double")],
    });
    const choosing = act(state, {
      type: "playCard",
      player: "ana",
      card: "card-steal",
    } as Action);
    expect(
      act(choosing, { type: "chooseTarget", target: "carla" } as Action),
    ).toBe(choosing);

    const hidden = setup({ carla: [toHeldCard("shield")] });
    expect(getCard("card-steal")!.canTarget!(hidden, "ana", "carla")).toBe(
      true,
    );
  });

  it("The steal ends when the revealed cards are all held", () => {
    const state = setup({
      ana: [up("card-steal"), up("shield")],
      bruno: [toHeldCard("shield")],
    });
    const next = act(aim(state, "bruno"), through);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(markers(next)).toEqual([]);
    expect(hand(next, "ana").map((h) => h.card)).toEqual(["shield"]);
  });

  it("Card Steal can't be played with nothing to take", () => {
    const state = setup({ bruno: [] });
    expect(getCard("card-steal")!.canPlay(state, "ana")).toBe(false);
  });
});
