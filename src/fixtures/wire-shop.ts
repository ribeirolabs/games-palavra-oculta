import { useState } from "react";

import { startTimer } from "../engine/timer";
import type {
  CardId,
  GameState,
  HeldCard,
  Player,
  ShopOption,
  Timer,
} from "../engine/types";
import { makePlayer, makeState, sampleSettings } from ".";

export const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
export const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

/** After round 2, Nina buys first with 5 points: Rara costs 7. She holds a Block and a face-down Shield. */
export function shopping(
  nina: Partial<Player> = {},
  state: Partial<GameState> = {},
  screenMode: "split" | "single" = "split",
): GameState {
  return makeState({
    settings: { ...sampleSettings, shop: true, screenMode },
    players: [
      makePlayer("nina", {
        name: "Nina",
        score: 5,
        hand: [up("block"), down("shield")],
        ...nina,
      }),
      makePlayer("leo", { name: "Leo", score: 3 }),
      makePlayer("bia", { name: "Bia", score: 9 }),
    ],
    phase: {
      kind: "shop",
      order: ["nina", "leo", "bia"],
      index: 0,
      option: null,
    },
    turn: null,
    roundNumber: 2,
    nextId: 100,
    ...state,
  });
}

/** Nina bought `option` and has it last in her hand: the shop waits for Continuar. */
export const boughtBy = (
  option: ShopOption,
  nina: Partial<Player> = {},
  state: Partial<GameState> = {},
  screenMode: "split" | "single" = "split",
): GameState =>
  shopping(
    { score: 1, hand: [up("block"), up("x-ray")], ...nina },
    {
      phase: {
        kind: "shop",
        order: ["nina", "leo", "bia"],
        index: 0,
        option: null,
        bought: option,
      },
      lastAction: { type: "shopBuy" },
      ...state,
    },
    screenMode,
  );

/** The "nobody can buy" notice, waiting for Continuar. */
export const notice = (
  state: Partial<GameState> = {},
  screenMode: "split" | "single" = "split",
): GameState =>
  shopping(
    { score: 1 },
    {
      phase: {
        kind: "shop",
        order: ["nina", "leo", "bia"],
        index: 3,
        option: null,
        nobodyCanBuy: true,
      },
      players: ["Nina", "Leo", "Bia"].map((name) =>
        makePlayer(name.toLowerCase(), { name, score: 1 }),
      ),
      ...state,
    },
    screenMode,
  );

/** Round 2 over with everyone on 1 point: Próxima rodada opens the notice. */
export const brokeResults = (screenMode: "split" | "single" = "split") =>
  notice({ phase: { kind: "roundEnd", end: { kind: "nobody" } } }, screenMode);

/** Nina's 15 s ran out: the shop waits for the host. */
export const clockAtZero: Timer = {
  id: "zero",
  kind: "shop",
  owner: "nina",
  durationMs: 15_000,
  endsAt: 1,
  remainingMs: 15_000,
};

/**
 * The state with the buyer's 15 s started at the story's first render, 12
 * left, so it never runs out while Storybook loads. As in the engine, a broke
 * buyer, a purchase and the notice get no clock. A clock of its own stays.
 */
export function useShopClock(state: GameState): GameState {
  const [fresh] = useState(() => {
    const { phase } = state;
    if (state.countdown) return state;
    const buyer =
      phase.kind === "shop"
        ? state.players.find((p) => p.id === phase.order[phase.index])
        : undefined;
    const cheapest = Math.min(...Object.values(state.settings.shopPrices));
    if (!buyer || buyer.score < cheapest) return state;
    if (phase.kind === "shop" && phase.bought) return state;
    return startTimer(
      state,
      "countdown",
      {
        kind: "shop",
        owner:
          phase.kind === "shop" ? (phase.order[phase.index] ?? null) : null,
        durationMs: 15_000,
      },
      Date.now() - 3000,
    );
  });
  return fresh;
}
