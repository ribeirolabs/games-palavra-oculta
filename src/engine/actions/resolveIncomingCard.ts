import { config } from "../config";
import { isDefense } from "../deck";
import { lastPlaceHold } from "../getting/last-place";
import { toHeldCard } from "../hand";
import type { ActionHandlers } from "../types";
import { isHeldCard } from "../view";

/**
 * The full-hand choice: give up the waiting card (`'new'`), swap it for the
 * card at `discard`, or keep it in the empty slot (`hand.length`) once the
 * hand has room.
 */
export default {
  resolveIncomingCard(state, { pending, discard }) {
    // The details band covers the screen; the host closes it first.
    if (state.cardDetails !== null) return state;
    // getting-cards.md, Last place: the tied cards are seen first.
    if (lastPlaceHold(state)) return state;
    const card = state.pendingCards.find((p) => p.id === pending);
    if (!card) return state;
    // getting-cards.md: a held card (room in the hand) is only kept, on Continuar.
    if (
      isHeldCard(card, state.players) &&
      discard !== state.players.find((p) => p.id === card.player)?.hand.length
    )
      return state;
    const pendingCards = state.pendingCards.filter((p) => p !== card);
    const resolved = {
      ...state,
      pendingCards,
      events: [
        ...state.events,
        {
          id: state.nextId,
          kind: "incomingCardResolved" as const,
          pending,
          discard,
        },
      ],
      nextId: state.nextId + 1,
    };
    if (discard === "new") return resolved;

    const owner = state.players.find((p) => p.id === card.player);
    if (!owner || !Number.isInteger(discard) || discard < 0) return state;
    const roomLeft = owner.hand.length < config.handSize;
    if (discard > owner.hand.length) return state;
    if (discard === owner.hand.length && !roomLeft) return state;
    // No two copies of a card that isn't a defense: refuse unless the copy is
    // the card swapped out.
    if (
      !isDefense(card.card) &&
      owner.hand.some((h, i) => i !== discard && h.card === card.card)
    )
      return state;

    const hand = [...owner.hand];
    hand[discard] = toHeldCard(card.card);
    return {
      ...resolved,
      players: state.players.map((p) => (p === owner ? { ...p, hand } : p)),
    };
  },
} satisfies ActionHandlers;
