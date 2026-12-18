import { afterEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../fixtures";
import type { CardDefinition, GameState, PlayerId } from "./types";
import { passTheTurn, peekNextPlayer, startTurnFrom } from "./turn";

// The registered cards, replaced per test with fakes that only have hooks.
const { cards } = vi.hoisted(() => ({ cards: [] as CardDefinition[] }));
vi.mock("./cards", () => ({ allCards: () => cards }));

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

/** Leaves a mark in the state, so a test can see a hook's change was kept. */
function mark(state: GameState, player: PlayerId): GameState {
  return {
    ...state,
    events: [...state.events, { id: 0, kind: "shopSkipped", player }],
  };
}

function marked(state: GameState): PlayerId[] {
  return state.events.map((e) =>
    e.kind === "shopSkipped" ? (e.player ?? "") : "",
  );
}

/** A hook that records the players it saw and never skips. */
function recorder(): PlayerId[] {
  const seen: PlayerId[] = [];
  cards.push(
    fake({
      turnStart: (state, player) => {
        seen.push(player);
        return { state, skip: false };
      },
    }),
  );
  return seen;
}

/** A hook that skips the given players. */
function skipping(...players: PlayerId[]) {
  cards.push(
    fake({
      turnStart: (state, player) =>
        players.includes(player)
          ? { state: mark(state, player), skip: true }
          : { state, skip: false },
    }),
  );
}

/** A hook that skips each player once, marking them (Block-like). */
function skipOnce() {
  cards.push(
    fake({
      turnStart: (state, player) =>
        marked(state).includes(player)
          ? { state, skip: false }
          : { state: mark(state, player), skip: true },
    }),
  );
}

function withOut(...out: PlayerId[]): GameState {
  return makeState({
    players: ["ana", "bruno", "carla"].map((id) =>
      makePlayer(id, { out: out.includes(id) }),
    ),
  });
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object") {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

describe("next player", () => {
  it("the turn goes to the next player in order", () => {
    expect(peekNextPlayer(makeState())).toBe("bruno");
  });

  it("after the last player comes the first", () => {
    const state = makeState({
      turn: { player: "carla", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    });
    expect(peekNextPlayer(state)).toBe("ana");
  });

  it("players who are out are passed over", () => {
    expect(peekNextPlayer(withOut("bruno"))).toBe("carla");
  });

  it("a player at the wrong-letter limit still gets a turn", () => {
    const state = makeState({
      settings: { ...makeState().settings, maxWrongLetters: 3 },
      players: [
        makePlayer("ana"),
        makePlayer("bruno", { wrongLetters: 3 }),
        makePlayer("carla"),
      ],
    });
    expect(peekNextPlayer(state)).toBe("bruno");
  });

  it("the only player still in keeps the turn", () => {
    expect(peekNextPlayer(withOut("bruno", "carla"))).toBe("ana");
  });

  it("nobody can play when everyone is out", () => {
    expect(peekNextPlayer(withOut("ana", "bruno", "carla"))).toBeNull();
  });

  it("a card hook that skips a turn moves on", () => {
    skipping("bruno");
    expect(peekNextPlayer(makeState())).toBe("carla");
  });

  it("hooks run until someone plays", () => {
    const seen = recorder();
    peekNextPlayer(makeState());
    expect(seen).toEqual(["bruno"]);
  });

  it("an out player's hooks don't run", () => {
    const seen = recorder();
    peekNextPlayer(withOut("bruno"));
    expect(seen).toEqual(["carla"]);
  });

  it("everyone skipped in one lap plays in the second", () => {
    skipOnce();
    const state = makeState({
      players: [makePlayer("ana"), makePlayer("bruno")],
    });
    // bruno, ana skipped in the first lap; bruno plays in the second.
    expect(peekNextPlayer(state)).toBe("bruno");
  });

  it("peeking doesn't change the game", () => {
    skipping("bruno");
    const state = deepFreeze(makeState());
    expect(peekNextPlayer(state)).toBe("carla");
    expect(marked(state)).toEqual([]);
  });

  it("peeking with no turn gives nobody", () => {
    expect(peekNextPlayer(makeState({ turn: null }))).toBeNull();
  });
});

function player(state: GameState, id: PlayerId) {
  return state.players.find((p) => p.id === id);
}

function turnPlayer(state: GameState): PlayerId | undefined {
  return state.turn?.player;
}

describe("passing the turn", () => {
  it("the turn goes to the next player in order", () => {
    const next = passTheTurn(
      makeState({ phase: { kind: "afterMiss", player: "ana", cards: [] } }),
      0,
    );
    expect(turnPlayer(next)).toBe("bruno");
    expect(next.phase).toEqual({ kind: "turn" });
  });

  it("after the last player comes the first", () => {
    const state = makeState({
      turn: { player: "carla", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    });
    expect(turnPlayer(passTheTurn(state, 0))).toBe("ana");
  });

  it("players who are out are passed over", () => {
    expect(turnPlayer(passTheTurn(withOut("bruno"), 0))).toBe("carla");
  });

  it("the only player still in keeps the turn", () => {
    const state = withOut("bruno", "carla");
    const before = {
      ...state,
      turn: { player: "ana", lettersCalled: 2, guesses: 1, cardsPlayed: 0 },
    };
    const first = passTheTurn(before, 0);
    const second = passTheTurn(first, 0);
    expect(turnPlayer(second)).toBe("ana");
    expect(first.turn?.lettersCalled).toBe(0);
    expect(second.turnTimer?.id).not.toBe(first.turnTimer?.id);
  });

  it("nobody to pass to changes nothing", () => {
    const state = withOut("ana", "bruno", "carla");
    expect(passTheTurn(state, 0)).toBe(state);
  });

  it("with no turn, passing changes nothing", () => {
    const state = makeState({ turn: null });
    expect(passTheTurn(state, 0)).toBe(state);
  });

  it("passing resets the passer's streak", () => {
    const state = makeState({
      players: [
        makePlayer("ana", { streak: 2 }),
        makePlayer("bruno"),
        makePlayer("carla"),
      ],
    });
    expect(player(passTheTurn(state, 0), "ana")?.streak).toBe(0);
  });

  it("passing touches no other streak", () => {
    const state = makeState({
      players: [
        makePlayer("ana"),
        makePlayer("bruno"),
        makePlayer("carla", { streak: 1 }),
      ],
    });
    expect(player(passTheTurn(state, 0), "carla")?.streak).toBe(1);
  });

  it("a carried streak wakes on its owner's first turn", () => {
    const state = makeState({
      players: [
        makePlayer("ana"),
        makePlayer("bruno", { streak: 2, streakFrozen: true }),
        makePlayer("carla"),
      ],
    });
    const bruno = player(passTheTurn(state, 0), "bruno");
    expect(bruno).toMatchObject({ streak: 2, streakFrozen: false });
  });

  it("a carried streak stays frozen until then", () => {
    const state = makeState({
      players: [
        makePlayer("ana"),
        makePlayer("bruno"),
        makePlayer("carla", { streak: 2, streakFrozen: true }),
      ],
    });
    const carla = player(passTheTurn(state, 0), "carla");
    expect(carla).toMatchObject({ streak: 2, streakFrozen: true });
  });

  it("a card hook that skips a turn keeps its change", () => {
    skipping("bruno");
    const next = passTheTurn(makeState(), 0);
    expect(turnPlayer(next)).toBe("carla");
    expect(marked(next)).toEqual(["bruno"]);
  });

  it("a skipped player's streak is untouched", () => {
    skipping("bruno");
    const state = makeState({
      players: [
        makePlayer("ana"),
        makePlayer("bruno", { streak: 1, streakFrozen: true }),
        makePlayer("carla"),
      ],
    });
    const bruno = player(passTheTurn(state, 0), "bruno");
    expect(bruno).toMatchObject({ streak: 1, streakFrozen: true });
  });

  it("the new turn starts clean", () => {
    const state = makeState({
      turn: { player: "ana", lettersCalled: 3, guesses: 1, cardsPlayed: 2 },
    });
    expect(passTheTurn(state, 0).turn).toEqual({
      player: "bruno",
      lettersCalled: 0,
      guesses: 0,
      cardsPlayed: 0,
    });
  });

  it("peek and pass agree", () => {
    const states = [
      withOut("bruno"),
      withOut("bruno", "carla"),
      makeState({ players: [makePlayer("ana"), makePlayer("bruno")] }),
    ];
    skipOnce();
    for (const state of states) {
      expect(peekNextPlayer(state)).toBe(turnPlayer(passTheTurn(state, 0)));
    }
  });
});

describe("turn timer", () => {
  it("restarts with the setting", () => {
    const next = passTheTurn(makeState({ nextId: 7 }), 1000);
    expect(next.turnTimer).toMatchObject({
      id: "7",
      kind: "turn",
      owner: "bruno",
      durationMs: 60000,
      endsAt: 61000,
    });
  });

  it("a card can shorten the turn, and the smallest wins", () => {
    cards.push(fake({ turnSeconds: (_, p) => (p === "bruno" ? 5 : null) }));
    expect(passTheTurn(makeState(), 1000).turnTimer?.endsAt).toBe(6000);
    cards.push(fake({ turnSeconds: () => 20 }));
    expect(passTheTurn(makeState(), 1000).turnTimer?.endsAt).toBe(6000);
  });

  it("a card answering null keeps the setting", () => {
    cards.push(fake({ turnSeconds: () => null }));
    expect(passTheTurn(makeState(), 0).turnTimer?.durationMs).toBe(60000);
  });

  it("starts paused during a pause", () => {
    const next = passTheTurn(makeState({ pauseReasons: ["manual"] }), 0);
    expect(next.turnTimer).toMatchObject({ endsAt: null, remainingMs: 60000 });
  });
});

describe("starting a turn", () => {
  it("starting from a player gives them the turn", () => {
    expect(turnPlayer(startTurnFrom(makeState(), "carla", 0))).toBe("carla");
  });

  it("starting from a skipped player moves on", () => {
    skipping("carla");
    expect(turnPlayer(startTurnFrom(makeState(), "carla", 0))).toBe("ana");
  });
});

function seats(...ids: PlayerId[]): GameState {
  return makeState({ players: ids.map((id) => makePlayer(id)) });
}

function withTurn(state: GameState, player: PlayerId): GameState {
  return {
    ...state,
    turn: { player, lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
  };
}

describe("turn order edge cases", () => {
  it("with two players the turn goes back and forth", () => {
    const first = passTheTurn(seats("ana", "bruno"), 0);
    expect(turnPlayer(first)).toBe("bruno");
    expect(turnPlayer(passTheTurn(first, 0))).toBe("ana");
  });

  it("with two players, a blocked opponent gives the passer a new turn with no streak", () => {
    skipping("bruno");
    const state = makeState({
      players: [makePlayer("ana", { streak: 2 }), makePlayer("bruno")],
    });
    const next = passTheTurn(state, 0);
    expect(turnPlayer(next)).toBe("ana");
    expect(player(next, "ana")?.streak).toBe(0);
  });

  it("with eight players the last one passes to the first still in", () => {
    const ids = ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"];
    const state = withTurn(
      makeState({
        players: ids.map((id) =>
          makePlayer(id, { out: id === "p1" || id === "p2" }),
        ),
      }),
      "p8",
    );
    expect(peekNextPlayer(state)).toBe("p3");
    expect(turnPlayer(passTheTurn(state, 0))).toBe("p3");
  });

  it("a blocked player followed by an out player passes to the one after", () => {
    skipping("bruno");
    const state = makeState({
      players: [
        makePlayer("ana"),
        makePlayer("bruno"),
        makePlayer("carla", { out: true }),
        makePlayer("dani"),
      ],
    });
    expect(turnPlayer(passTheTurn(state, 0))).toBe("dani");
  });

  it("the only player still in, when blocked, loses that turn and then plays", () => {
    skipOnce();
    const next = passTheTurn(withOut("bruno", "carla"), 0);
    expect(turnPlayer(next)).toBe("ana");
    expect(marked(next)).toEqual(["ana"]);
  });

  it("everyone blocked loses one turn each, in order, then the first plays", () => {
    skipOnce();
    const next = passTheTurn(makeState(), 0);
    expect(marked(next)).toEqual(["bruno", "carla", "ana"]);
    expect(turnPlayer(next)).toBe("bruno");
  });

  it("a player who just went out passes the turn and loses their streak", () => {
    const state = makeState({
      players: [
        makePlayer("ana", { out: true, streak: 2 }),
        makePlayer("bruno"),
        makePlayer("carla"),
      ],
    });
    const next = passTheTurn(state, 0);
    expect(turnPlayer(next)).toBe("bruno");
    expect(player(next, "ana")?.streak).toBe(0);
    expect(peekNextPlayer(state)).toBe("bruno");
  });

  it("a player who joined plays after the last seat and passes to the first", () => {
    // ana left and came back as a new player, so she sits last.
    const state = withTurn(
      makeState({
        players: [
          makePlayer("bruno"),
          makePlayer("carla"),
          makePlayer("p9", { joinedRound: 3 }),
        ],
      }),
      "carla",
    );
    const joiner = passTheTurn(state, 0);
    expect(turnPlayer(joiner)).toBe("p9");
    expect(turnPlayer(passTheTurn(joiner, 0))).toBe("bruno");
  });

  it("a shorter turn asked for a skipped player doesn't shorten the next one", () => {
    skipping("bruno");
    cards.push(fake({ turnSeconds: (_, p) => (p === "bruno" ? 5 : null) }));
    const next = passTheTurn(makeState(), 0);
    expect(turnPlayer(next)).toBe("carla");
    expect(next.turnTimer).toMatchObject({ owner: "carla", durationMs: 60000 });
  });

  it("starting from someone not in the game changes nothing", () => {
    const state = makeState();
    expect(startTurnFrom(state, "zeca", 0)).toBe(state);
  });

  it("starting from an out player moves on", () => {
    expect(turnPlayer(startTurnFrom(withOut("carla"), "carla", 0))).toBe("ana");
  });

  it("passing changes no score, card or round count", () => {
    const state = makeState({
      players: [
        makePlayer("ana", { score: 9, roundPoints: 4, wrongGuesses: 1 }),
        makePlayer("bruno", { score: 3, wrongLetters: 2 }),
        makePlayer("carla", { score: 7 }),
      ],
    });
    const next = passTheTurn(state, 0);
    const strip = (s: GameState) =>
      s.players.map((p) => ({ ...p, streak: 0, streakFrozen: false }));
    expect(strip(next)).toEqual(strip(state));
    expect(next.round).toBe(state.round);
    expect(next.effects).toBe(state.effects);
  });

  it("the same pass on the same game gives the same game", () => {
    skipOnce();
    const state = makeState();
    expect(passTheTurn(state, 500)).toEqual(passTheTurn(state, 500));
  });

  it("the turn always goes to a player still in, whoever is out", () => {
    const ids = ["ana", "bruno", "carla", "dani"];
    for (let mask = 0; mask < 16; mask++) {
      for (const current of ids) {
        const state = withTurn(
          makeState({
            players: ids.map((id, i) =>
              makePlayer(id, { out: (mask & (1 << i)) !== 0 }),
            ),
          }),
          current,
        );
        const next = passTheTurn(state, 0);
        if (mask === 15) {
          expect(next).toBe(state);
          continue;
        }
        const holder = player(next, turnPlayer(next) ?? "");
        expect(holder?.out).toBe(false);
        expect(peekNextPlayer(state)).toBe(holder?.id);
      }
    }
  });
});
