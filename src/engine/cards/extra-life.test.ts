import { describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { toHeldCard } from "../hand";
import { canPlayCard } from "../actions/playCard";
import { reduce } from "../reduce";
import { closeRound } from "../round";
import type {
  ActionInput,
  ActiveEffect,
  CardDefinition,
  CardId,
  GameState,
  Player,
} from "../types";
import { maxWrongGuessesOf, publicView } from "../view";
import { getCard } from "./index";

// Only the real Extra Life is registered, so no other card's hook interferes.
const { only } = vi.hoisted(() => ({
  only: { current: undefined as CardDefinition | undefined },
}));
vi.mock("./index", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./index")>();
  only.current = actual.getCard("extra-life");
  return {
    ...actual,
    getCard: (id: CardId) => (id === "extra-life" ? only.current : undefined),
    allCards: () => (only.current ? [only.current] : []),
  };
});

const act = (state: GameState, input: ActionInput) =>
  reduce(state, { ...input, now: 1000, seed: 1 });
const playExtraLife = (state: GameState, player = "ana") =>
  act(state, { type: "playCard", player, card: "extra-life" });
const miss = (state: GameState) =>
  act(state, { type: "judgeGuess", correct: false });

const effect = (on: string, id = 50): ActiveEffect => ({
  id,
  card: "extra-life",
  from: on,
  on,
  sinceRound: 1,
  spent: false,
});

/** Ana to play on "jabuticaba", holding Extra Life; limit 2. */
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

const player = (state: GameState, id: string) =>
  state.players.find((p) => p.id === id)!;

describe("extra-life", () => {
  it("is registered as a turn advantage that needs nothing", () => {
    expect(getCard("extra-life")).toMatchObject({
      type: "advantage",
      timing: "turn",
      needs: "nothing",
    });
  });

  it("raises the wrong-guess limit by 1", () => {
    const next = playExtraLife(turn());
    expect(maxWrongGuessesOf(next, "ana")).toBe(3);
    const view = publicView(next);
    expect(view.players.find((p) => p.id === "ana")?.maxWrongGuesses).toBe(3);
    expect(view.players.find((p) => p.id === "bruno")?.maxWrongGuesses).toBe(2);
    expect(player(next, "ana").hand).toEqual([]);
  });

  it("lets the player miss one more word guess and stay in", () => {
    const missed = miss(playExtraLife(turn({ wrongGuesses: 1 })));
    expect(player(missed, "ana")).toMatchObject({
      wrongGuesses: 2,
      out: false,
    });

    // Bruno and carla miss too, so the turn comes back to ana.
    const passed = miss(miss(missed));
    expect(passed.turn?.player).toBe("ana");
    const again = miss(passed);
    expect(player(again, "ana")).toMatchObject({ wrongGuesses: 3, out: true });
  });

  it("without it the same miss puts the player out", () => {
    const next = miss(turn({ wrongGuesses: 1 }));
    expect(player(next, "ana").out).toBe(true);
  });

  it("lasts for this round only", () => {
    const played = playExtraLife(turn());
    const closed = closeRound(played, { kind: "nobody" });
    expect(closed.effects.some((e) => e.card === "extra-life")).toBe(false);
    expect(maxWrongGuessesOf(closed, "ana")).toBe(2);
  });

  it("leaves the state alone at round end when nobody played it", () => {
    const state = turn();
    expect(getCard("extra-life")!.roundEnd!(state)).toBe(state);
  });

  it("is refused once the player is out", () => {
    const state = turn({ out: true });
    expect(canPlayCard(state, "ana", "extra-life")).toBe(false);
    expect(playExtraLife(state)).toBe(state);
  });

  it("is played on your own turn only", () => {
    const state = makeState({
      players: [
        makePlayer("ana"),
        makePlayer("bruno", { hand: [toHeldCard("extra-life")] }),
      ],
    });
    expect(playExtraLife(state, "bruno")).toBe(state);
  });

  it("counts for a Cut In guess too", () => {
    const state = turn(
      {},
      {
        phase: { kind: "cutInGuess", player: "bruno" },
        players: [
          makePlayer("ana"),
          makePlayer("bruno", { wrongGuesses: 1 }),
          makePlayer("carla"),
        ],
        effects: [effect("bruno")],
      },
    );
    const next = miss(state);
    expect(player(next, "bruno")).toMatchObject({
      wrongGuesses: 2,
      out: false,
    });
  });

  it("adds up when two are played in one round", () => {
    const state = turn({}, { effects: [effect("ana", 50), effect("ana", 51)] });
    expect(maxWrongGuessesOf(state, "ana")).toBe(4);
  });
});
