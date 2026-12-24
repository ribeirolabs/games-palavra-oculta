import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { canPlayCard } from "../actions/playCard";
import { toHeldCard } from "../hand";
import { landAttack, startAttack } from "../reaction";
import { redirectAttack } from "../redirect";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type { Action, Attack, GameState, HeldCard } from "../types";
import { publicView } from "../view";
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
const steal = (from: string, card: HeldCard["card"]) =>
  ({ type: "chooseSteal", from, card }) as Action;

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

/** The same game with these players away. */
const away = (state: GameState, ...ids: string[]): GameState => ({
  ...state,
  players: state.players.map((p) =>
    ids.includes(p.id) ? { ...p, away: true } : p,
  ),
});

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

  it("Card Steal takes the chosen card", () => {
    const next = act(aim(setup(), "bruno"), steal("bruno", "double"));
    expect(hand(next, "ana").at(-1)).toEqual(up("double"));
    expect(hand(next, "bruno")).toEqual([up("x-ray")]);
    expect(markers(next)).toEqual([]);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(next.events.filter((e) => e.kind === "cardEarned")).toMatchObject([
      { player: "ana", card: "double", source: "steal", waits: false },
    ]);
  });

  it("Only the attacked player's cards can be taken", () => {
    const open = aim(setup({ carla: [up("curse")] }), "bruno");
    expect(act(open, steal("carla", "curse"))).toBe(open);
  });

  it("A face-down defense can't be taken", () => {
    const state: GameState = {
      ...setup({ bruno: [up("double"), toHeldCard("shield")] }),
      phase: {
        kind: "choosingSteal",
        play: { player: "ana", card: "card-steal" },
      },
      effects: [
        {
          id: 1,
          card: "card-steal",
          from: "ana",
          on: "bruno",
          sinceRound: 1,
          spent: false,
        },
      ],
    };
    expect(act(state, steal("bruno", "shield"))).toBe(state);
  });

  it("A card the thief already holds can't be taken", () => {
    const state = setup({
      ana: [up("card-steal"), up("double")],
      bruno: [up("double"), up("x-ray"), up("curse")],
    });
    const open = aim(state, "bruno");
    expect(open.phase.kind).toBe("choosingSteal");
    expect(act(open, steal("bruno", "double"))).toBe(open);
  });

  it("A stolen rare card keeps its count", () => {
    const state = setup({
      bruno: [{ card: "toll", faceUp: true, roundsLeft: 1 }, up("double")],
    });
    const next = act(aim(state, "bruno"), steal("bruno", "toll"));
    expect(hand(next, "ana").find((h) => h.card === "toll")?.roundsLeft).toBe(
      1,
    );
  });

  it("A thief with a full hand takes a card with no full-hand choice", () => {
    const state = setup({
      ana: [up("card-steal"), toHeldCard("shield"), up("extra-life")],
    });
    const next = act(aim(state, "bruno"), steal("bruno", "double"));
    expect(hand(next, "ana")).toHaveLength(3);
    expect(next.pendingCards).toEqual([]);
  });

  it("A defense revealed by the steal can be taken", () => {
    const state = setup({
      bruno: [up("double"), up("x-ray"), toHeldCard("capture")],
    });
    const opened = aim(state, "bruno");
    expect(opened.phase.kind).toBe("reaction");
    const choosing = act(opened, through);
    expect(choosing.phase.kind).toBe("choosingSteal");
    const next = act(choosing, steal("bruno", "capture"));
    expect(hand(next, "ana").find((h) => h.card === "capture")).toEqual(
      up("capture"),
    );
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
    const state = setup({ ana: [up("extra-life"), up("curse")] });
    const next = landAttack(state, reversed, meta);
    expect(next.phase).toEqual({
      kind: "choosingSteal",
      play: { player: "bruno", card: "card-steal" },
    });
    expect(markers(next)).toMatchObject([{ from: "bruno", on: "ana" }]);
    const stolen = act(next, steal("ana", "extra-life"));
    expect(hand(stolen, "bruno").map((h) => h.card)).toContain("extra-life");

    const shielded = setup({
      ana: [up("extra-life"), up("curse"), toHeldCard("shield")],
    });
    const opened = startAttack(shielded, reversed, meta);
    expect(opened.phase.kind).toBe("reaction");
    const landed = act(opened, through);
    expect(landed.phase).toEqual(next.phase);
  });

  it("A deflected Card Steal lets the deflector steal from the new target", () => {
    const state = {
      ...setup({ carla: [up("curse"), up("block")] }),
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

  it("A revealed defense the thief holds can still be taken", () => {
    const state = setup({
      ana: [up("card-steal"), up("shield")],
      bruno: [toHeldCard("shield"), up("curse")],
    });
    const choosing = act(aim(state, "bruno"), through);
    expect(choosing.phase.kind).toBe("choosingSteal");
    const next = act(choosing, steal("bruno", "shield"));
    expect(hand(next, "ana")).toEqual([up("shield"), up("shield")]);
    expect(hand(next, "bruno")).toEqual([up("curse")]);
  });

  it("A player whose only face-up cards are defenses the thief holds can be targeted", () => {
    const state = setup({
      ana: [up("card-steal"), toHeldCard("shield")],
      bruno: [],
      carla: [up("shield")],
    });
    const card = getCard("card-steal")!;
    expect(card.canTarget!(state, "ana", "carla")).toBe(true);
    expect(card.canPlay(state, "ana")).toBe(true);
  });

  it("Card Steal can be played when the only face-up cards to take are defenses the thief holds hidden", () => {
    const state = setup({
      ana: [up("card-steal"), toHeldCard("shield")],
      bruno: [up("shield"), up("shield")],
    });
    expect(getCard("card-steal")!.canPlay(state, "ana")).toBe(true);
    expect(canPlayCard(state, "ana", "card-steal")).toBe(true);
  });

  it("Card Steal takes the only card there is to take, with no pick", () => {
    const next = aim(setup({ bruno: [up("double")] }), "bruno");
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(hand(next, "ana")).toEqual([up("double")]);
    expect(hand(next, "bruno")).toEqual([]);
    expect(markers(next)).toEqual([]);
    expect(next.events.filter((e) => e.kind === "cardEarned")).toMatchObject([
      { player: "ana", card: "double", source: "steal", waits: false },
    ]);
  });

  it("Cards the thief already holds don't count for the pick", () => {
    const state = setup({
      ana: [up("card-steal"), up("double"), up("x-ray")],
      bruno: [up("double"), up("curse"), up("x-ray")],
    });
    const next = aim(state, "bruno");
    expect(next.phase).toEqual({ kind: "turn" });
    expect(hand(next, "ana").at(-1)).toEqual(up("curse"));
    expect(hand(next, "bruno")).toEqual([up("double"), up("x-ray")]);
  });

  it("A revealed defense that is the only card to take is taken after the countdown", () => {
    const opened = aim(setup({ bruno: [toHeldCard("capture")] }), "bruno");
    expect(opened.phase.kind).toBe("reaction");
    expect(hand(opened, "bruno")).toHaveLength(1);
    const next = act(opened, through);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(hand(next, "ana")).toEqual([up("capture")]);
    expect(hand(next, "bruno")).toEqual([]);
  });

  it("With two different cards to take, one of them a revealed defense, the pick opens", () => {
    const state = setup({ bruno: [toHeldCard("shield"), up("double")] });
    const next = act(aim(state, "bruno"), through);
    expect(next.phase.kind).toBe("choosingSteal");
    expect(hand(next, "bruno")).toHaveLength(2);
  });

  it("A reversed Card Steal takes the only card for the reverser", () => {
    const state = setup({
      ana: [up("card-steal"), up("curse")],
      bruno: [toHeldCard("reverse")],
    });
    const next = act(aim(state, "bruno"), {
      type: "playDefense",
      card: "reverse",
    } as Action);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(hand(next, "ana")).toEqual([]);
    expect(hand(next, "bruno")).toEqual([up("curse")]);
  });

  it("A deflected Card Steal takes the only card for the deflector", () => {
    const state = setup({
      bruno: [toHeldCard("deflect")],
      carla: [up("curse")],
      ana: [up("card-steal"), up("x-ray")],
    });
    const next = act(
      aim(state, "bruno"),
      { type: "playDefense", card: "deflect" } as Action,
      { type: "chooseRedirectTarget", target: "carla" } as Action,
    );
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(hand(next, "bruno")).toEqual([up("curse")]);
    expect(hand(next, "carla")).toEqual([]);
    expect(hand(next, "ana")).toEqual([up("x-ray")]);
  });

  it("A stolen rare card keeps its count, with no pick too", () => {
    const toll: HeldCard = { card: "toll", faceUp: true, roundsLeft: 1 };
    const next = aim(setup({ bruno: [toll] }), "bruno");
    expect(hand(next, "ana")).toEqual([toll]);
  });

  it("No Cancelar window is left after a steal with no pick", () => {
    const picking = act(setup({ bruno: [up("double")] }), {
      type: "playCard",
      player: "ana",
      card: "card-steal",
    } as Action);
    expect(publicView(picking).cancelWindow).not.toBeNull();
    const next = act(picking, {
      type: "chooseTarget",
      target: "bruno",
    } as Action);
    expect(publicView(next).cancelWindow).toBeNull();

    const hidden = aim(setup({ bruno: [toHeldCard("shield")] }), "bruno");
    expect(publicView(act(hidden, through)).cancelWindow).toBeNull();
  });

  it("Two copies of one revealed defense: one is taken with no pick", () => {
    const state = setup({
      bruno: [toHeldCard("shield"), toHeldCard("shield")],
    });
    const next = act(aim(state, "bruno"), through);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(hand(next, "ana")).toEqual([up("shield")]);
    expect(hand(next, "bruno")).toEqual([up("shield")]);
  });

  it("Card Steal can't be played with nothing to take", () => {
    const state = setup({ bruno: [] });
    expect(getCard("card-steal")!.canPlay(state, "ana")).toBe(false);
  });

  it("An away player can't be the victim", () => {
    const choosing = act(away(setup({ carla: [up("double")] }), "bruno"), {
      type: "playCard",
      player: "ana",
      card: "card-steal",
    } as Action);
    expect(choosing.phase.kind).toBe("choosingTarget");
    expect(
      act(choosing, { type: "chooseTarget", target: "bruno" } as Action),
    ).toBe(choosing);
  });

  it("Card Steal can't be played when only an away player has cards to take", () => {
    const state = setup();
    expect(canPlayCard(state, "ana", "card-steal")).toBe(true);
    expect(canPlayCard(away(state, "bruno"), "ana", "card-steal")).toBe(false);
  });
});
