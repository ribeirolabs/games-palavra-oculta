import { afterEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { toHeldCard } from "./hand";
import { reduce } from "./reduce";
import { startTimer } from "./timer";
import type {
  ActionInput,
  CardDefinition,
  CardId,
  GameState,
  PendingCard,
  PlayerId,
} from "./types";

// No cards, so no hook changes a turn; one test adds a fake that skips everyone.
const { cards } = vi.hoisted(() => ({
  cards: {} as Partial<Record<string, CardDefinition>>,
}));

vi.mock("./cards", () => ({
  getCard: (id: string) => cards[id],
  allCards: () => Object.values(cards),
}));

afterEach(() => {
  for (const id of Object.keys(cards)) delete cards[id];
});

const act = (state: GameState, input: ActionInput, now: number) =>
  reduce(state, { ...input, now, seed: 1 });

const choose = (
  state: GameState,
  discard: number | "new",
  now: number,
  pending = state.pendingCards[0]?.id ?? -1,
) => act(state, { type: "resolveIncomingCard", pending, discard }, now);

const full: CardId[] = ["double", "x-ray", "curse"];

/** ana to play, turn timer from 0 for 60 s, one letter short of a streak card. */
function turn(
  overrides: Partial<GameState> = {},
  hand: CardId[] = full,
): GameState {
  const state = makeState({
    settings: { ...makeState().settings, streakLength: 3 },
    players: [
      makePlayer("ana", { streak: 2, hand: hand.map(toHeldCard) }),
      makePlayer("bruno"),
      makePlayer("carla"),
    ],
    round: makeRound({ prizePosition: null }),
    ...overrides,
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const waiting = (id: number, player: PlayerId, card: CardId): PendingCard => ({
  id,
  player,
  card,
  source: "streak",
});

const handOf = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)?.hand.map((h) => h.card) ?? [];

describe("the full-hand pause", () => {
  it("a waiting card pauses the turn", () => {
    const after = act(turn(), { type: "callLetter", letter: "Q" }, 10000);
    expect(after.pendingCards).toHaveLength(1);
    expect(after.pauseReasons).toEqual(["incomingCard"]);
    expect(after.turnTimer).toMatchObject({ endsAt: null, remainingMs: 50000 });
  });

  it("the turn resumes with its time left once the choice is made", () => {
    const held = act(turn(), { type: "callLetter", letter: "Q" }, 10000);
    const after = choose(held, "new", 20000);
    expect(after.pauseReasons).toEqual([]);
    expect(after.turnTimer?.endsAt).toBe(70000);
    expect(after.turn?.player).toBe("ana");
  });

  it("a card that fits pauses nothing", () => {
    const after = act(
      turn({}, ["double", "x-ray"]),
      { type: "callLetter", letter: "Q" },
      10000,
    );
    expect(after.pendingCards).toEqual([]);
    expect(handOf(after, "ana")).toHaveLength(3);
    expect(after.pauseReasons).toEqual([]);
  });

  it("nothing else happens while the card waits", () => {
    const held = act(turn(), { type: "callLetter", letter: "Q" }, 10000);
    expect(act(held, { type: "callLetter", letter: "D" }, 11000)).toBe(held);
    expect(
      act(held, { type: "guessWord", guess: "pão de queijo" }, 11000),
    ).toBe(held);
    expect(
      act(held, { type: "playCard", player: "ana", card: "double" }, 11000),
    ).toBe(held);
  });
});

describe("a player whose card waits leaves", () => {
  it("the game carries on when the player whose card waits leaves, mid-turn", () => {
    const held = act(turn(), { type: "callLetter", letter: "Q" }, 10000);
    const state: GameState = {
      ...held,
      heldBack: [{ kind: "prizeDraw", player: "ana" }],
    };
    const after = act(state, { type: "playerLeaves", player: "ana" }, 20000);
    expect(after.turn?.player).toBe("bruno");
    expect(after.turnTimer?.endsAt).toBe(80000);
    expect(after.pauseReasons).toEqual([]);
    expect(after.heldBack).toEqual([]);
    expect(after.events.some((e) => e.kind === "cardEarned")).toBe(false);
  });

  it("a leaver's held-back prize draw is cleared even while another card still waits", () => {
    const state = turn({
      pendingCards: [waiting(50, "ana", "block"), waiting(51, "carla", "toll")],
      heldBack: [{ kind: "prizeDraw", player: "ana" }],
      pauseReasons: ["incomingCard"],
    });
    const after = act(state, { type: "playerLeaves", player: "ana" }, 20000);
    expect(after.heldBack).toEqual([]);
    expect(after.pauseReasons).toEqual(["incomingCard"]);
  });
});

describe("the game end", () => {
  it("a game that ends with a card waiting goes to the podium, not to a new round", () => {
    const state = makeState({
      phase: { kind: "roundEnd", end: { kind: "completed" } },
      turn: null,
      settings: {
        ...makeState().settings,
        gameEnd: { kind: "rounds", rounds: 1 },
      },
      pendingCards: [waiting(50, "ana", "block")],
      heldBack: [{ kind: "shopOrRoundStart" }],
      pauseReasons: ["incomingCard"],
    });
    const after = act(state, { type: "nextRound" }, 30000);
    expect(after.phase.kind).toBe("podium");
    expect(after.roundNumber).toBe(1);
  });
});
