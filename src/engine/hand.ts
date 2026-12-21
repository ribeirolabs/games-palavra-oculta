import { config } from "./config";
import { isDefense } from "./deck";
import type {
  CardId,
  CardSource,
  GameState,
  HeldCard,
  PlayerId,
} from "./types";

/** Defenses come in face down; rare cards start counting down. */
export function toHeldCard(card: CardId): HeldCard {
  return {
    card,
    faceUp: !isDefense(card),
    roundsLeft: (config.rarity.rare as readonly CardId[]).includes(card)
      ? config.rareExpiryRounds
      : null,
  };
}

/** Hand plus waiting cards: a draw never duplicates one that isn't a defense. */
export function cardsOf(state: GameState, player: PlayerId): CardId[] {
  const hand = state.players.find((p) => p.id === player)?.hand ?? [];
  return [
    ...hand.map((h) => h.card),
    ...state.pendingCards.filter((p) => p.player === player).map((p) => p.card),
  ];
}

/**
 * Puts an earned card into the hand, or makes it wait: a streak or prize card until
 * the host continues (`isHeldCard`), any card when the hand is full or
 * another card already waits (so order is kept). The event's `fullHand` says
 * the card waits.
 */
export function giveCard(
  state: GameState,
  player: PlayerId,
  card: CardId,
  source: CardSource,
): GameState {
  const owner = state.players.find((p) => p.id === player);
  if (!owner || (!isDefense(card) && cardsOf(state, player).includes(card)))
    return state;

  const fullHand =
    source === "streak" ||
    source === "prize" ||
    owner.hand.length >= config.handSize ||
    state.pendingCards.some((p) => p.player === player);

  let nextId = state.nextId;
  const next: GameState = fullHand
    ? {
        ...state,
        pendingCards: [
          ...state.pendingCards,
          { id: nextId++, player, card, source },
        ],
      }
    : {
        ...state,
        players: state.players.map((p) =>
          p.id === player ? { ...p, hand: [...p.hand, toHeldCard(card)] } : p,
        ),
      };

  return {
    ...next,
    events: [
      ...state.events,
      { id: nextId++, kind: "cardEarned", player, card, source, fullHand },
    ],
    nextId,
  };
}
