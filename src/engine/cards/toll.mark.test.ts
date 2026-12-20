import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { closeRound } from "../round";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  Player,
  PlayerId,
} from "../types";
import { hostView } from "../view";

const effect = (
  card: CardId,
  from: PlayerId,
  on: PlayerId,
  id: number,
): ActiveEffect => ({ id, card, from, on, sinceRound: 1, spent: false });

// "jabuticaba" with J, B and C revealed: A is still hidden.
function game(
  options: {
    turn?: PlayerId;
    effects?: ActiveEffect[];
    ids?: PlayerId[];
    players?: Partial<Record<PlayerId, Partial<Player>>>;
  } = {},
): GameState {
  const { ids = ["ana", "bruno", "carla"], players = {} } = options;
  return makeState({
    players: ids.map((id) => makePlayer(id, players[id])),
    round: makeRound({
      word: "jabuticaba",
      revealed: [0, 2, 6, 8],
      called: ["J", "B", "C"],
    }),
    turn: {
      player: options.turn ?? "ana",
      lettersCalled: 0,
      guesses: 0,
      cardsPlayed: 0,
    },
    effects: options.effects ?? [],
    nextId: 100,
  });
}

/** Ana holds a Toll, Bruno `defense`. */
const tollAgainst = (defense?: CardId) =>
  game({
    players: {
      ana: { hand: [toHeldCard("toll")] },
      bruno: { hand: defense ? [toHeldCard(defense)] : [] },
    },
  });

const act = (state: GameState, ...actions: ActionInput[]) =>
  actions.reduce((s, a) => reduce(s, { ...a, now: 1000, seed: 1 }), state);
const tollBruno: ActionInput[] = [
  { type: "playCard", player: "ana", card: "toll" },
  { type: "chooseTarget", target: "bruno" },
];
const guess = (correct: boolean): ActionInput => ({
  type: "judgeGuess",
  correct,
});
const tolled = (state: GameState) =>
  hostView(state)
    .players.filter((p) => p.tolled)
    .map((p) => p.id);

describe("toll mark", () => {
  it("is on the target only, until another player's guess ends the round", () => {
    const landed = act(tollAgainst(), ...tollBruno);
    expect(tolled(landed)).toEqual(["bruno"]);
    const carla = game({ turn: "carla", effects: landed.effects });
    expect(tolled(carla)).toEqual(["bruno"]);
    expect(tolled(act(carla, guess(true)))).toEqual([]);
  });

  it("is gone after the target's own correct guess", () => {
    const state = game({
      turn: "bruno",
      effects: [effect("toll", "ana", "bruno", 90)],
    });
    expect(tolled(act(state, guess(true)))).toEqual([]);
  });

  it("is gone when the round ends with no correct guess", () => {
    const state = game({ effects: [effect("toll", "ana", "bruno", 90)] });
    expect(tolled(closeRound(state, { kind: "completed" }))).toEqual([]);
  });

  it("waits for the defense", () => {
    const waiting = act(tollAgainst("shield"), ...tollBruno);
    expect(waiting.phase.kind).toBe("reaction");
    expect(tolled(waiting)).toEqual([]);
    expect(tolled(act(waiting, { type: "letAttackThrough" }))).toEqual([
      "bruno",
    ]);
  });

  it("stays after the target's correct letter", () => {
    const state = game({
      turn: "bruno",
      effects: [effect("toll", "ana", "bruno", 90)],
    });
    const next = act(state, { type: "callLetter", letter: "A" });
    expect(next.round?.called).toContain("A");
    expect(tolled(next)).toEqual(["bruno"]);
  });

  it("stays when the target goes out", () => {
    const state = game({
      turn: "bruno",
      effects: [effect("toll", "ana", "bruno", 90)],
      players: { bruno: { wrongGuesses: 1 } },
    });
    const bruno = hostView(act(state, guess(false))).players[1];
    expect(bruno).toMatchObject({ id: "bruno", out: true, tolled: true });
  });

  it.each(["shield", "capture"] as const)("never shows after %s", (card) => {
    const next = act(tollAgainst(card), ...tollBruno, {
      type: "playDefense",
      card,
    });
    expect(next.phase.kind).toBe("turn");
    expect(tolled(next)).toEqual([]);
  });

  it("is on the attacker after a Reverse", () => {
    const next = act(tollAgainst("reverse"), ...tollBruno, {
      type: "playDefense",
      card: "reverse",
    });
    expect(tolled(next)).toEqual(["ana"]);
  });

  it("is on the new target after a Deflect", () => {
    const next = act(
      tollAgainst("deflect"),
      ...tollBruno,
      { type: "playDefense", card: "deflect" },
      { type: "chooseRedirectTarget", target: "carla" },
    );
    expect(tolled(next)).toEqual(["carla"]);
  });

  it("is on nobody when the target leaves during the countdown", () => {
    const waiting = act(tollAgainst("shield"), ...tollBruno);
    expect(waiting.phase.kind).toBe("reaction");
    const left = act(waiting, { type: "playerLeaves", player: "bruno" });
    expect(left.players.map((p) => p.id)).toEqual(["ana", "carla"]);
    expect(tolled(left)).toEqual([]);
  });

  it("stays until the last of several Tolls is gone", () => {
    const state = game({
      ids: ["ana", "bruno", "carla", "dani"],
      effects: [
        effect("toll", "ana", "bruno", 90),
        effect("toll", "carla", "bruno", 91),
      ],
    });
    const one = act(state, { type: "playerLeaves", player: "ana" });
    expect(tolled(one)).toEqual(["bruno"]);
    const none = act(one, { type: "playerLeaves", player: "carla" });
    expect(tolled(none)).toEqual([]);
  });

  it("shows together with Curse and Block", () => {
    const state = game({
      effects: [
        effect("curse", "ana", "bruno", 90),
        effect("block", "ana", "bruno", 91),
        effect("toll", "ana", "bruno", 92),
      ],
    });
    expect(hostView(state).players[1]).toMatchObject({
      cursed: true,
      blocked: true,
      tolled: true,
    });
  });
});
