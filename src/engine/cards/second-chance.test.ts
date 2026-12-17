import { describe, expect, it, vi } from "vitest";
import { makePlayer, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { reduce } from "../reduce";
import { startTimer } from "../timer";
import type {
  ActionInput,
  CardDefinition,
  CardId,
  GameState,
  Player,
  PlayerId,
} from "../types";
import secondChance from "./second-chance";

// Only the real Second Chance plus a fake Banned Letter, so these tests don't
// depend on the other wave-5 cards.
const { bannedLetter } = vi.hoisted(() => ({
  bannedLetter: {
    id: "banned-letter",
    type: "advantage",
    timing: "afterMiss",
    needs: "letter",
    canPlay: () => true,
    play: (state: GameState) => state,
  } as CardDefinition,
}));
vi.mock("./index", async () => {
  const { default: real } = await import("./second-chance");
  const cards: CardDefinition[] = [real, bannedLetter];
  return {
    getCard: (id: CardId) => cards.find((card) => card.id === id),
    allCards: () => cards,
  };
});

const { getCard } = await import("./index");

/** Ana's turn on "pão de queijo", timer started at 0 for 60 s. */
function game(
  ana: Partial<Player> = {},
  over: Partial<GameState> = {},
  cards: CardId[] = ["second-chance"],
): GameState {
  return startTimer(
    makeState({
      players: [
        makePlayer("ana", { hand: cards.map(toHeldCard), ...ana }),
        makePlayer("bruno"),
        makePlayer("carla"),
      ],
      ...over,
    }),
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60000 },
    0,
  );
}

const act = (state: GameState, input: ActionInput, now: number) =>
  reduce(state, { ...input, now, seed: 1 });
const miss = (state: GameState) =>
  act(state, { type: "callLetter", letter: "Z" }, 10000);
const wrongGuess = (state: GameState) =>
  act(state, { type: "judgeGuess", correct: false }, 10000);
const play = (state: GameState, card: CardId = "second-chance", now = 12000) =>
  act(state, { type: "playCard", player: "ana", card }, now);

const ana = (state: GameState) => state.players.find((p) => p.id === "ana")!;
const hand = (state: GameState, id: PlayerId = "ana") =>
  state.players.find((p) => p.id === id)!.hand.map((held) => held.card);

describe("Second Chance", () => {
  it("is registered", () => {
    expect(getCard("second-chance")).toBe(secondChance);
    expect(secondChance).toMatchObject({
      type: "advantage",
      timing: "afterMiss",
      needs: "nothing",
    });
  });

  it("keeps the turn after a wrong letter", () => {
    const missed = miss(game());
    expect(missed.phase).toMatchObject({
      kind: "afterMiss",
      cards: ["second-chance"],
    });
    const next = play(missed);
    expect(next.phase).toEqual({ kind: "turn" });
    expect(next.turn?.player).toBe("ana");
    expect(hand(next)).toEqual([]);
    expect(next.round?.called).toContain("Z");
    expect(ana(next).wrongLetters).toBe(1);
  });

  it("lets the turn timer go on with the time it had left", () => {
    const next = play(miss(game()));
    expect(next.turnTimer?.endsAt).toBe(62000);
    expect(next.pauseReasons).not.toContain("afterMiss");
    expect(next.countdown).toBeNull();
  });

  it("keeps the turn after a wrong guess, and the guess still counts", () => {
    const missed = wrongGuess(game());
    expect(missed.phase.kind).toBe("afterMiss");
    const next = play(missed);
    expect(next.turn?.player).toBe("ana");
    expect(ana(next).wrongGuesses).toBe(1);
    expect(next.turn?.guesses).toBe(1);
  });

  it("is refused after a miss that puts the player out", () => {
    const missed = wrongGuess(game({ wrongGuesses: 1 }));
    expect(missed.phase.kind).not.toBe("afterMiss");
    expect(ana(missed).out).toBe(true);
    expect(missed.turn?.player).toBe("bruno");
    expect(hand(missed)).toEqual(["second-chance"]);
    expect(play(missed)).toBe(missed);
  });

  it("is never played automatically", () => {
    const missed = miss(game());
    const late = missed.countdown!.endsAt! + 1000;
    const tick = act(
      missed,
      { type: "timerExpired", timerId: missed.countdown!.id },
      late,
    );
    expect(tick).toBe(missed);
    expect(hand(tick)).toEqual(["second-chance"]);
  });

  it("stays in hand when the host moves on, and the turn passes", () => {
    const next = act(miss(game()), { type: "declineAfterMiss" }, 12000);
    expect(next.turn?.player).toBe("bruno");
    expect(hand(next)).toEqual(["second-chance"]);
  });

  it("can't be played on a normal turn", () => {
    const state = game();
    expect(play(state)).toBe(state);
  });

  it("holding both, the player picks one", () => {
    const missed = miss(game({}, {}, ["second-chance", "banned-letter"]));
    expect(missed.phase).toMatchObject({
      cards: ["second-chance", "banned-letter"],
    });
    const next = play(missed);
    expect(next.turn?.player).toBe("ana");
    expect(hand(next)).toEqual(["banned-letter"]);
    expect(play(next, "banned-letter", 12500)).toBe(next);
  });

  it("a second miss in the same turn passes it", () => {
    const saved = play(miss(game()));
    const next = act(saved, { type: "callLetter", letter: "K" }, 13000);
    expect(next.turn?.player).toBe("bruno");
  });

  it("at the wrong-letter limit the saved turn can only guess or pass", () => {
    const state = game(
      {},
      { settings: { ...makeState().settings, maxWrongLetters: 1 } },
    );
    const saved = play(miss(state));
    expect(saved.turn?.player).toBe("ana");
    expect(act(saved, { type: "callLetter", letter: "P" }, 13000)).toBe(saved);
    const guessed = act(saved, { type: "judgeGuess", correct: true }, 13000);
    expect(guessed).not.toBe(saved);
  });

  it("keeps the streak, because only passing the turn resets it", () => {
    const next = play(miss(game({ streak: 2 })));
    expect(ana(next).streak).toBe(2);
  });
});
