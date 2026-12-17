import { afterEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../fixtures";
import type { CardDefinition, GameState, PlayerId } from "./types";
import { peekNextPlayer } from "./turn";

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
  return state.events.map((e) => (e.kind === "shopSkipped" ? e.player : ""));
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
