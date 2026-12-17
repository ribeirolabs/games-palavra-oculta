import { afterEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { reduce } from "../reduce";
import { setPauseReason, startTimer } from "../timer";
import type {
  Action,
  CardDefinition,
  GameState,
  Phase,
  Player,
  PlayerId,
} from "../types";

// Fake cards with only the turn hooks, replaced per test.
const { cards } = vi.hoisted(() => ({ cards: [] as CardDefinition[] }));
vi.mock("../cards", () => ({
  allCards: () => cards,
  getCard: () => undefined,
}));

afterEach(() => {
  cards.length = 0;
});

function fake(hooks: Partial<CardDefinition>): CardDefinition {
  return {
    id: "block",
    type: "attack",
    timing: "turn",
    needs: "nothing",
    canPlay: () => false,
    play: (state) => state,
    ...hooks,
  };
}

/** Block-like: the given players lose the next turn they would get. */
function blocking(...players: PlayerId[]) {
  cards.push(
    fake({
      turnStart: (state, player) => ({
        state,
        skip: players.includes(player),
      }),
    }),
  );
}

/** Pressure-like: the given player has 5 seconds. */
function pressuring(target: PlayerId) {
  cards.push(
    fake({ turnSeconds: (_, player) => (player === target ? 5 : null) }),
  );
}

const pass = (now: number): Action => ({ type: "passTurn", now, seed: 1 });

const limit2 = { ...makeState().settings, maxWrongLetters: 2 };

/** `first`'s turn, their turn timer started at 0 for 60 s. */
function turn(
  players: Partial<Record<PlayerId, Partial<Player>>> = {},
  overrides: Partial<GameState> = {},
  first: PlayerId = "ana",
): GameState {
  const state = makeState({
    players: ["ana", "bruno", "carla"].map((id) => makePlayer(id, players[id])),
    turn: { player: first, lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    ...overrides,
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: first, durationMs: 60000 },
    0,
  );
}

const player = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id);

describe("passTurn edge cases", () => {
  it("a double press at zero passes only once", () => {
    const once = reduce(turn(), pass(60000));
    expect(once.turn?.player).toBe("bruno");
    expect(reduce(once, pass(60000))).toBe(once);
  });

  it("a late press gives the next player a full timer from the press", () => {
    const next = reduce(turn(), pass(95000));
    expect(next.turnTimer).toMatchObject({ owner: "bruno", endsAt: 155000 });
  });

  it("one millisecond before zero the press is refused", () => {
    const state = turn();
    expect(reduce(state, pass(59999))).toBe(state);
  });

  it("the host's pause with time left doesn't allow a pass", () => {
    const state = setPauseReason(turn(), "manual", true, 30000);
    expect(reduce(state, pass(90000))).toBe(state);
  });

  it("the wrong-letter limit has no effect when the lobby set none", () => {
    const state = turn({ ana: { wrongLetters: 9 } });
    expect(reduce(state, pass(10000))).toBe(state);
  });

  it("a limited player can pass while card details are open, and the next timer waits", () => {
    const state = setPauseReason(
      {
        ...turn({ ana: { wrongLetters: 2 } }, { settings: limit2 }),
        cardDetails: { owner: "carla", index: 0 },
      },
      "cardDetails",
      true,
      10000,
    );
    const next = reduce(state, pass(20000));
    expect(next.turn?.player).toBe("bruno");
    expect(next.cardDetails).toEqual({ owner: "carla", index: 0 });
    expect(next.turnTimer).toMatchObject({
      owner: "bruno",
      endsAt: null,
      remainingMs: 60000,
    });
  });

  it("closing card details after the pass starts the next player's full time", () => {
    const state = setPauseReason(
      { ...turn(), cardDetails: { owner: "carla", index: 0 } },
      "cardDetails",
      true,
      60000,
    );
    const passed = reduce(state, pass(70000));
    const closed = reduce(passed, {
      type: "closeCardDetails",
      now: 80000,
      seed: 1,
    });
    expect(closed.turnTimer).toMatchObject({ owner: "bruno", endsAt: 140000 });
  });

  it.each<Phase>([
    {
      kind: "reaction",
      attack: { from: "ana", to: "bruno", card: "block", chain: [] } as never,
    },
    { kind: "choosingRedirectTarget", attack: {} as never },
    { kind: "cutInGuess", player: "bruno" },
    { kind: "choosingLetter", play: { player: "ana", card: "block" } },
    { kind: "podium", winners: ["ana"] },
  ])("no pass at zero outside the turn phase: $kind", (phase) => {
    const state = turn(
      { ana: { wrongLetters: 2 } },
      { phase, settings: limit2 },
    );
    expect(reduce(state, pass(60000))).toBe(state);
  });

  it("a card waiting for another player's full-hand choice still holds the pass", () => {
    const state = turn(
      {},
      {
        pendingCards: [
          { id: 1, player: "carla", card: "shield", source: "prize" },
        ],
      },
    );
    expect(reduce(state, pass(60000))).toBe(state);
  });

  it("passing the last player in order gives the turn to the first", () => {
    const next = reduce(turn({}, {}, "carla"), pass(60000));
    expect(next.turn?.player).toBe("ana");
    expect(next.turnTimer?.owner).toBe("ana");
  });

  it("a pass skips a blocked next player", () => {
    blocking("bruno");
    const next = reduce(
      turn({ ana: { streak: 2 }, bruno: { streak: 1 } }),
      pass(60000),
    );
    expect(next.turn?.player).toBe("carla");
    expect(player(next, "ana")?.streak).toBe(0);
    expect(player(next, "bruno")?.streak).toBe(1);
  });

  it("a pass to a pressured player gives them 5 seconds", () => {
    pressuring("bruno");
    const next = reduce(turn(), pass(60000));
    expect(next.turnTimer).toMatchObject({
      owner: "bruno",
      durationMs: 5000,
      endsAt: 65000,
    });
  });

  it("a pass over an out player runs no turn hook for them", () => {
    const seen: PlayerId[] = [];
    cards.push(
      fake({
        turnStart: (state, p) => {
          seen.push(p);
          return { state, skip: false };
        },
      }),
    );
    const next = reduce(turn({ bruno: { out: true } }), pass(60000));
    expect(next.turn?.player).toBe("carla");
    expect(seen).toEqual(["carla"]);
  });

  it("the only player still in, at the limit, gets a fresh turn back", () => {
    const state = turn(
      {
        ana: { wrongLetters: 2, streak: 3 },
        bruno: { out: true },
        carla: { out: true },
      },
      { settings: limit2 },
    );
    const next = reduce(state, pass(10000));
    expect(next.turn).toEqual({
      player: "ana",
      lettersCalled: 0,
      guesses: 0,
      cardsPlayed: 0,
    });
    expect(next.turnTimer).toMatchObject({ owner: "ana", endsAt: 70000 });
    expect(player(next, "ana")?.streak).toBe(0);
  });

  it("a pass after letters this turn still drops the streak they built", () => {
    const state = turn({ ana: { streak: 4 } });
    const mid = { ...state, turn: { ...state.turn!, lettersCalled: 4 } };
    const next = reduce(mid, pass(60000));
    expect(player(next, "ana")?.streak).toBe(0);
    expect(next.turn?.lettersCalled).toBe(0);
  });

  it("a cursed or blocked passer keeps the effects on them", () => {
    const effects = [
      {
        id: 7,
        card: "curse",
        from: "bruno",
        on: "ana",
        sinceRound: 1,
        spent: false,
      },
      {
        id: 8,
        card: "block",
        from: "carla",
        on: "bruno",
        sinceRound: 1,
        spent: false,
      },
    ] as GameState["effects"];
    const next = reduce(turn({}, { effects }), pass(60000));
    expect(next.effects).toEqual(effects);
  });

  it("a carried streak of another player stays frozen through a pass", () => {
    const next = reduce(
      turn({ carla: { streak: 3, streakFrozen: true } }),
      pass(60000),
    );
    expect(player(next, "carla")).toMatchObject({
      streak: 3,
      streakFrozen: true,
    });
  });

  it("passing changes no score, hand, wrong count or called letter", () => {
    const state = turn({
      ana: {
        score: 7,
        roundPoints: 4,
        wrongGuesses: 1,
        wrongLetters: 1,
        hand: [{ card: "shield", roundsLeft: null }] as never,
      },
      bruno: { score: 3 },
    });
    const withRound = {
      ...state,
      round: { ...state.round!, called: ["a", "z"] as never, banned: [] },
    };
    const next = reduce(withRound, pass(60000));
    const strip = (p?: Player) => p && { ...p, streak: 0, streakFrozen: false };
    expect(next.players.map(strip)).toEqual(withRound.players.map(strip));
    expect(next.round).toEqual(withRound.round);
  });

  it("the same pass from the same state gives the same game", () => {
    const state = turn({ ana: { streak: 2 } });
    expect(reduce(state, pass(60000))).toEqual(reduce(state, pass(60000)));
  });
});
