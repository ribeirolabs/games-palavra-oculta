import type { PublicView } from "./types";

/**
 * What a called letter earns on each of its positions, while the turn player's
 * Doubles raise it. `undefined` without one, and under a Curse: the next
 * correct letter earns nothing.
 */
export function letterWorth({ players, turn }: PublicView): number | undefined {
  const player = players.find(({ id }) => id === turn?.player);
  return player?.cursed ? undefined : player?.waitingDouble?.times;
}

/** screens.md, Points on closed tiles: what the word shows of it now. */
export const closedTilePoints = (view: PublicView): number | undefined =>
  view.phase.kind === "cutInGuess" || view.phase.kind === "choosingPosition"
    ? undefined
    : letterWorth(view);
