import type { PublicCard, PublicPlayer } from "../../engine/types";

export type WaitingDouble = PublicPlayer["waitingDouble"];

/** A card in a player's hand: its index, or the played Double that waits there. */
export type HandPlace = number | "waiting";

/** The waiting Double as a card: the view keeps only its slot and its "×2". */
export const waitingCard: PublicCard = {
  faceDown: false,
  card: "double",
  roundsLeft: null,
};

/** What goes in a hand's well: the waiting Double keeps its own, held cards fill the others in order. */
export function placeAt(well: number, waiting: WaitingDouble): HandPlace {
  if (well === waiting?.slot) return "waiting";
  return waiting && well > waiting.slot ? well - 1 : well;
}

/** The well a held card is in: `placeAt` the other way around. */
export const wellOf = (index: number, waiting: WaitingDouble) =>
  waiting && index >= waiting.slot ? index + 1 : index;

/**
 * How many places the hand shows: three, or a fourth when three held cards sit
 * beside an active Double, which no longer counts toward the hand's limit, or
 * when the Double waits in the fourth: played after a bet from the third.
 */
export const placesOf = (held: number, waiting: WaitingDouble): 3 | 4 =>
  waiting && (held > 2 || waiting.slot > 2) ? 4 : 3;
