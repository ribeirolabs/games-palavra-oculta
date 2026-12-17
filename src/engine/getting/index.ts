// Getting cards. Earning and shop share these entry points; each runs the
// rules of the mode `settings.shop` picks.
import type { ActionMeta, GameState, Reveal } from "../types";
import { lastPlaceCard } from "./last-place";
import { prizeCard } from "./prize";
import { openShop } from "./shop";
import { startingHand } from "./starting-hand";
import { streakCard } from "./streak";

export type GiveCards = (state: GameState, meta: ActionMeta) => GameState;

export type GiveCardsOnReveal = (
  state: GameState,
  reveal: Reveal,
  meta: ActionMeta,
) => GameState;

/** Called by createGame and playAgain. Runs in both modes. */
export const dealStartingHands: GiveCards = startingHand;

/**
 * Called after a reveal, once the player's `streak` is updated. Streak cards
 * are off with the shop on. The streak card comes first (getting-cards.md).
 */
export const afterReveal: GiveCardsOnReveal = (state, reveal, meta) => {
  const next = state.settings.shop ? state : streakCard(state, reveal, meta);
  return prizeCard(next, reveal, meta);
};

/** Called by nextRound, which starts the round unless this opened the shop. */
export const beforeRound: GiveCards = (state, meta) => {
  const next = lastPlaceCard(state, meta);
  return state.settings.shop ? openShop(next, meta) : next;
};
