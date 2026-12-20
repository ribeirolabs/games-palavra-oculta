import { countDownRareCards } from "../expiry";
// Directly, not through `beforeRound`: a full-hand choice can stop the
// sequence between the last-place card and the shop.
import { lastPlaceCard, lastPlaceHold } from "../getting/last-place";
import { NOBODY_CAN_BUY_MS, openShop } from "../getting/shop";
import type { ActionHandlers, ActionMeta, GameState, HeldBack } from "../types";
import { gameIsOver, toPodium } from "../winners";
import { startRound } from "./startRound";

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
  const opened = state.settings.shop ? openShop(state, meta) : state;
  if (opened.phase.kind === "shop") return opened;
  // openShop returns `state` itself unless it added the "nobody can buy" notice:
  // the first turn's clock waits for it.
  const wait = opened === state ? 0 : NOBODY_CAN_BUY_MS;
  const started = startRound(opened, { ...meta, now: meta.now + wait });
  // Nobody can play: unchanged, marker kept, so nothing runs twice later.
  return started.phase.kind === "roundEnd" ? given : started;
}

const handlers = {
  nextRound: (state, { now, seed }) => {
    if (state.phase.kind !== "roundEnd" || state.cardDetails !== null) {
      return state;
    }
    // Drops a card still waiting, as an early end does.
    if (gameIsOver(state)) return toPodium(state);
    // getting-cards.md, Last place: this press is Continuar. What was held back
    // then runs in `settleIncoming`.
    if (lastPlaceHold(state)) {
      return {
        ...state,
        heldBack: state.heldBack?.filter((h) => h.kind !== "lastPlaceCards"),
        events: [
          ...state.events,
          { id: state.nextId, kind: "lastPlaceClosed" },
        ],
        nextId: state.nextId + 1,
      };
    }
    // cards.md, Hand rules: a card that came during the round is chosen first.
    if (state.pendingCards.length > 0) return state;
    const meta = { now, seed };
    // After the choice: only the remaining steps, so nothing runs twice.
    if (isHeldRound(state)) {
      return continueNextRound(state, meta);
    }
    // cards.md: counted down before any card is given, so a new one keeps 3 rounds.
    const given = lastPlaceCard(countDownRareCards(state), meta);
    const earned = given.events.flatMap((e) =>
      e.kind === "cardEarned" && !state.events.includes(e) ? [e] : [],
    );
    // A lone full hand goes straight to its choice, which waits by itself.
    if (earned.length > 1 || earned.some((e) => !e.fullHand)) {
      const players = earned.map((e) => e.player);
      return {
        ...given,
        heldBack: [
          ...(given.heldBack ?? []),
          { kind: "lastPlaceCards", players },
          heldRound,
        ],
        events: [...given.events, { id: given.nextId, kind: "lastPlaceShown" }],
        nextId: given.nextId + 1,
      };
    }
    // cards.md, Hand rules: the full-hand choice holds back the shop and the round start.
    if (given.pendingCards.length > 0) {
      return { ...given, heldBack: [...(given.heldBack ?? []), heldRound] };
    }
    const started = continueNextRound(given, meta);
    // Nobody can play: refused, so the next press counts down once.
    return started === given ? state : started;
  },
} satisfies ActionHandlers;

export default handlers;
