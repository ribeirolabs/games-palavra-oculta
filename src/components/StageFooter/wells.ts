import type { PublicCard, PublicPlayer } from "../../engine/types";

/** The played cards that wait in a player's hand until the turn ends. */
export interface Waiting {
  double: PublicPlayer["waitingDouble"];
  /** Tudo ou nada. */
  bet: PublicPlayer["waitingAllOrNothing"];
}

export const noWaiting: Waiting = { double: null, bet: null };

export const waitingOf = (player: PublicPlayer | undefined): Waiting =>
  player
    ? { double: player.waitingDouble, bet: player.waitingAllOrNothing }
    : noWaiting;

/** A card in a player's hand: its index, or a played one that waits there: the Double or the bet. */
export type HandPlace = number | "waiting" | "bet";

/** The waiting cards as cards: the view keeps only their slots and what they do. */
export const waitingCard: PublicCard = {
  faceDown: false,
  card: "double",
  roundsLeft: null,
};
export const betCard: PublicCard = {
  faceDown: false,
  card: "all-or-nothing",
  roundsLeft: null,
};

/** The wells the waiting cards keep, from left to right. */
const slotsOf = ({ double, bet }: Waiting) =>
  [double, bet].flatMap((card) => card?.slot ?? []).sort((a, b) => a - b);

/** What goes in a hand's well: a waiting card keeps its own, held cards fill the others in order. */
export function placeAt(well: number, waiting: Waiting): HandPlace {
  if (well === waiting.double?.slot) return "waiting";
  if (well === waiting.bet?.slot) return "bet";
  return well - slotsOf(waiting).filter((slot) => slot < well).length;
}

/** The well a held card is in: `placeAt` the other way around. */
export const wellOf = (index: number, waiting: Waiting) =>
  slotsOf(waiting).reduce(
    (well, slot) => (slot <= well ? well + 1 : well),
    index,
  );

export type Places = 3 | 4 | 5;

/**
 * How many places the hand shows: three, or more when the cards don't fit,
 * since a waiting card no longer counts toward the hand's limit of three. One
 * can also wait past the cards still held.
 */
export function placesOf(held: number, waiting: Waiting): Places {
  const slots = slotsOf(waiting);
  if (slots.length === 0) return 3;
  const past = slots.map((slot) => slot + 1);
  return Math.min(5, Math.max(3, held + slots.length, ...past)) as Places;
}
