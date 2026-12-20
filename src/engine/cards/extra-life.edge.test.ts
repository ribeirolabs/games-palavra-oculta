import { describe, expect, it } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import type { ActionInput, GameState, Player, PlayerId } from "../types";
import { hostView, maxWrongGuessesOf, publicView } from "../view";

// Real registry and real reduce: every card that exists is loaded.
const act = (state: GameState, input: ActionInput, now = 1000) =>
  reduce(state, { ...input, now, seed: 1 });
const play = (state: GameState, player: PlayerId = "ana") =>
  act(state, { type: "playCard", player, card: "extra-life" });
const miss = (state: GameState) =>
  act(state, { type: "judgeGuess", correct: false });
// passTurn is only accepted at timer zero.
const pass = (state: GameState) =>
  act(state, { type: "passTurn" }, state.turnTimer?.endsAt ?? 1000);

const get = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!;
const shown = (state: GameState, id: PlayerId) =>
  publicView(state).players.find((p) => p.id === id)!;

/** Ana to play on "jabuticaba" holding Extra Life; limit 2. */
function turn(
  ana: Partial<Player> = {},
  overrides: Partial<GameState> = {},
): GameState {
  return makeState({
    players: [
      makePlayer("ana", { hand: [toHeldCard("extra-life")], ...ana }),
      makePlayer("bruno"),
      makePlayer("carla"),
    ],
    round: makeRound({ word: "jabuticaba" }),
    ...overrides,
  });
}

/** Bruno and carla pass at timer zero, so the turn is ana's again. */
const aroundTheTable = (state: GameState) => {
  const back = pass(pass(state));
  expect(back.turn?.player).toBe("ana");
  return back;
};

describe("extra-life edge cases", () => {
  it("played with no wrong guesses, it takes three misses to go out", () => {
    let s = miss(play(turn()));
    expect(get(s, "ana")).toMatchObject({ wrongGuesses: 1, out: false });
    s = miss(aroundTheTable(s));
    expect(get(s, "ana")).toMatchObject({ wrongGuesses: 2, out: false });
    s = miss(aroundTheTable(s));
    expect(get(s, "ana")).toMatchObject({ wrongGuesses: 3, out: true });
  });

  it("at the limit minus one, the panels show 2 of 3 after the extra miss", () => {
    const s = miss(play(turn({ wrongGuesses: 1 })));
    expect(shown(s, "ana")).toMatchObject({
      wrongGuesses: 2,
      maxWrongGuesses: 3,
      out: false,
    });
    expect(shown(s, "bruno").maxWrongGuesses).toBe(2);
  });

  it("a second Extra Life earned later in the round adds another guess", () => {
    let s = play(turn());
    s = aroundTheTable(pass(s));
    // Earned again during the round, e.g. from the prize position.
    s = {
      ...s,
      players: s.players.map((p) =>
        p.id === "ana" ? { ...p, hand: [toHeldCard("extra-life")] } : p,
      ),
    };
    s = play(s);
    expect(get(s, "ana").hand).toEqual([]);
    expect(shown(s, "ana").maxWrongGuesses).toBe(4);
    s = miss(aroundTheTable(miss(aroundTheTable(miss(s)))));
    expect(get(s, "ana")).toMatchObject({ wrongGuesses: 3, out: false });
  });

  it("a player who goes out on a miss can't play it to come back", () => {
    const s = miss(turn({ wrongGuesses: 1 }));
    expect(get(s, "ana").out).toBe(true);
    expect(s.turn?.player).toBe("bruno");
    expect(play(s)).toBe(s);
    expect(hostView(s).playable).not.toContain("extra-life");
    // Out players get no turn: after bruno and carla, bruno again.
    expect(pass(pass(s)).turn?.player).toBe("bruno");
  });

  it("an out player who still holds it can't play it on anyone's turn", () => {
    const s = turn(
      { out: true, wrongGuesses: 2 },
      {
        turn: { player: "bruno", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
      },
    );
    expect(play(s)).toBe(s);
    expect(maxWrongGuessesOf(s, "ana")).toBe(2);
  });

  it("the round end and the next round use the setting again", () => {
    // Only the last A, at index 9, is hidden: calling it completes the word.
    const s = play(
      turn(
        {},
        {
          round: makeRound({
            word: "jabuticaba",
            revealed: [0, 1, 2, 3, 4, 5, 6, 7, 8],
          }),
        },
      ),
    );
    expect(shown(s, "ana").maxWrongGuesses).toBe(3);
    const ended = act(s, { type: "callLetter", letter: "A" });
    expect(ended.phase.kind).toBe("roundEnd");
    expect(ended.effects.some((e) => e.card === "extra-life")).toBe(false);
    expect(shown(ended, "ana").maxWrongGuesses).toBe(2);

    const next = act(act(ended, { type: "nextRound" }), {
      type: "closeLastPlaceCards",
    });
    expect(next.phase.kind).toBe("turn");
    expect(next.roundNumber).toBe(2);
    expect(maxWrongGuessesOf(next, "ana")).toBe(2);
  });

  it("as the last player in, a miss within the raised limit keeps the round going", () => {
    const s = turn(
      { wrongGuesses: 1 },
      {
        players: [
          makePlayer("ana", {
            hand: [toHeldCard("extra-life")],
            wrongGuesses: 1,
          }),
          makePlayer("bruno", { out: true, wrongGuesses: 2 }),
          makePlayer("carla", { out: true, wrongGuesses: 2 }),
        ],
      },
    );
    const missed = miss(play(s));
    expect(missed.phase.kind).toBe("turn");
    expect(missed.turn?.player).toBe("ana");
    expect(get(missed, "ana").out).toBe(false);

    const ended = miss(missed);
    expect(get(ended, "ana").out).toBe(true);
    expect(ended.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "nobody" },
      revealed: expect.any(Array),
    });
    expect(maxWrongGuessesOf(ended, "ana")).toBe(2);
  });

  it("at the wrong-letter limit, Extra Life still gives one more word guess", () => {
    const s = turn(
      { wrongGuesses: 1, wrongLetters: 1 },
      { settings: { ...sampleSettings, maxWrongLetters: 1 } },
    );
    const played = play(s);
    const missed = miss(played);
    expect(get(missed, "ana")).toMatchObject({ wrongGuesses: 2, out: false });
  });

  it("can't be played after a correct letter, and can again on the next turn", () => {
    const s = act(turn(), { type: "callLetter", letter: "A" });
    expect(s.turn).toMatchObject({ player: "ana", lettersCalled: 1 });
    expect(hostView(s).playable).not.toContain("extra-life");
    expect(play(s)).toBe(s);
    const back = aroundTheTable(pass(s));
    expect(hostView(back).playable).toContain("extra-life");
    expect(maxWrongGuessesOf(play(back), "ana")).toBe(3);
  });

  it("an X-Ray doesn't count as a letter", () => {
    const start = turn({
      hand: [toHeldCard("x-ray"), toHeldCard("extra-life")],
    });
    const picking = act(start, {
      type: "playCard",
      player: "ana",
      card: "x-ray",
    });
    const s = act(picking, { type: "choosePosition", position: 0 });
    expect(s.round?.revealed).toEqual([0]);
    expect(s.turn).toMatchObject({ player: "ana", lettersCalled: 0 });
    expect(maxWrongGuessesOf(play(s), "ana")).toBe(3);
  });

  it("only raises its own player's limit, also on the others' turns", () => {
    const s = pass(play(turn()));
    expect(s.turn?.player).toBe("bruno");
    expect(maxWrongGuessesOf(s, "ana")).toBe(3);
    expect(maxWrongGuessesOf(s, "bruno")).toBe(2);
    const brunoMissed = miss(s);
    expect(get(brunoMissed, "bruno")).toMatchObject({
      wrongGuesses: 1,
      out: false,
    });
  });

  it("a player who leaves takes the raised limit along", () => {
    const s = act(play(turn()), { type: "playerLeaves", player: "ana" });
    expect(s.effects.some((e) => e.card === "extra-life")).toBe(false);
  });

  it("is refused under the host's pause, open card details and a pending choice", () => {
    const paused = turn({}, { pauseReasons: ["manual"] });
    expect(play(paused)).toBe(paused);
    const details = turn(
      {},
      { cardDetails: { kind: "hand", owner: "ana", index: 0 } },
    );
    expect(play(details)).toBe(details);
    expect(hostView(details).playable).toEqual([]);
    const pending = turn(
      {},
      {
        pendingCards: [
          { id: 9, player: "bruno", card: "shield", source: "streak" },
        ],
      },
    );
    expect(play(pending)).toBe(pending);
    expect(hostView(pending).playable).toEqual([]);
  });

  it("works again once the host resumes", () => {
    const paused = turn({}, { pauseReasons: ["manual"] });
    const resumed = act(paused, {
      type: "setPause",
      reason: "manual",
      paused: false,
    });
    expect(maxWrongGuessesOf(play(resumed), "ana")).toBe(3);
  });

  it("the same actions give the same game", () => {
    const run = () => {
      let s = miss(play(turn({ wrongGuesses: 1 })));
      s = miss(aroundTheTable(s));
      return s;
    };
    const a = run();
    expect(run()).toEqual(a);
    expect(get(a, "ana")).toMatchObject({ wrongGuesses: 3, out: true });
  });
});
