import { afterEach, describe, expect, it, vi } from "vitest";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import type { OfferAfterMiss } from "../afterMiss";
import { reduce } from "../reduce";
import { startTimer, timeLeft } from "../timer";
import { publicView } from "../view";
import type {
  Action,
  CardDefinition,
  GameState,
  Letter,
  Player,
  RoundState,
} from "../types";

// The registered cards, replaced per test with fakes that only have hooks.
const { cards, afterReveal, offerAfterMiss } = vi.hoisted(() => ({
  cards: [] as CardDefinition[],
  afterReveal: vi.fn((state: GameState) => state),
  offerAfterMiss: vi.fn<OfferAfterMiss>(() => null),
}));
vi.mock("../cards", () => ({
  allCards: () => cards,
  getCard: () => undefined,
}));
vi.mock("../getting", () => ({ afterReveal }));
vi.mock("../afterMiss", () => ({ offerAfterMiss }));

afterEach(() => {
  cards.length = 0;
  afterReveal.mockReset();
  afterReveal.mockImplementation((state: GameState) => state);
  offerAfterMiss.mockReset();
  offerAfterMiss.mockImplementation(() => null);
});

function fake(hooks: Partial<CardDefinition>): CardDefinition {
  return {
    id: "curse",
    type: "attack",
    timing: "turn",
    needs: "nothing",
    canPlay: () => false,
    play: (state) => state,
    ...hooks,
  };
}

const call = (letter: Letter): Action => ({
  type: "callLetter",
  letter,
  now: 1000,
  seed: 1,
});

/** Ana's turn on "pão de queijo" (P0 Ã1 O2, D4 E5, Q7 U8 E9 I10 J11 O12). */
function turn(
  ana: Partial<Player> = {},
  round: Partial<RoundState> = {},
  overrides: Partial<GameState> = {},
): GameState {
  return makeState({
    players: [makePlayer("ana", ana), makePlayer("bruno"), makePlayer("carla")],
    round: makeRound(round),
    ...overrides,
  });
}

const ana = (state: GameState) => state.players.find((p) => p.id === "ana");

/** Every letter of "pão de queijo" but J. */
const allButJ = [0, 1, 2, 4, 5, 7, 8, 9, 10, 12];

describe("callLetter: a correct letter", () => {
  it("a correct letter scores 1 point per position", () => {
    const next = reduce(turn({ score: 3, roundPoints: 1 }), call("E"));
    expect(next.round?.revealed).toEqual([5, 9]);
    expect(next.round?.called).toEqual(["E"]);
    expect(ana(next)).toMatchObject({ score: 5, roundPoints: 3 });
  });

  it("accents don't matter", () => {
    const next = reduce(turn(), call("A"));
    expect(next.round?.revealed).toEqual([1]);
    expect(ana(next)?.score).toBe(1);
  });

  it("C also reveals Ç", () => {
    const next = reduce(turn({}, { word: "maçã" }), call("C"));
    expect(next.round?.revealed).toEqual([2]);
  });

  it("a correct letter keeps the turn", () => {
    const timed = startTimer(
      turn(),
      "turnTimer",
      { kind: "turn", owner: "ana", durationMs: 60000 },
      0,
    );
    const next = reduce(timed, call("E"));
    expect(next.phase.kind).toBe("turn");
    expect(next.turn).toMatchObject({ player: "ana", lettersCalled: 1 });
    // The same timer: a letter never starts a new one.
    expect(next.turnTimer?.id).toBe(timed.turnTimer?.id);
  });

  it("each correct letter adds 1 to the streak", () => {
    const next = reduce(turn({ streak: 1 }), call("E"));
    expect(ana(next)?.streak).toBe(2);
  });

  it("getting gets the reveal after the streak is counted", () => {
    const marked = turn({}, {}, { usedWords: ["marked"] });
    afterReveal.mockImplementation(() => marked);
    const next = reduce(turn({ streak: 1 }), call("E"));
    expect(afterReveal).toHaveBeenCalledTimes(1);
    const [given, reveal, meta] = afterReveal.mock.calls[0] as unknown as [
      GameState,
      unknown,
      unknown,
    ];
    expect(ana(given)?.streak).toBe(2);
    expect(reveal).toEqual({
      player: "ana",
      positions: [5, 9],
      source: "letter",
    });
    expect(meta).toEqual({ now: 1000, seed: 1 });
    expect(next.usedWords).toEqual(["marked"]);
  });

  it("a correct letter shows on the board", () => {
    const next = reduce(turn(), call("E"));
    expect(next.events).toEqual([
      {
        id: 1,
        kind: "letterRevealed",
        player: "ana",
        letter: "E",
        positions: [5, 9],
        prize: false,
        points: 2,
      },
    ]);
    expect(next.nextId).toBe(2);
  });

  it("the prize star is flagged", () => {
    const won = reduce(turn({}, { prizePosition: 4 }), call("D"));
    expect(won.events[0]).toMatchObject({ prize: true });
    const lost = reduce(
      turn({}, { prizePosition: 4, prizeLost: true }),
      call("D"),
    );
    expect(lost.events[0]).toMatchObject({ prize: false });
  });

  it("card hooks change a letter's points", () => {
    const seen: [string, number][] = [];
    cards.push(
      fake({
        scoreLetter: (state, player, points) => ({
          state,
          points: player === "ana" ? 0 : points,
        }),
      }),
      fake({
        id: "double",
        scoreLetter: (state, player, points) => {
          seen.push([player, points]);
          return { state, points };
        },
      }),
    );
    const next = reduce(turn({ score: 4 }), call("E"));
    expect(ana(next)?.score).toBe(4);
    expect(next.round?.revealed).toEqual([5, 9]);
    expect(ana(next)?.streak).toBe(1);
    expect(seen).toEqual([["ana", 0]]);
  });

  it("a letter scores 1 for each position it reveals, and its event says so", () => {
    const next = reduce(turn({ score: 3 }), call("E"));
    expect(next.events[0]).toMatchObject({ positions: [5, 9], points: 2 });
    expect(ana(next)?.score).toBe(5);
  });

  it("the event's points are the points the score gained", () => {
    const plain = reduce(turn({ score: 3 }), call("D"));
    expect(plain.events[0]).toMatchObject({ points: 1 });
    expect(ana(plain)?.score).toBe(4);

    cards.push(
      fake({
        scoreLetter: (state, _p, points) => ({ state, points: points * 2 }),
      }),
    );
    const doubled = reduce(turn({ score: 3 }), call("E"));
    expect(doubled.events[0]).toMatchObject({ points: 4 });
    expect(ana(doubled)?.score).toBe(7);

    cards.length = 0;
    cards.push(fake({ scoreLetter: (state) => ({ state, points: 0 }) }));
    const cursed = reduce(turn({ score: 3 }), call("E"));
    expect(cursed.events[0]).toMatchObject({ points: 0 });
    expect(ana(cursed)?.score).toBe(3);
  });

  it("the public view passes a letter's points through", () => {
    const next = reduce(turn(), call("E"));
    expect(publicView(next).events[0]).toMatchObject({
      kind: "letterRevealed",
      points: 2,
    });
  });

  it("card hooks hear the position count", () => {
    const seen: [string, number][] = [];
    cards.push(
      fake({
        scoreLetter: (state, player, points) => {
          seen.push([player, points]);
          return { state, points };
        },
      }),
    );
    reduce(turn(), call("E"));
    expect(seen).toEqual([["ana", 2]]);
  });

  it("a called letter can't be called again", () => {
    const state = turn({}, { called: ["E"] });
    expect(reduce(state, call("E"))).toBe(state);
  });

  it("a letter X-Ray revealed can't be called", () => {
    const state = turn({}, { called: ["O"], revealed: [2, 12] });
    expect(reduce(state, call("O"))).toBe(state);
  });

  it("a removed letter can't be called", () => {
    const state = turn({}, { removed: ["Z"] });
    expect(reduce(state, call("Z"))).toBe(state);
  });

  it("a banned letter can't be called by another player", () => {
    const state = turn({}, { banned: [{ letter: "E", by: "bruno" }] });
    expect(reduce(state, call("E"))).toBe(state);
  });

  it("the player who banned a letter can call it", () => {
    const state = turn({}, { banned: [{ letter: "E", by: "ana" }] });
    expect(reduce(state, call("E")).round?.revealed).toEqual([5, 9]);
  });

  it("the completing letter ends the round with its points kept", () => {
    const next = reduce(turn({ score: 10 }, { revealed: allButJ }), call("J"));
    expect(ana(next)?.score).toBe(11);
    expect(next.phase).toEqual({
      kind: "roundEnd",
      end: { kind: "completed", by: "ana" },
    });
    expect(next.events.map((e) => e.kind)).toEqual([
      "letterRevealed",
      "roundEnded",
    ]);
    expect(next.events[1]).toMatchObject({
      end: { kind: "completed", by: "ana" },
    });
  });

  it("the completing letter still reaches getting", () => {
    afterReveal.mockImplementation((state: GameState) => ({
      ...state,
      usedWords: ["marked"],
    }));
    const next = reduce(turn({}, { revealed: allButJ }), call("J"));
    expect(afterReveal).toHaveBeenCalledTimes(1);
    expect(next.phase.kind).toBe("roundEnd");
    expect(next.usedWords).toEqual(["marked"]);
  });

  it("no letter outside a turn", () => {
    const phases: GameState["phase"][] = [
      { kind: "roundEnd", end: { kind: "nobody" } },
      { kind: "afterMiss", player: "ana", cards: ["second-chance"] },
      {
        kind: "choosingTarget",
        play: { player: "ana", card: "curse" },
      },
    ];
    for (const phase of phases) {
      const state = turn({}, {}, { phase });
      expect(reduce(state, call("E"))).toBe(state);
    }
  });

  it("the game waits for a full-hand choice", () => {
    const state = turn(
      {},
      {},
      {
        pendingCards: [
          { id: 1, player: "ana", card: "curse", source: "streak" },
        ],
      },
    );
    expect(reduce(state, call("E"))).toBe(state);
  });

  it("no letter while card details are open", () => {
    const state = turn(
      {},
      {},
      { cardDetails: { kind: "hand", owner: "ana", index: 0 } },
    );
    expect(reduce(state, call("E"))).toBe(state);
    expect(reduce(state, call("Z"))).toBe(state);
  });
});

describe("callLetter: a correct letter gives 10 seconds back", () => {
  const timed = (seconds: number, state = turn()) =>
    startTimer(
      state,
      "turnTimer",
      { kind: "turn", owner: "ana", durationMs: seconds * 1000 },
      0,
    );
  const at = (state: GameState, letter: Letter, now: number) =>
    reduce(state, { type: "callLetter", letter, now, seed: 1 });

  it("a correct letter gives 10 seconds back, once per letter called", () => {
    // O shows twice in "pão de queijo"
    const next = at(timed(60), "O", 30000);
    expect(timeLeft(next.turnTimer!, 30000)).toBe(40000);
  });

  it("the time never goes past the turn's starting time", () => {
    const next = at(timed(60), "O", 4000);
    expect(timeLeft(next.turnTimer!, 4000)).toBe(60000);
  });

  it("a turn under Pressure stays at 5 seconds", () => {
    const next = at(timed(5), "O", 2000);
    expect(timeLeft(next.turnTimer!, 2000)).toBe(5000);
  });

  it("a wrong letter gives no time back", () => {
    offerAfterMiss.mockImplementation((state) => state);
    const state = timed(60);
    expect(at(state, "Z", 30000).turnTimer).toEqual(state.turnTimer);
  });

  it("getting sees the time already given back", () => {
    at(timed(60), "O", 30000);
    const seen = afterReveal.mock.calls[0]![0];
    expect(timeLeft(seen.turnTimer!, 30000)).toBe(40000);
  });
});

describe("callLetter: a wrong letter", () => {
  it("a wrong letter passes the turn", () => {
    const next = reduce(turn({ streak: 3 }), call("Z"));
    expect(next.turn?.player).toBe("bruno");
    expect(ana(next)).toMatchObject({ streak: 0, wrongLetters: 1 });
    expect(next.round?.called).toEqual(["Z"]);
    expect(next.events.filter((e) => e.kind === "letterMissed")).toEqual([
      { id: 1, kind: "letterMissed", player: "ana", letter: "Z" },
    ]);
  });

  it("a wrong letter scores nothing", () => {
    const next = reduce(turn({ score: 4, roundPoints: 2 }), call("Z"));
    expect(ana(next)).toMatchObject({ score: 4, roundPoints: 2 });
  });

  it("card hooks hear a wrong letter", () => {
    const seen: [string, number][] = [];
    cards.push(
      fake({
        scoreLetter: (state, player, points) => {
          seen.push([player, points]);
          return { state, points: 5 };
        },
      }),
    );
    const next = reduce(turn({ score: 4 }), call("Z"));
    expect(seen).toEqual([["ana", 0]]);
    expect(ana(next)?.score).toBe(4);
  });

  it("a card hook's state change on a wrong letter is kept", () => {
    cards.push(
      fake({
        scoreLetter: (state, _player, points) => ({
          state: { ...state, usedWords: ["marked"] },
          points,
        }),
      }),
    );
    expect(reduce(turn(), call("Z")).usedWords).toEqual(["marked"]);
  });

  it("the pause after a miss comes before the pass", () => {
    const marked = turn({}, {}, { usedWords: ["marked"] });
    offerAfterMiss.mockImplementation(() => marked);
    const next = reduce(turn(), call("Z"));
    expect(next.usedWords).toEqual(["marked"]);
    expect(offerAfterMiss).toHaveBeenCalledTimes(1);
    const [given, player, meta] = offerAfterMiss.mock.calls[0] as unknown as [
      GameState,
      string,
      unknown,
    ];
    expect(ana(given)?.wrongLetters).toBe(1);
    expect(player).toBe("ana");
    expect(meta).toEqual({ now: 1000, seed: 1 });
  });

  it("a wrong letter counts as calling a letter", () => {
    reduce(turn(), call("Z"));
    const [given] = offerAfterMiss.mock.calls[0] as unknown as [GameState];
    expect(given.turn?.lettersCalled).toBe(1);
  });

  it("reaching the wrong-letter limit keeps the player in", () => {
    const state = turn(
      { wrongLetters: 1 },
      {},
      { settings: { ...sampleSettings, maxWrongLetters: 2 } },
    );
    const next = reduce(state, call("Z"));
    expect(ana(next)).toMatchObject({ wrongLetters: 2, out: false });
    expect(next.turn?.player).toBe("bruno");
  });

  it("a player at the limit can't call letters", () => {
    const state = turn(
      { wrongLetters: 2 },
      {},
      { settings: { ...sampleSettings, maxWrongLetters: 2 } },
    );
    expect(reduce(state, call("Z"))).toBe(state);
    expect(reduce(state, call("E"))).toBe(state);
  });

  it("no limit by default", () => {
    const next = reduce(turn({ wrongLetters: 10 }), call("Z"));
    expect(ana(next)?.wrongLetters).toBe(11);
  });
});
