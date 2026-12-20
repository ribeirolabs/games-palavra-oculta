import type { PublicPlayer } from "../engine/types";

/** In the order they are drawn. */
const marks = [
  ["curse", "cursed"],
  ["block", "blocked"],
  ["toll", "tolled"],
  ["pressure", "pressured"],
] as const;

/** The cards whose marks go beside the player's name. */
export const marksOf = (player: PublicPlayer) =>
  marks.filter(([, flag]) => player[flag]).map(([card]) => card);
