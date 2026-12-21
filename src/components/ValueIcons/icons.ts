import type { PublicView } from "../../engine/types";

/** What an open Tudo ou nada multiplies the word by. */
export const BET_TIMES = 3;

/** A played card that changes what the word is worth. `place` is its place in the hand. */
export type ValueIcon =
  { place: "waiting"; times: number } | { place: "bet"; closed: boolean };

/**
 * The turn player's played cards, in the order played: all their Doubles
 * count as one, in the first one's place. None during a Cut In guess, when the
 * value is the cutter's.
 */
export function valueIconsOf(view: PublicView): ValueIcon[] {
  const player = view.players.find((p) => p.id === view.turn?.player);
  if (!player || view.phase.kind === "cutInGuess") return [];
  const { waitingDouble, waitingAllOrNothing } = player;
  const played = view.effects.filter((e) => e.on === player.id);
  return [...new Set(played.map((e) => e.card))].flatMap((card): ValueIcon[] =>
    card === "double" && waitingDouble
      ? [{ place: "waiting", times: waitingDouble.times }]
      : card === "all-or-nothing" && waitingAllOrNothing
        ? [{ place: "bet", closed: waitingAllOrNothing.closed }]
        : [],
  );
}
