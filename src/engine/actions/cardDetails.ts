import { waitingAllOrNothing } from "../cards/all-or-nothing";
import { waitingDouble } from "../cards/double";
import { toHeldCard } from "../hand";
import { setPauseReason } from "../timer";
import type {
  ActionHandlers,
  CardDetails,
  GameState,
  HeldCard,
  PlayerId,
} from "../types";

/** The card details point at, with its owner, or `null` when it is gone. */
export function detailsCard(
  state: GameState,
  details: CardDetails,
): { owner: PlayerId; card: HeldCard } | null {
  if (details.kind === "pending") {
    const pending = state.pendingCards.find((p) => p.id === details.id);
    // toHeldCard: a waiting defense is face down, as it is in the hand.
    return pending
      ? { owner: pending.player, card: toHeldCard(pending.card) }
      : null;
  }
  if (details.kind === "attack") {
    // Face up: an attack is never a defense.
    const { phase } = state;
    if (phase.kind === "choosingTarget") {
      const { player, card, roundsLeft } = phase.play;
      return {
        owner: player,
        card: { card, faceUp: true, roundsLeft: roundsLeft ?? null },
      };
    }
    if (phase.kind === "reaction" || phase.kind === "choosingRedirectTarget") {
      const { from, card, roundsLeft } = phase.attack;
      return {
        owner: from,
        card: { card, faceUp: true, roundsLeft: roundsLeft ?? null },
      };
    }
    return null;
  }
  if (details.kind === "waiting") {
    const bet = details.card === "all-or-nothing";
    const waiting = bet
      ? waitingAllOrNothing(state, details.owner)
      : waitingDouble(state, details.owner);
    return waiting
      ? {
          owner: details.owner,
          // Played, so it no longer expires as a held rare card does.
          card: {
            ...toHeldCard(bet ? "all-or-nothing" : "double"),
            roundsLeft: null,
          },
        }
      : null;
  }
  const { owner, index } = details;
  const card = Number.isInteger(index)
    ? state.players.find((p) => p.id === owner)?.hand[index]
    : undefined;
  return card ? { owner, card } : null;
}

/** One key per card position; a hand card with no `kind` is a hand card. */
function detailsKey(details: CardDetails): string {
  if (details.kind === "pending") return `pending:${details.id}`;
  if (details.kind === "attack") return "attack";
  if (details.kind === "waiting")
    return `waiting:${details.owner}:${details.card ?? "double"}`;
  return `hand:${details.owner}:${details.index}`;
}

/**
 * screens.md, Card details: any card on screen opens its details, which hold
 * every timer until the host closes them. Opening another card switches to
 * it. Only where the card is gets stored, so a face-down defense stays
 * unnamed.
 */
export default {
  openCardDetails(state, { details, now }) {
    // Decision 111: no card opens while X-Ray's position is picked.
    if (state.phase.kind === "choosingPosition") return state;
    if (!detailsCard(state, details)) return state;
    const open = state.cardDetails;
    if (open && detailsKey(open) === detailsKey(details)) return state;
    const stored: CardDetails =
      details.kind === "pending" ||
      details.kind === "attack" ||
      details.kind === "waiting"
        ? details
        : { kind: "hand", owner: details.owner, index: details.index };
    return setPauseReason(
      { ...state, cardDetails: stored },
      "cardDetails",
      true,
      now,
    );
  },

  closeCardDetails(state, { now }) {
    if (!state.cardDetails) return state;
    return setPauseReason(
      { ...state, cardDetails: null },
      "cardDetails",
      false,
      now,
    );
  },
} satisfies ActionHandlers;
