import { countDownRareCards } from "../expiry";
// Directly, not through `beforeRound`: a full-hand choice can stop the
// sequence between the last-place card and the shop.
import { lastPlaceCard } from "../getting/last-place";
import { openShop } from "../getting/shop";
import type { ActionHandlers, ActionMeta, GameState, HeldBack } from "../types";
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

const heldRound: HeldBack = { kind: "shopOrRoundStart" };

const isHeldRound = (state: GameState) =>
  (state.heldBack ?? []).some((h) => h.kind === heldRound.kind);

/**
 * The rest of the next-round sequence after the last-place card: the shop
 * when it is on and opens, otherwise the round start.
 */
export function continueNextRound(
  given: GameState,
  meta: ActionMeta,
): GameState {
  // Only its own entry: a prize draw is engine-resume-after-choice's.
  const state = isHeldRound(given)
    ? {
        ...given,
        heldBack: given.heldBack?.filter((h) => h.kind !== heldRound.kind),
      }
    : given;
  if (state.settings.shop) {
    const shop = openShop(state, meta);
    if (shop.phase.kind === "shop") return shop;
  }
  return startRound(state, meta);
}

/** Nobody can play: nothing changes, so the next press counts down once. */
function unlessRefused(state: GameState, next: GameState): GameState {
  return next.phase.kind === "roundEnd" ? state : next;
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
    // After the choice: only the remaining steps, so nothing runs twice.
    if (isHeldRound(state)) {
      return unlessRefused(state, continueNextRound(state, meta));
    }
    // cards.md: counted down before any card is given, so a new one keeps 3 rounds.
    const given = lastPlaceCard(countDownRareCards(state), meta);
    // cards.md, Hand rules: the full-hand choice holds back the shop and the round start.
    if (given.pendingCards.length > 0) {
      return { ...given, heldBack: [...(given.heldBack ?? []), heldRound] };
    }
    return unlessRefused(state, continueNextRound(given, meta));
  },
} satisfies ActionHandlers;

export default handlers;
