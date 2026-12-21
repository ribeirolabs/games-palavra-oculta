// Timings of the card details' opening and closing, in seconds. Each has the
// name of its easing in `ease` and `curve`.

type Move = readonly [seconds: number, easing: "out" | "io" | "inn"];

export const OPEN = {
  veil: [0.3, "io"],
  band: [0.4, "out"],
  /** From its place, or with the band when it has none. */
  card: [0.45, "io"],
  rise: [0.4, "out"],
  /** The small card's face starts to fade off the big one. */
  faceAt: 0.08,
} as const satisfies Record<string, Move | number>;

export const CLOSE = {
  veil: [0.2, "io"],
  band: [0.22, "inn"],
  /** To its place, or with the band when it is gone. */
  card: [0.32, "io"],
  drop: [0.25, "inn"],
  /** The small card's face starts to come back. */
  faceAt: 0.16,
} as const satisfies Record<string, Move | number>;

/**
 * Jogar, from the same frame as the played card's own scene. A card that stays
 * in the hand lands in its lifted place, and one with no scene drops as in CLOSE.
 */
export const PLAY = {
  veil: [0.3, "io"],
  band: CLOSE.band,
  land: CLOSE.card,
  drop: CLOSE.drop,
  faceAt: 0.12,
} as const satisfies Record<string, Move | number>;
/** Its icon leaves then, and all after it in anim-played-card is this much later. */
export const LANDED_AT = PLAY.land[0];

/** The small card's face comes or goes. */
export const FACE = 0.12;
