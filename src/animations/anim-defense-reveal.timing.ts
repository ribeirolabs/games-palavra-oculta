import { config } from "../engine/config";

// Timings of anim-defense-reveal, in seconds. The countdown waits for
// `config.defenseRevealSeconds`, so what the wait covers comes from there.
// Easings and moves are the ones the owner picked on the test page ("Tremble").

export const {
  arrive: ARRIVE,
  suspense: SUSPENSE,
  edge: EDGE,
} = config.defenseRevealSeconds;

export const easing = {
  out: "cubic-bezier(0.2, 0.8, 0.3, 1)",
  io: "cubic-bezier(0.6, 0, 0.3, 1)",
  inn: "cubic-bezier(0.6, 0, 0.9, 0.5)",
  back: "cubic-bezier(0.3, 1.7, 0.5, 1)",
};

// From the pick: the list closes and the defenses leave their tray.

/** The picked row lights up. */
export const PICKED = 0.12;
/** The other rows leave, one after the other. */
export const LEAVE_AT = 0.08;
export const LEAVE_STEP = 0.03;
export const LEAVE = 0.25;
/** Then the picked row. */
export const ROW_OUT_AT = 0.2;
/** The defenses fly, so the first one lands at `ARRIVE`. */
export const FLY = 0.45;
export const FLY_AT = ARRIVE - FLY;
export const FLY_STEP = 0.04;
/** An open one's caption comes in, from its card leaving. */
export const OPEN_CAPTION_AT = 0.33;
/** The attack takes its place, and the names come in. */
export const NAME_AT = 0.25;
export const NAME = 0.35;

// From a card's turn.

/** The whole turn, which passes its edge at `EDGE`. */
export const TURN = 0.32;
export const SWELL = 0.12;
export const SHRINK = 0.26;
export const FLASH_AT = 0.02;
export const FLASH = 0.09;
export const FLASH_OUT = 0.26;
export const GLOW = 0.12;
export const GLOW_OUT_AT = 0.14;
export const GLOW_OUT = 0.4;
export const CAPTION_AT = 0.28;
export const CAPTION = 0.3;

/** From the end of the wait: the ring and "vai se defender?" come in. */
export const OPEN = 0.32;

/** The shake: harder and harder, one step every 0.034 s, in px of the 1920 board. */
export function tremble(
  seconds: number,
): { x: number; y: number; r: number }[] {
  const steps = Math.round(seconds / 0.034);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) ** 1.6 * 8 + 0.6;
    const side = i % 2 ? 1 : -1;
    return {
      x: side * a * (0.7 + 0.3 * Math.sin(i * 2.3)),
      y: a * 0.5 * Math.sin(i * 1.9),
      r: side * a * 0.22 * Math.cos(i * 0.9),
    };
  });
}
