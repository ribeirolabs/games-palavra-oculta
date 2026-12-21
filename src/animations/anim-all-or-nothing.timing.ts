// Timings of anim-all-or-nothing, in seconds, and the played card's path.

/** Played: the card goes to "Palavra vale" and back to its lifted place, in one move. */
export const LOOP = 1.12;
/** "Palavra vale" counts up once the card is off it, large while it runs. */
export const COUNT_AT = 0.9;
export const GROW = 0.2;
export const SHRINK_AT = 1.4;
export const SHRINK = 0.3;
export const PLAYED = SHRINK_AT + SHRINK;

/** A card's centre in canvas px, and its size beside a 186 px wide one. */
export interface Spot {
  x: number;
  y: number;
  s: number;
}

/** How far the path bows from the straight line, in canvas px. */
export const ARC = 30;
/** The card's size as it reaches the number, and pressed on it. */
const NEAR = 0.62;
const PRESS = 0.58;
/** The part of the time that each end takes to pick up speed, or lose it. */
const RAMP = 0.2;

/** Steady in the middle and soft at both ends. */
const steady = (p: number): number =>
  p > 0.5
    ? 1 - steady(1 - p)
    : p < RAMP
      ? p ** 2 / (2 * RAMP * (1 - RAMP))
      : (p - RAMP / 2) / (1 - RAMP);

/**
 * Where the played card is at `p`, 0 to 1, of its way from `from` to the
 * number and back to `lift`. It goes once around a thin oval, so it is still
 * moving across the number while it turns back there: it never stops.
 */
export function loopAt(
  p: number,
  from: Spot,
  number: { x: number; y: number },
  lift: Spot,
): Spot {
  const angle = 2 * Math.PI * steady(p);
  const end = angle < Math.PI ? from : lift;
  const near = (1 - Math.cos(angle)) / 2;
  const dx = number.x - end.x;
  const dy = number.y - end.y;
  // The side of the way there that is up, so it leaves its place upwards.
  const bow =
    ((dx < 0 ? 1 : -1) * ARC * Math.sin(angle)) / (Math.hypot(dx, dy) || 1);
  // It never grows on the way there: in five places it is already smaller.
  const size = Math.min(end.s, NEAR);
  return {
    x: end.x + dx * near - dy * bow,
    y: end.y + dy * near + dx * bow,
    // The press is only felt right on the number.
    s: (end.s + (size - end.s) * near) * (1 - (1 - PRESS / NEAR) * near ** 8),
  };
}
