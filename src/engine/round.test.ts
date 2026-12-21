import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { allCards } from "./cards";
import { closeRound, roundOver } from "./round";
import { activePlayer, publicView } from "./view";
import type { CardDefinition, GameState, RoundEnd } from "./types";

// No card has a `roundEnd` hook yet; a fake one checks that hooks run.
vi.mock("./cards", () => ({ allCards: vi.fn(() => []) }));

// "pão de queijo": letters at 0–2, 4–5 and 7–12; spaces at 3 and 6.
const allLetters = [0, 1, 2, 4, 5, 7, 8, 9, 10, 11, 12];

const withRevealed = (revealed: number[]) =>
  makeState({ round: makeRound({ revealed }) });

const withOut = (...out: string[]) =>
  makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { out: out.includes(id) }),
    ),
  });

describe("roundOver", () => {
  it("a word completed by letters ends the round", () => {
    expect(roundOver(withRevealed([...allLetters, 3, 6]))).toEqual({
      kind: "completed",
    });
  });

  it("spaces never need revealing", () => {
    expect(roundOver(withRevealed(allLetters))).toEqual({ kind: "completed" });
  });

  it("one hidden letter keeps the round going", () => {
    expect(roundOver(withRevealed(allLetters.slice(1)))).toBeNull();
  });

  it("every player out ends the round with nobody", () => {
    expect(roundOver(withOut("ana", "bruno", "carla"))).toEqual({
      kind: "nobody",
    });
  });

  it("one player still in keeps it going", () => {
    expect(roundOver(withOut("ana", "bruno"))).toBeNull();
  });

  it("a finished word wins over everyone out", () => {
    const state = {
      ...withOut("ana", "bruno", "carla"),
      round: makeRound({ revealed: allLetters }),
    };
    expect(roundOver(state)).toEqual({ kind: "completed" });
  });

  it("no round, no end", () => {
    expect(roundOver(makeState({ round: null }))).toBeNull();
  });
});

const guessed: RoundEnd = { kind: "guessed", by: "bruno" };
const ends: RoundEnd[] = [guessed, { kind: "completed" }, { kind: "nobody" }];

const withStreaks = (...streaks: number[]) =>
  makeState({
    players: ["ana", "bruno", "carla"].map((id, i) =>
      makePlayer(id, { streak: streaks[i] ?? 0 }),
    ),
  });

const streaks = (state: GameState) => state.players.map((p) => p.streak);

describe("closeRound", () => {
  beforeEach(() => vi.mocked(allCards).mockClear());

  it.each(ends)("the round ends with its end: $kind", (end) => {
    const next = closeRound(makeState({ nextId: 5 }), end);
    expect(next.phase).toMatchObject({ kind: "roundEnd", end });
    expect(next.events).toEqual([
      { id: 5, kind: "roundEnded", end, revealed: allLetters },
    ]);
    expect(next.nextId).toBe(6);
  });

  it("with nobody left in, no player stays the active one", () => {
    const next = closeRound(makeState(), { kind: "nobody" });
    expect(activePlayer(publicView(next))).toBeUndefined();
  });

  it.each([guessed, { kind: "completed" } as const])(
    "the last player stays the active one: $kind",
    (end) => {
      const next = closeRound(makeState({ turn: { player: "bruno" } }), end);
      expect(next.turn).toBeNull();
      expect(activePlayer(publicView(next))).toBe("bruno");
    },
  );

  it("a guessed round's end lists the positions still hidden", () => {
    const next = closeRound(withRevealed([9, 0, 5, 2, 12]), guessed);
    expect(next.events.at(-1)).toMatchObject({
      kind: "roundEnded",
      revealed: [1, 4, 7, 8, 10, 11],
    });
  });

  it("a completed word ends with nothing left to reveal", () => {
    const next = closeRound(withRevealed(allLetters), { kind: "completed" });
    expect(next.events.at(-1)).toMatchObject({
      kind: "roundEnded",
      revealed: [],
    });
  });

  it("when nobody guesses, the end reveals every hidden letter", () => {
    // "guarda-chuva": the hyphen at 6 is never hidden.
    const state = makeState({
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, { out: true }),
      ),
      round: makeRound({ word: "guarda-chuva", revealed: [1, 8] }),
    });
    const next = closeRound(state, { kind: "nobody" });
    expect(next.events.at(-1)).toMatchObject({
      kind: "roundEnded",
      revealed: [0, 2, 3, 4, 5, 7, 9, 10, 11],
    });
  });

  it("the public view passes the round end's revealed positions through", () => {
    const next = closeRound(withRevealed([0, 1, 2]), guessed);
    expect(publicView(next).events.at(-1)).toMatchObject({
      kind: "roundEnded",
      revealed: [4, 5, 7, 8, 9, 10, 11, 12],
    });
  });

  it("a guessed round's end screen keeps the positions the guess turned over", () => {
    const next = closeRound(withRevealed([9, 0, 5, 2, 12]), guessed);
    const revealed = [1, 4, 7, 8, 10, 11];
    expect(next.phase).toMatchObject({ end: guessed, revealed });
    expect(next.events.at(-1)).toMatchObject({ revealed });
  });

  it("a guess's own list of turned positions is what the end screen keeps", () => {
    const next = closeRound(makeState(), guessed, [4, 5]);
    expect(next.phase).toMatchObject({ revealed: [4, 5] });
    expect(next.events.at(-1)).toMatchObject({ revealed: [4, 5] });
  });

  it("when nobody guesses, the end screen keeps every letter the end turned over", () => {
    const state = makeState({
      players: ["ana", "bruno", "carla"].map((id) =>
        makePlayer(id, { out: true }),
      ),
      round: makeRound({ word: "guarda-chuva", revealed: [1, 8] }),
    });
    const next = closeRound(state, { kind: "nobody" });
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "nobody" },
      revealed: [0, 2, 3, 4, 5, 7, 9, 10, 11],
    });
  });

  it("a completed word's end screen has nothing to keep raised", () => {
    const next = closeRound(withRevealed(allLetters), { kind: "completed" });
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "completed" },
      lastPlayer: "ana",
    });
    expect("revealed" in next.phase).toBe(false);
  });

  it("the public view passes the end screen's revealed positions through unchanged", () => {
    const next = closeRound(withRevealed([0, 1, 2]), guessed);
    expect(next.phase).toMatchObject({
      revealed: [4, 5, 7, 8, 9, 10, 11, 12],
    });
    expect(publicView(next).phase).toEqual(next.phase);
  });

  it.each(ends)("points are kept when the end is $kind", (end) => {
    const state = makeState({
      players: [
        makePlayer("ana", { score: 10, roundPoints: 6 }),
        makePlayer("bruno", { score: 4, roundPoints: 4 }),
        makePlayer("carla"),
      ],
    });
    const next = closeRound(state, end);
    expect(next.players.map((p) => [p.score, p.roundPoints])).toEqual([
      [10, 6],
      [4, 4],
      [0, 0],
    ]);
  });

  it("the round stops its clocks", () => {
    const timer = {
      id: "t1",
      kind: "turn" as const,
      owner: "ana",
      durationMs: 60000,
      endsAt: 60000,
      remainingMs: 60000,
    };
    const next = closeRound(
      makeState({
        turnTimer: timer,
        countdown: { ...timer, id: "t2", kind: "reaction" },
      }),
      guessed,
    );
    expect(next.turnTimer).toBeNull();
    expect(next.countdown).toBeNull();
    expect(next.turn).toBeNull();
  });

  it("the round closes its windows' pauses", () => {
    const state = makeState({
      pauseReasons: ["manual", "reaction", "afterMiss"],
    });
    expect(closeRound(state, guessed).pauseReasons).toEqual(["manual"]);
  });

  it("a correct guess carries the guesser's streak", () => {
    expect(streaks(closeRound(withStreaks(1, 2, 0), guessed))).toEqual([
      0, 2, 0,
    ]);
  });

  it("completing the word by letters carries no streak", () => {
    expect(
      streaks(closeRound(withStreaks(3, 0, 0), { kind: "completed" })),
    ).toEqual([0, 0, 0]);
  });

  it("nobody's streak carries when everyone is out", () => {
    expect(
      streaks(closeRound(withStreaks(1, 0, 2), { kind: "nobody" })),
    ).toEqual([0, 0, 0]);
  });

  it("a carried streak stays frozen until its owner's first turn", () => {
    // bruno guessed the last word with streak 2; ana completes this word on
    // the round's first turn, before bruno ever played.
    const state = makeState({
      players: [
        makePlayer("ana", { streak: 3 }),
        makePlayer("bruno", { streak: 2, streakFrozen: true }),
        makePlayer("carla"),
      ],
    });
    const bruno = closeRound(state, { kind: "completed" }).players[1]!;
    expect([bruno.streak, bruno.streakFrozen]).toEqual([2, true]);
  });

  it("card round-end hooks run once", () => {
    const roundEnd = vi.fn((s: GameState) => ({ ...s, usedWords: ["hook"] }));
    vi.mocked(allCards).mockReturnValueOnce([
      { id: "pressure", roundEnd } as unknown as CardDefinition,
    ]);
    const next = closeRound(makeState(), guessed);
    expect(roundEnd).toHaveBeenCalledOnce();
    expect(next.usedWords).toEqual(["hook"]);
  });

  it("an active Curse stays across the round end when its card keeps it", () => {
    const curse = {
      id: 1,
      card: "curse" as const,
      from: "ana",
      on: "bruno",
      sinceRound: 1,
      spent: false,
    };
    const next = closeRound(makeState({ effects: [curse] }), guessed);
    expect(next.effects).toEqual([curse]);
  });

  it("a waiting card still waits", () => {
    const pending = {
      id: 3,
      player: "ana",
      card: "shield" as const,
      source: "streak" as const,
    };
    const next = closeRound(makeState({ pendingCards: [pending] }), guessed);
    expect(next.pendingCards).toEqual([pending]);
  });

  it("hands are kept", () => {
    const hand = [{ card: "x-ray" as const, faceUp: true, roundsLeft: 2 }];
    const state = makeState({
      players: [makePlayer("ana", { hand }), makePlayer("bruno")],
    });
    expect(closeRound(state, guessed).players[0]!.hand).toEqual(hand);
  });

  it("a round closes once", () => {
    const closed = closeRound(makeState(), guessed);
    expect(closeRound(closed, { kind: "nobody" })).toBe(closed);
  });

  it("no round, nothing to close", () => {
    const state = makeState({ round: null });
    expect(closeRound(state, guessed)).toBe(state);
  });

  it("the word stays in the state", () => {
    const round = makeRound({ revealed: [0, 1] });
    expect(closeRound(makeState({ round }), guessed).round).toEqual(round);
  });
});

describe("round end edge cases", () => {
  const allOf = (word: string) =>
    Array.from(word.normalize("NFC")).flatMap((_, i) => [i]);

  it("a hyphen never needs revealing", () => {
    const word = "guarda-chuva";
    const letters = allOf(word).filter((i) => i !== 6);
    expect(
      roundOver(makeState({ round: makeRound({ word, revealed: letters }) })),
    ).toEqual({ kind: "completed" });
  });

  it("an accented letter left hidden keeps the round going", () => {
    // "maçã": ç at 2 and ã at 3.
    const round = (revealed: number[]) =>
      makeState({ round: makeRound({ word: "maçã", revealed }) });
    expect(roundOver(round([0, 1, 2]))).toBeNull();
    expect(roundOver(round([0, 1, 2, 3]))).toEqual({ kind: "completed" });
  });

  it("a word stored with combining accents ends like the same word composed", () => {
    const word = "pão";
    expect(
      roundOver(makeState({ round: makeRound({ word, revealed: [0, 1, 2] }) })),
    ).toEqual({ kind: "completed" });
  });

  it("a player at the wrong-letter limit still keeps the round going", () => {
    const state = makeState({
      settings: { ...makeState().settings, maxWrongLetters: 3 },
      players: [
        makePlayer("ana", { out: true }),
        makePlayer("bruno", { wrongLetters: 3 }),
        makePlayer("carla", { out: true }),
      ],
    });
    expect(roundOver(state)).toBeNull();
  });

  it("with two players, the last one going out ends the round with nobody", () => {
    const two = (bruno: boolean) =>
      makeState({
        players: [
          makePlayer("ana", { out: true }),
          makePlayer("bruno", { out: bruno }),
        ],
      });
    expect(roundOver(two(false))).toBeNull();
    expect(roundOver(two(true))).toEqual({ kind: "nobody" });
  });

  it("a round ending inside the defense countdown closes the window", () => {
    const state = makeState({
      phase: {
        kind: "reaction",
        attack: { card: "block", from: "ana", target: "bruno", chain: [] },
      },
      pauseReasons: ["reaction", "manual"],
      countdown: {
        id: "c",
        kind: "reaction",
        owner: "bruno",
        durationMs: 5000,
        endsAt: 5000,
        remainingMs: 5000,
      },
    });
    const next = closeRound(state, { kind: "nobody" });
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "nobody" },
      revealed: expect.any(Array),
    });
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).toEqual(["manual"]);
  });

  it("a round ending inside the pause after a miss closes the window", () => {
    const state = makeState({
      phase: { kind: "afterMiss", player: "ana", cards: ["second-chance"] },
      pauseReasons: ["afterMiss"],
      countdown: {
        id: "c",
        kind: "afterMiss",
        owner: "ana",
        durationMs: 5000,
        endsAt: 5000,
        remainingMs: 5000,
      },
    });
    const next = closeRound(state, { kind: "nobody" });
    expect(next.phase.kind).toBe("roundEnd");
    expect(next.countdown).toBeNull();
    expect(next.pauseReasons).toEqual([]);
  });

  it("a Cut In guess carries the cutter's streak, not the turn player's", () => {
    const state = {
      ...withStreaks(2, 1, 0),
      phase: { kind: "cutInGuess" as const, player: "bruno" },
    };
    expect(streaks(closeRound(state, guessed))).toEqual([0, 1, 0]);
  });

  it("the host's pauses and open card details stay open", () => {
    const state = makeState({
      pauseReasons: ["peek", "menu", "cardDetails", "afterMiss"],
      cardDetails: { owner: "carla", index: 1 },
    });
    const next = closeRound(state, { kind: "completed" });
    expect(next.pauseReasons).toEqual(["peek", "menu", "cardDetails"]);
    expect(next.cardDetails).toEqual({ owner: "carla", index: 1 });
  });

  it("a card hook's event comes before the round's own", () => {
    const roundEnd = (s: GameState): GameState => ({
      ...s,
      events: [
        ...s.events,
        {
          id: s.nextId,
          kind: "cardEarned",
          player: "ana",
          card: "double",
          source: "streak",
          fullHand: false,
        },
      ],
      nextId: s.nextId + 1,
    });
    vi.mocked(allCards).mockReturnValueOnce([
      { id: "pressure", roundEnd } as unknown as CardDefinition,
    ]);
    const next = closeRound(makeState({ nextId: 4 }), guessed);
    expect(next.events.map((e) => [e.id, e.kind])).toEqual([
      [4, "cardEarned"],
      [5, "roundEnded"],
    ]);
    expect(next.nextId).toBe(6);
  });

  it("closing the same round twice from the same state gives the same game", () => {
    const state = withStreaks(1, 2, 3);
    expect(closeRound(state, guessed)).toEqual(closeRound(state, guessed));
  });
});
