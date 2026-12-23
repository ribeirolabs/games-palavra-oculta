import { beforeEach, describe, expect, it, vi } from "vitest";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { canPlayCard } from "../actions/playCard";
import { toHeldCard } from "../hand";
import { landAttack } from "../reaction";
import { canRedirectTo } from "../redirect";
import { reduce } from "../reduce";
import { closeRound } from "../round";
import type {
  ActionInput,
  ActiveEffect,
  Attack,
  CardDefinition,
  CardId,
  GameState,
  Player,
  PlayerId,
} from "../types";
import { hostView } from "../view";
import { getCard } from "./index";

// Only the real Toll, plus a fake triple multiplier where a test asks for it.
const { extra } = vi.hoisted(() => ({ extra: [] as CardDefinition[] }));
vi.mock("./index", async () => {
  const toll = (await import("./toll")).default;
  const all = () => [...extra, toll];
  return {
    allCards: all,
    getCard: (id: CardId) => all().find((c) => c.id === id),
  };
});

const triple = {
  id: "double",
  type: "advantage",
  timing: "turn",
  needs: "nothing",
  canPlay: () => false,
  play: (state: GameState) => state,
  scoreGuess: (state: GameState, _player: PlayerId, points: number) => ({
    state,
    points: points * 3,
  }),
} as CardDefinition;

beforeEach(() => {
  extra.length = 0;
});

// "jabuticaba": j0 a1 b2 u3 t4 i5 c6 a7 b8 a9. J, B and C revealed leaves
// six hidden, so a guess is worth 12.
const toll = (from: PlayerId, on: PlayerId, id = 90): ActiveEffect => ({
  id,
  card: "toll",
  from,
  on,
  sinceRound: 1,
  spent: false,
});

function game(
  options: {
    turn?: PlayerId;
    effects?: ActiveEffect[];
    players?: Partial<Record<PlayerId, Partial<Player>>>;
  } = {},
): GameState {
  const players = options.players ?? {};
  return makeState({
    players: ["ana", "bruno", "carla"].map((id) => makePlayer(id, players[id])),
    round: makeRound({
      word: "jabuticaba",
      revealed: [0, 2, 6, 8],
      called: ["J", "B", "C"],
    }),
    turn: {
      player: options.turn ?? "ana",
    },
    effects: options.effects ?? [toll("ana", "bruno")],
  });
}

const act = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: 1000, seed: 1 });
const guess = (state: GameState) =>
  act(state, { type: "judgeGuess", correct: true });
const player = (state: GameState, id: PlayerId) =>
  state.players.find((p) => p.id === id)!;
const points = (state: GameState, id: PlayerId) => {
  const { score, roundPoints } = player(state, id);
  return { score, roundPoints };
};
const tolls = (state: GameState) =>
  state.effects.filter((e) => e.card === "toll");

describe("toll", () => {
  it("is registered as a turn attack that needs a target", () => {
    expect(getCard("toll")).toMatchObject({
      type: "attack",
      timing: "turn",
      needs: "target",
    });
  });

  it("aims at a player and lands as an effect", () => {
    const state = game({
      effects: [],
      players: { ana: { hand: [toHeldCard("toll")] } },
    });
    const aimed = act(state, { type: "playCard", player: "ana", card: "toll" });
    const next = act(aimed, { type: "chooseTarget", target: "bruno" });
    expect(tolls(next)).toEqual([
      expect.objectContaining({ card: "toll", from: "ana", on: "bruno" }),
    ]);
    expect(player(next, "ana").hand).toEqual([]);
  });

  it("takes half of a guess by the target", () => {
    const next = guess(game({ turn: "bruno" }));
    expect(points(next, "bruno")).toEqual({ score: 6, roundPoints: 6 });
    expect(points(next, "ana")).toEqual({ score: 6, roundPoints: 6 });
  });

  it("doesn't touch letter points", () => {
    const next = act(game({ turn: "bruno" }), {
      type: "callLetter",
      letter: "A",
    });
    expect(player(next, "bruno").score).toBe(3);
    expect(player(next, "ana").score).toBe(0);
    expect(tolls(next)).toHaveLength(1);
  });

  it("takes nothing when someone else guesses", () => {
    const next = guess(game({ turn: "carla" }));
    expect(player(next, "carla").score).toBe(12);
    expect(player(next, "ana").score).toBe(0);
  });

  it("counts the half after a multiplier", () => {
    extra.push(triple);
    const next = guess(game({ turn: "bruno" }));
    expect(player(next, "bruno").score).toBe(18);
    expect(player(next, "ana").score).toBe(18);
  });

  it("takes half of a Cut In guess by the target", () => {
    const state = {
      ...game({ turn: "carla" }),
      phase: { kind: "cutInGuess", player: "bruno" },
    } satisfies GameState;
    const next = guess(state);
    expect(player(next, "bruno").score).toBe(6);
    expect(player(next, "ana").score).toBe(6);
  });

  it("ends with the round", () => {
    expect(tolls(guess(game({ turn: "carla" })))).toEqual([]);
    expect(tolls(closeRound(game(), { kind: "nobody" }))).toEqual([]);
  });

  it("can't target an out player", () => {
    const state: GameState = {
      ...game({ effects: [], players: { bruno: { out: true } } }),
      phase: { kind: "choosingTarget", play: { player: "ana", card: "toll" } },
    };
    expect(act(state, { type: "chooseTarget", target: "bruno" })).toBe(state);
    expect(hostView(state).targets).toEqual(["carla"]);
  });

  it("can't be played with nobody left to target", () => {
    const state = game({
      effects: [],
      players: {
        ana: { hand: [toHeldCard("toll")] },
        bruno: { out: true },
        carla: { out: true },
      },
    });
    expect(canPlayCard(state, "ana", "toll")).toBe(false);
    const oneLeft = game({
      effects: [],
      players: { ana: { hand: [toHeldCard("toll")] }, bruno: { out: true } },
    });
    expect(canPlayCard(oneLeft, "ana", "toll")).toBe(true);
  });

  it("waits for the defense countdown", () => {
    const state: GameState = {
      ...game({
        effects: [],
        players: { bruno: { hand: [toHeldCard("shield")] } },
      }),
      phase: { kind: "choosingTarget", play: { player: "ana", card: "toll" } },
    };
    const waiting = act(state, { type: "chooseTarget", target: "bruno" });
    expect(waiting.phase.kind).toBe("reaction");
    expect(tolls(waiting)).toEqual([]);
    const landed = act(waiting, { type: "letAttackThrough" });
    expect(tolls(landed)).toEqual([
      expect.objectContaining({ from: "ana", on: "bruno" }),
    ]);
  });

  it("can't be deflected to an out player", () => {
    const attack: Attack = {
      card: "toll",
      from: "ana",
      target: "bruno",
      chain: [],
    };
    const state = game({ effects: [], players: { carla: { out: true } } });
    expect(canRedirectTo(state, attack, "carla")).toBe(false);
  });

  it("is collected by the player who reversed it", () => {
    const attack: Attack = {
      card: "toll",
      from: "bruno",
      target: "ana",
      chain: [{ by: "bruno", defense: "reverse", to: "ana" }],
    };
    const landed = landAttack(game({ effects: [] }), attack, {
      now: 1000,
      seed: 1,
    });
    expect(tolls(landed)).toEqual([
      expect.objectContaining({ from: "bruno", on: "ana" }),
    ]);
    const next = guess(landed);
    expect(player(next, "ana").score).toBe(6);
    expect(player(next, "bruno").score).toBe(6);
  });

  it("takes half of what is left on a second Toll", () => {
    const next = guess(
      game({
        turn: "bruno",
        effects: [toll("ana", "bruno", 90), toll("carla", "bruno", 91)],
      }),
    );
    expect(player(next, "ana").score).toBe(6);
    expect(player(next, "carla").score).toBe(3);
    expect(points(next, "bruno")).toEqual({ score: 3, roundPoints: 3 });
  });

  it("rounds an odd amount left down for the taker", () => {
    // 12: ana takes 6, carla 3, then ana 1 of the 3 left.
    const state = game({
      turn: "bruno",
      effects: [
        toll("ana", "bruno", 90),
        toll("carla", "bruno", 91),
        toll("ana", "bruno", 92),
      ],
    });
    const next = guess(state);
    expect(player(next, "ana").score).toBe(7);
    expect(player(next, "carla").score).toBe(3);
    expect(player(next, "bruno").score).toBe(2);
  });

  it("can't be played when every other present player is out", () => {
    const state = (away: boolean) =>
      game({
        effects: [],
        players: {
          ana: { hand: [toHeldCard("toll")] },
          bruno: { out: true },
          carla: { away },
        },
      });
    expect(canPlayCard(state(true), "ana", "toll")).toBe(false);
    expect(canPlayCard(state(false), "ana", "toll")).toBe(true);
  });
});
