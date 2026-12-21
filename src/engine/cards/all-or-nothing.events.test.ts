import { describe, expect, it } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type { ActionInput, CardId, GameState, Player } from "../types";
import { hostView, publicView } from "../view";

// What the engine says when All or Nothing is played and ends. Real cards.

const act = (state: GameState, ...inputs: ActionInput[]) =>
  inputs.reduce(
    (s, input) => reduce(s, { ...input, now: 1000, seed: 1 }),
    state,
  );
const play = (card: CardId, player = "ana"): ActionInput => ({
  type: "playCard",
  player,
  card,
});
const bet = play("all-or-nothing");
const judge = (correct: boolean): ActionInput => ({
  type: "judgeGuess",
  correct,
});
const right = judge(true);
const miss = judge(false);
const pass: ActionInput = { type: "passTurn" };
const decline: ActionInput = { type: "declineAfterMiss" };

// J0 A1 B2 U3 T4 I5 C6 A7 B8 A9
const jbc = [0, 2, 6, 8];
const jbct = [...jbc, 4];

/** Ana's turn on "jabuticaba", 6 of 10 hidden, 4 points this round, no turn timer. */
function turn(
  hand: CardId[] = [],
  {
    ana,
    bruno,
    carla,
    ...overrides
  }: Partial<
    GameState & Record<"ana" | "bruno" | "carla", Partial<Player>>
  > = {},
): GameState {
  return makeState({
    players: [
      makePlayer("ana", {
        hand: (["all-or-nothing", ...hand] as CardId[]).map(toHeldCard),
        score: 30,
        roundPoints: 4,
        ...ana,
      }),
      makePlayer("bruno", bruno),
      makePlayer("carla", carla),
    ],
    round: makeRound({ word: "jabuticaba", revealed: jbc }),
    ...overrides,
  });
}

/** Puts another card in ana's hand, as if she had just earned it. */
const earn = (state: GameState, card: CardId): GameState => ({
  ...state,
  players: state.players.map((p) =>
    p.id === "ana" ? { ...p, hand: [...p.hand, toHeldCard(card)] } : p,
  ),
});

/** One more letter shown, so 5 of 10 are hidden and the bet is closed. */
const close = (state: GameState): GameState => ({
  ...state,
  round: makeRound({ word: "jabuticaba", revealed: jbct }),
});

const waiting = (card: CardId, on: string, id = 90) => ({
  id,
  card,
  from: "ana",
  on,
  sinceRound: 1,
  spent: false,
});

const player = (state: GameState, id = "ana") =>
  state.players.find((p) => p.id === id)!;
const betsOn = (state: GameState) =>
  state.effects.filter((e) => e.card === "all-or-nothing").length;

/** The action's events in order, short: "wiped", "double lost", "roundEnded". */
const said = (state: GameState) =>
  state.events.map((e) =>
    e.kind === "allOrNothingEnded"
      ? e.outcome
      : e.kind === "doubleEnded"
        ? e.scored
          ? "double scored"
          : "double lost"
        : e.kind,
  );

describe("All or Nothing's events", () => {
  it("playing it says so once, and a refused play says nothing", () => {
    const played = act(turn(), bet);
    expect(played.events).toEqual([
      { id: expect.any(Number), kind: "allOrNothingPlayed", player: "ana" },
    ]);
    const refused = act(turn([], { ana: { roundPoints: 0 } }), bet);
    expect(refused.events).toEqual([]);
  });

  it("a right guess with the bet open pays it, before the round ends", () => {
    const next = act(turn(), bet, right);
    expect(said(next)).toEqual(["paid", "roundEnded"]);
    expect(next.events[0]).toMatchObject({
      kind: "allOrNothingEnded",
      player: "ana",
    });
    expect(said(act(turn(["double"]), play("double"), bet, right))).toEqual([
      "paid",
      "double scored",
      "roundEnded",
    ]);
  });

  it("a right guess with the bet closed loses it, and a Double still scores", () => {
    expect(said(act(close(act(turn(), bet)), right))).toEqual([
      "lost",
      "roundEnded",
    ]);
    const both = close(act(turn(["double"]), play("double"), bet));
    const next = act(both, right);
    expect(said(next)).toEqual(["lost", "double scored", "roundEnded"]);
    expect(player(next).score).toBe(30 + 5 * 2 * 2);
  });

  it("a miss with the bet open wipes it, then loses a Double", () => {
    expect(said(act(turn(), bet, miss))).toEqual(["wiped"]);
    expect(said(act(turn(["double"]), play("double"), bet, miss))).toEqual([
      "wiped",
      "double lost",
    ]);
  });

  it("a miss that puts the player out wipes it, loses the Double and starts the next turn", () => {
    const state = turn(["double"], { ana: { wrongGuesses: 1 } });
    const next = act(state, play("double"), bet, miss);
    expect(said(next)).toEqual(["wiped", "double lost"]);
    expect(player(next).out).toBe(true);
    expect(next.turn?.player).toBe("bruno");
  });

  it("a miss by the last player in wipes it, then the round ends", () => {
    const state = turn([], {
      ana: { wrongGuesses: 1 },
      bruno: { out: true },
      carla: { out: true },
    });
    expect(said(act(state, bet, miss))).toEqual(["wiped", "roundEnded"]);
  });

  it("a miss with Second Chance in hand only wipes it, and declining only loses the Double", () => {
    const state = turn(["double", "second-chance"]);
    const missed = act(state, play("double"), bet, miss);
    expect(missed.phase.kind).toBe("afterMiss");
    expect(said(missed)).toEqual(["wiped"]);
    expect(publicView(missed).players[0]?.waitingDouble).not.toBeNull();
    expect(said(act(missed, decline))).toEqual(["double lost"]);
  });

  it("a miss with the bet closed loses it, and the points stay", () => {
    const next = act(close(act(turn(), bet)), miss);
    expect(said(next)).toEqual(["lost"]);
    expect(player(next)).toMatchObject({ score: 30, roundPoints: 4 });
  });

  it.each([
    ["open", (s: GameState) => s],
    ["closed", close],
  ])("passing the turn with the bet %s loses it once", (_, limit) => {
    expect(said(act(limit(act(turn(), bet)), pass))).toEqual(["lost"]);
    const both = act(turn(["double"]), play("double"), bet);
    expect(said(act(limit(both), pass))).toEqual(["lost", "double lost"]);
  });

  it("passing the turn loses it once when Block skips the next player", () => {
    const state = turn([], { effects: [waiting("block", "bruno")] });
    const next = act(state, bet, pass);
    expect(next.turn?.player).toBe("carla");
    expect(said(next)).toEqual(["lost"]);
  });

  it("ids are unique, rise in order and stay below nextId when both end in one action", () => {
    const both = act(turn(["double"]), play("double"), bet);
    for (const next of [act(both, right), act(both, miss), act(both, pass)]) {
      const ids = next.events.map((e) => e.id);
      expect(ids.length).toBeGreaterThan(1);
      expect(ids).toEqual([...new Set(ids)].sort((a, b) => a - b));
      expect(ids[0]).toBeGreaterThanOrEqual(both.nextId);
      expect(ids.at(-1)).toBeLessThan(next.nextId);
    }
  });

  it("with two Doubles the word goes from ×4 to ×12, back to ×4 after a wipe, and they end once", () => {
    const value = (s: GameState) => publicView(s).wordValue;
    const one = act(turn(["double", "second-chance"]), play("double"));
    const doubles = act(earn(one, "double"), play("double"));
    expect(value(doubles)).toBe(12 * 4);
    const both = act(doubles, bet);
    expect(value(both)).toBe(12 * 12);
    expect(said(act(both, right))).toEqual([
      "paid",
      "double scored",
      "roundEnded",
    ]);
    const kept = act(both, miss, play("second-chance"));
    expect(kept.turn?.player).toBe("ana");
    expect(value(kept)).toBe(12 * 4);
  });

  it("a wrong letter ends it with no event of its own", () => {
    const next = act(turn(), bet, { type: "callLetter", letter: "Z" });
    expect(said(next)).toEqual(["letterMissed"]);
    expect(betsOn(next)).toBe(0);
  });

  it("a wrong letter with Second Chance in hand keeps it, and declining loses it", () => {
    const next = act(turn(["second-chance"]), bet, {
      type: "callLetter",
      letter: "Z",
    });
    expect(said(next)).toEqual(["letterMissed"]);
    expect(betsOn(next)).toBe(1);
    expect(said(act(next, decline))).toEqual(["lost"]);
  });

  it("a letter or an X-Ray that completes the word ends it with no event of its own", () => {
    const state = act(turn(["x-ray"]), bet);
    // Only the T is left.
    const almost = {
      ...state,
      round: makeRound({
        word: "jabuticaba",
        revealed: [0, 1, 2, 3, 5, 6, 7, 8, 9],
      }),
    };
    const lettered = act(almost, { type: "callLetter", letter: "T" });
    const xRayed = act(almost, play("x-ray"), {
      type: "choosePosition",
      position: 4,
    });
    for (const next of [lettered, xRayed]) {
      expect(next.phase.kind).toBe("roundEnd");
      expect(said(next)).not.toContain("lost");
      expect(said(next)).toContain("letterRevealed");
      expect(betsOn(next)).toBe(0);
    }
  });

  it("a right Cut In ends it with no event of its own, and a missed one keeps it", () => {
    const state = turn([], { bruno: { hand: [toHeldCard("cut-in")] } });
    const cutIn = act(state, bet, play("cut-in", "bruno"));
    const taken = act(cutIn, right);
    expect(said(taken)).toEqual(["roundEnded"]);
    expect(betsOn(taken)).toBe(0);
    const missed = act(cutIn, miss);
    expect(said(missed)).toEqual([]);
    expect(betsOn(missed)).toBe(1);
  });

  it("its owner leaving ends it with no event, and another player leaving keeps it", () => {
    const state = act(turn(), bet);
    const gone = act(state, { type: "playerLeaves", player: "ana" });
    expect(gone.turn?.player).toBe("bruno");
    expect(said(gone)).toEqual([]);
    expect(betsOn(gone)).toBe(0);
    const other = act(state, { type: "playerLeaves", player: "carla" });
    expect(said(other)).toEqual([]);
    expect(betsOn(other)).toBe(1);
  });

  it("reading the views adds no event", () => {
    const state = act(turn(), bet);
    expect(publicView(state).events).toEqual(state.events);
    expect(hostView(state).events).toEqual(state.events);
    expect(state.events).toHaveLength(1);
  });
});
