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
  if (details.kind === "pending" || details.kind === "attack") return null;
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
    if (!detailsCard(state, details)) return state;
    const open = state.cardDetails;
    if (open && detailsKey(open) === detailsKey(details)) return state;
    const stored: CardDetails =
      details.kind === "pending" || details.kind === "attack"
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
