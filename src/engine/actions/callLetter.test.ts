import { afterEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  Action,
  CardDefinition,
  GameState,
  Letter,
  Player,
  RoundState,
} from "../types";

// The registered cards, replaced per test with fakes that only have hooks.
const { cards, afterReveal } = vi.hoisted(() => ({
  cards: [] as CardDefinition[],
  afterReveal: vi.fn((state: GameState) => state),
}));
vi.mock("../cards", () => ({
  allCards: () => cards,
  getCard: () => undefined,
}));
vi.mock("../getting", () => ({ afterReveal }));

afterEach(() => {
  cards.length = 0;
  afterReveal.mockReset();
  afterReveal.mockImplementation((state: GameState) => state);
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
    expect(next.turnTimer).toBe(timed.turnTimer);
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
