import { reduce } from "../engine/reduce";
import type { GameState } from "../engine/types";
import { isHeldStreakCard } from "../engine/view";

/**
 * getting-cards.md, Streak: presses Continuar on every streak card shown, in
 * order, so it goes to the hand. Stops at a full-hand choice.
 */
export function continueStreakCards(
  state: GameState,
  now = 0,
  seed = 1,
): GameState {
  let s = state;
  for (;;) {
    const card = s.pendingCards[0];
    if (!card || !isHeldStreakCard(card, s.players)) return s;
    const hand = s.players.find((p) => p.id === card.player)!.hand;
    const next = reduce(s, {
      type: "resolveIncomingCard",
      pending: card.id,
      discard: hand.length,
      now,
      seed,
    });
    if (next === s) return s;
    // Keeps the letter's events with the ones Continuar added.
    s = { ...next, events: [...s.events, ...next.events] };
  }
}
