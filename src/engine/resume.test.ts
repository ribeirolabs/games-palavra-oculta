import { afterEach, describe, expect, it, vi } from "vitest";
import { config } from "./config";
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
    const after = act(turn(), { type: "callLetter", letter: "Q" }, 20000);
    expect(after.pendingCards).toHaveLength(1);
    expect(after.pauseReasons).toEqual(["incomingCard"]);
    // 40 s left, and 10 s back for the letter
    expect(after.turnTimer).toMatchObject({ endsAt: null, remainingMs: 50000 });
  });

  it("the turn resumes with its time left once the choice is made", () => {
    const held = act(turn(), { type: "callLetter", letter: "Q" }, 20000);
    const after = choose(held, "new", 30000);
    expect(after.pauseReasons).toEqual([]);
    expect(after.turnTimer?.endsAt).toBe(
      80000 + config.choiceWaitSeconds.refuse * 1000,
    );
    expect(after.turn?.player).toBe("ana");
  });

  it("a card that fits pauses nothing", () => {
    // The star's card: a streak card would wait for Continuar.
    const state = turn({ round: makeRound({ prizePosition: 7 }) }, [
      "double",
      "x-ray",
    ]);
    const after = act(
      {
        ...state,
        players: state.players.map((p) => ({ ...p, streak: 0 })),
      },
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

/** Round 1 over: `last` have 0 points and a full hand, everyone else 5. */
function roundEnd(
  overrides: Partial<GameState> = {},
  last: PlayerId[] = ["ana"],
): GameState {
  return makeState({
    phase: { kind: "roundEnd", end: { kind: "completed" } },
    turn: null,
    players: ["ana", "bruno", "carla"].map((id) =>
      last.includes(id)
        ? makePlayer(id, { score: 0, hand: full.map(toHeldCard) })
        : makePlayer(id, { score: 5 }),
    ),
    ...overrides,
  });
}

describe("carrying on after the choice", () => {
  it("a last-place card to a full hand holds back the round start until the choice", () => {
    const held = act(roundEnd(), { type: "nextRound" }, 30000);
    expect(held.phase.kind).toBe("roundEnd");
    expect(held.pendingCards).toMatchObject([
      { player: "ana", source: "lastPlace" },
    ]);
    expect(held.heldBack).toEqual([{ kind: "shopOrRoundStart" }]);
    expect(held.pauseReasons).toEqual(["incomingCard"]);

    const after = choose(held, "new", 40000);
    expect(after.phase.kind).toBe("turn");
    expect(after.roundNumber).toBe(2);
    expect(after.heldBack).toEqual([]);
    expect(after.pauseReasons).toEqual([]);
    expect(after.turnTimer?.endsAt).toBe(
      100000 + config.choiceWaitSeconds.refuse * 1000,
    );
  });

  it("with the shop on it holds back the shop", () => {
    const state = roundEnd({
      settings: { ...makeState().settings, shop: true },
    });
    const held = act(state, { type: "nextRound" }, 30000);
    const after = choose(held, 0, 40000);
    expect(after.phase.kind).toBe("shop");
    expect(after.countdown).toMatchObject({ kind: "shop", endsAt: 55000 });
  });

  it("two waiting cards resume only after both", () => {
    const shown = act(
      roundEnd({}, ["ana", "bruno"]),
      { type: "nextRound" },
      30000,
    );
    const held = act(shown, { type: "closeLastPlaceCards" }, 30000);
    expect(held.pendingCards).toHaveLength(2);
    const one = choose(held, "new", 40000);
    expect(one.phase.kind).toBe("roundEnd");
    expect(one.pauseReasons).toEqual(["incomingCard"]);
    const both = choose(one, "new", 41000);
    expect(both.phase.kind).toBe("turn");
    expect(both.roundNumber).toBe(2);
  });

  /** ana's Q completes her streak and hits the star. */
  const prizeTurn = () =>
    act(
      turn({ round: makeRound({ prizePosition: 7 }) }),
      { type: "callLetter", letter: "Q" },
      10000,
    );

  it("a prize earned with a waiting streak card is drawn after the choice, leaving out the hand as it is then", () => {
    const held = prizeTurn();
    expect(held.events.filter((e) => e.kind === "cardEarned")).toMatchObject([
      { source: "streak" },
    ]);
    expect(held.heldBack).toEqual([{ kind: "prizeDraw", player: "ana" }]);

    const after = choose(held, 0, 20000);
    expect(after.events.filter((e) => e.kind === "cardEarned")).toMatchObject([
      { source: "prize" },
    ]);
    expect(after.heldBack).toEqual([]);
    const prize = after.pendingCards[0];
    expect(prize).toMatchObject({ player: "ana", source: "prize" });
    expect(handOf(after, "ana")).not.toContain(prize?.card);
    expect(after.pauseReasons).toEqual(["incomingCard"]);
  });

  it("the held-back prize comes before the held-back round start", () => {
    const state = roundEnd({
      pendingCards: [waiting(50, "ana", "block")],
      heldBack: [
        { kind: "prizeDraw", player: "ana" },
        { kind: "shopOrRoundStart" },
      ],
      pauseReasons: ["incomingCard"],
    });
    const first = choose(state, "new", 40000);
    expect(first.pendingCards).toMatchObject([
      { player: "ana", source: "prize" },
    ]);
    expect(first.phase.kind).toBe("roundEnd");
    expect(first.heldBack).toEqual([{ kind: "shopOrRoundStart" }]);
    const second = choose(first, "new", 41000);
    expect(second.phase.kind).toBe("turn");
    expect(second.roundNumber).toBe(2);
  });

  it("the game carries on when the player whose card waits leaves, at round end", () => {
    const state = roundEnd({
      pendingCards: [
        { ...waiting(50, "bruno", "shield"), source: "lastPlace" },
      ],
      heldBack: [{ kind: "shopOrRoundStart" }],
      pauseReasons: ["incomingCard"],
    });
    const after = act(state, { type: "playerLeaves", player: "bruno" }, 40000);
    expect(after.phase.kind).toBe("turn");
    expect(after.roundNumber).toBe(2);
    expect(after.pauseReasons).toEqual([]);
  });

  it("a held-back round start nobody can play stays held", () => {
    cards.block = {
      id: "block",
      type: "attack",
      timing: "turn",
      needs: "target",
      canPlay: () => true,
      play: (s) => s,
      turnStart: (s) => ({ state: s, skip: true }),
    };
    const held = act(roundEnd(), { type: "nextRound" }, 30000);
    const after = choose(held, "new", 40000);
    expect(after.phase.kind).toBe("roundEnd");
    expect(after.heldBack).toEqual([{ kind: "shopOrRoundStart" }]);
    expect(after.pauseReasons).toEqual([]);
  });

  it("the same actions at the same times give the same game", () => {
    const run = () => choose(prizeTurn(), 0, 20000);
    expect(run()).toEqual(run());
  });
});
