import { countDownRareCards } from "../expiry";
// Directly, not through `beforeRound`: a full-hand choice can stop the
// sequence between the last-place card and the shop.
import { lastPlaceCard } from "../getting/last-place";
import { openShop } from "../getting/shop";
import type { ActionHandlers, ActionMeta, GameState } from "../types";
import { toPodium } from "../winners";
import { startRound } from "./startRound";

/**
 * rules.md, Game end: checked only at a round end, so the current round is
 * always finished first. `roundNumber` is the round just played.
 */
export function gameIsOver(state: GameState): boolean {
  const { gameEnd } = state.settings;
  switch (gameEnd.kind) {
    case "rounds":
      return state.roundNumber >= gameEnd.rounds;
    case "points":
      return state.players.some((p) => p.score >= gameEnd.target);
    case "endless":
      return false;
  }
}

/**
 * The rest of the next-round sequence after the last-place card: the shop
 * when it is on and opens, otherwise the round start.
 */
export function continueNextRound(
  state: GameState,
  meta: ActionMeta,
): GameState {
  if (state.settings.shop) {
    const shop = openShop(state, meta);
    if (shop.phase.kind === "shop") return shop;
  }
  return startRound(state, meta);
}

const handlers = {
  nextRound: (state, { now, seed }) => {
    if (state.phase.kind !== "roundEnd" || state.cardDetails !== null) {
      return state;
    }
    // Drops a card still waiting, as an early end does.
    if (gameIsOver(state)) return toPodium(state);
    // cards.md, Hand rules: a card that came during the round is chosen first.
    if (state.pendingCards.length > 0) return state;
    const meta = { now, seed };
    // cards.md: counted down before any card is given, so a new one keeps 3 rounds.
    const given = lastPlaceCard(countDownRareCards(state), meta);
    const next = continueNextRound(given, meta);
    // Nobody can play: nothing changes, so the next press counts down once.
    return next.phase.kind === "roundEnd" ? state : next;
  },
} satisfies ActionHandlers;

export default handlers;
