import { describe, expect, it } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { canPlayCard } from "../actions/playCard";
import { toHeldCard } from "../hand";
import { landAttack } from "../reaction";
import { redirectAttack } from "../redirect";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type { Action, Attack, GameState, HeldCard, Player } from "../types";

const meta = { now: 1000, seed: 1 };
const up = (card: HeldCard["card"], roundsLeft: number | null = null) => ({
  card,
  faceUp: true,
  roundsLeft,
});

/** Ana, bruno and carla, ana to play. Ana holds Card Steal. */
function setup(
  hands: Partial<Record<string, HeldCard[]>> = {},
  extra: Partial<Record<string, Partial<Player>>> = {},
): GameState {
  const all: Record<string, HeldCard[]> = {
    ana: [up("card-steal")],
    bruno: [up("double"), up("x-ray")],
    carla: [up("curse")],
    ...hands,
  };
  return startTimer(
    makeState({
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, { hand: all[id] ?? [], ...extra[id] }),
      ),
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const act = (state: GameState, ...actions: Action[]) =>
  actions.reduce((s, a) => reduce(s, { ...a, ...meta } as Action), state);
const a = (action: Record<string, unknown>) => action as unknown as Action;
const aim = (target: string) => [
  a({ type: "playCard", player: "ana", card: "card-steal" }),
  a({ type: "chooseTarget", target }),
];
const through = a({ type: "letAttackThrough" });
const steal = (from: string, card: HeldCard["card"]) =>
  a({ type: "chooseSteal", from, card });
const leaves = (player: string) => a({ type: "playerLeaves", player });

const hand = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)?.hand.map((h) => h.card);
const markers = (state: GameState) =>
  state.effects.filter((e) => e.card === "card-steal");
const holdsSteal = (state: GameState) =>
  state.players.filter((p) => p.hand.some((h) => h.card === "card-steal"));

const attack: Attack = {
  card: "card-steal",
  from: "ana",
  target: "bruno",
  chain: [],
};
const deflectedToCarla = redirectAttack(attack, "deflect", "carla");
const reversedToAna = redirectAttack(attack, "reverse", "ana");

describe("card-steal edge cases", () => {
  it("Card Steal can be played on a player whose only face-up card is another Card Steal", () => {
    // The played Card Steal leaves the hand, so the thief no longer has it.
    const state = setup({ bruno: [up("card-steal")], carla: [] });
    expect(canPlayCard(state, "ana", "card-steal")).toBe(true);
    const next = act(state, ...aim("bruno"), steal("bruno", "card-steal"));
    expect(hand(next, "ana")).toEqual(["card-steal"]);
    expect(hand(next, "bruno")).toEqual([]);
  });

  it("a card the thief holds face down can't be stolen even when the victim's copy is revealed", () => {
    const state = setup({
      ana: [up("card-steal"), toHeldCard("shield")],
      bruno: [up("shield"), up("double")],
    });
    const open = act(state, ...aim("bruno"), through);
    expect(open.phase.kind).toBe("choosingSteal");
    expect(act(open, steal("bruno", "shield"))).toBe(open);
    expect(hand(act(open, steal("bruno", "double")), "ana")).toContain(
      "double",
    );
  });

  it("a steal that finds nothing keeps the turn running and the revealed defense face up", () => {
    const state = setup({
      ana: [up("card-steal"), up("shield")],
      bruno: [toHeldCard("shield")],
    });
    const next = act(state, ...aim("bruno"), through);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(next.pauseReasons).toEqual([]);
    expect(next.countdown).toBeNull();
    expect(next.players[1]!.hand).toEqual([up("shield")]);
  });

  it("a hidden defense the thief doesn't hold is taken face up once let through", () => {
    const state = setup({ bruno: [toHeldCard("shield")] });
    const next = act(state, ...aim("bruno"), through, steal("bruno", "shield"));
    expect(next.players[0]!.hand).toEqual([up("shield")]);
    expect(hand(next, "bruno")).toEqual([]);
  });

  it("a stolen rare card keeps its rounds and arrives face up in a full hand", () => {
    const state = setup({
      ana: [up("card-steal"), up("double"), toHeldCard("shield")],
      bruno: [up("toll", 2)],
    });
    const next = act(state, ...aim("bruno"), steal("bruno", "toll"));
    expect(next.players[0]!.hand).toEqual([
      up("double"),
      toHeldCard("shield"),
      up("toll", 2),
    ]);
    expect(next.pendingCards).toEqual([]);
  });

  it("Capture keeps the Card Steal and ends the steal", () => {
    const state = setup({ bruno: [up("double"), toHeldCard("capture")] });
    const next = act(
      state,
      ...aim("bruno"),
      a({ type: "playDefense", card: "capture" }),
    );
    expect(next.phase).toEqual({ kind: "turn" });
    expect(markers(next)).toEqual([]);
    expect(next.players[1]!.hand).toEqual([up("double"), up("card-steal")]);
    expect(hand(next, "ana")).toEqual([]);
  });

  it("Capture by a player already holding Card Steal discards it", () => {
    const state = setup({
      bruno: [up("card-steal"), toHeldCard("capture")],
    });
    const next = act(
      state,
      ...aim("bruno"),
      a({ type: "playDefense", card: "capture" }),
    );
    expect(next.phase).toEqual({ kind: "turn" });
    expect(hand(next, "bruno")).toEqual(["card-steal"]);
    expect(holdsSteal(next).map((p) => p.id)).toEqual(["bruno"]);
  });

  it("a deflected then reversed Card Steal lets the reverser rob the deflector", () => {
    const state = setup();
    const back = redirectAttack(deflectedToCarla, "reverse", "bruno");
    const open = landAttack(state, back, meta);
    expect(open.phase).toEqual({
      kind: "choosingSteal",
      play: { player: "carla", card: "card-steal" },
    });
    expect(markers(open)).toMatchObject([{ from: "carla", on: "bruno" }]);
    const next = act(open, steal("bruno", "double"));
    expect(hand(next, "carla")).toEqual(["curse", "double"]);
    expect(next.turn?.player).toBe("ana");
  });

  it("a Card Steal reversed onto an empty-handed attacker is spent with nothing taken", () => {
    const next = landAttack(setup({ ana: [] }), reversedToAna, meta);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(markers(next)).toEqual([]);
    expect(next.turn?.player).toBe("ana");
  });

  it("a deflect can't send Card Steal to a player the deflector can't rob", () => {
    const state = {
      ...setup({ carla: [up("double")] }),
      phase: { kind: "choosingRedirectTarget", attack },
    } as GameState;
    expect(
      act(state, a({ type: "chooseRedirectTarget", target: "carla" })),
    ).toBe(state);
  });

  it("an out player can be robbed", () => {
    const state = setup({}, { carla: { out: true } });
    const next = act(state, ...aim("carla"), steal("carla", "curse"));
    expect(hand(next, "ana")).toEqual(["curse"]);
  });

  it("the robbed player leaving after a deflect gives the Card Steal to the deflector", () => {
    const open = landAttack(setup({ ana: [] }), deflectedToCarla, meta);
    const next = act(open, leaves("carla"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(next.players.find((p) => p.id === "bruno")!.hand).toEqual([
      up("double"),
      up("x-ray"),
      up("card-steal"),
    ]);
    expect(markers(next)).toEqual([]);
  });

  it("the robbed turn player leaving after a reverse gives the Card Steal to the reverser", () => {
    // Owner decision 45: the steal ends and Card Steal goes back to the thief.
    const open = landAttack(
      setup({ ana: [up("extra-life")] }),
      reversedToAna,
      meta,
    );
    expect(open.phase.kind).toBe("choosingSteal");
    const next = act(open, leaves("ana"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("bruno");
    expect(hand(next, "bruno")).toEqual(["double", "x-ray", "card-steal"]);
  });

  it("the deflector leaving mid-choice discards the Card Steal and the turn goes on", () => {
    const open = landAttack(setup({ ana: [] }), deflectedToCarla, meta);
    const next = act(open, leaves("bruno"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(hand(next, "carla")).toEqual(["curse"]);
    expect(holdsSteal(next)).toEqual([]);
    expect(markers(next)).toEqual([]);
  });

  it("the thief leaving mid-choice discards the Card Steal and passes the turn", () => {
    const open = act(setup(), ...aim("bruno"));
    const next = act(open, leaves("ana"));
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("bruno");
    expect(hand(next, "bruno")).toEqual(["double", "x-ray"]);
    expect(holdsSteal(next)).toEqual([]);
    expect(markers(next)).toEqual([]);
  });

  it("a host pause holds the card choice until it is lifted", () => {
    const open = act(
      act(setup(), ...aim("bruno")),
      a({ type: "setPause", reason: "manual", paused: true }),
    );
    expect(act(open, steal("bruno", "double"))).toBe(open);
    const resumed = act(
      open,
      a({ type: "setPause", reason: "manual", paused: false }),
      steal("bruno", "double"),
    );
    expect(hand(resumed, "ana")).toEqual(["double"]);
  });

  it("open card details hold the card choice until closed", () => {
    const open = act(
      act(setup(), ...aim("bruno")),
      a({ type: "openCardDetails", details: { owner: "bruno", index: 0 } }),
    );
    expect(open.cardDetails).not.toBeNull();
    expect(act(open, steal("bruno", "double"))).toBe(open);
    const closed = act(
      open,
      a({ type: "closeCardDetails" }),
      steal("bruno", "double"),
    );
    expect(hand(closed, "ana")).toEqual(["double"]);
    expect(closed.pauseReasons).toEqual([]);
  });

  it("the same steal replayed gives the same game", () => {
    const state = setup({ bruno: [up("double"), toHeldCard("capture")] });
    const run = () =>
      act(state, ...aim("bruno"), through, steal("bruno", "capture"));
    expect(run()).toEqual(run());
    expect(hand(run(), "ana")).toEqual(["capture"]);
  });
});
