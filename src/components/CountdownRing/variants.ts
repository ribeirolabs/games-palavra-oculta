import { tv } from "tailwind-variants";

import { timeLeft } from "../../engine/timer";
import type { PublicTimer } from "../../engine/types";

export type RingSize = "lg" | "md" | "sm" | "xs";
export type RingTone = "gold" | "red" | "grey";

/** From docs/design, in svg units (1 unit = 1 px). */
export const geometry: Record<
  RingSize,
  { outer: number; ring: number; width: number; face: number }
> = {
  lg: { outer: 208, ring: 182, width: 28, face: 160 },
  md: { outer: 125, ring: 99, width: 28, face: 77 },
  sm: { outer: 60, ring: 50.5, width: 11, face: 42 },
  xs: { outer: 49, ring: 42, width: 8, face: 38 },
};

// tailwind-merge isn't installed, so no two variants set the same property on a slot.
const board = ["lg", "md", "sm"] as const;

export const ring = tv({
  slots: {
    outer: "fill-ink",
    track: "",
    arc: "",
    face: "",
    number: "leading-none",
  },
  variants: {
    tone: {
      gold: { arc: "stroke-gold-260" },
      red: { arc: "stroke-wrong-375" },
      grey: { arc: "stroke-iron-480" },
    },
    size: {
      lg: {
        track: "stroke-wood-810",
        number: "font-letter text-[255px] font-extrabold text-shadow-drop-5",
      },
      md: {
        track: "stroke-wood-810",
        number: "font-letter text-[147px] font-extrabold text-shadow-drop-5",
      },
      sm: {
        track: "stroke-wood-810",
        number: "font-ui text-[56px] font-bold",
      },
      // The admin panel's timer keeps its iron face and white number in every tone.
      xs: {
        track: "stroke-back-medallion-from",
        face: "fill-iron-895",
        number: "font-ui text-[40px] font-bold text-white",
      },
    },
  },
  compoundVariants: [
    {
      size: [...board],
      tone: "gold",
      className: { face: "fill-wood-855", number: "text-cream-80" },
    },
    {
      size: [...board],
      tone: "red",
      className: { face: "fill-rust-870", number: "text-white" },
    },
    {
      size: [...board],
      tone: "grey",
      className: { face: "fill-wood-855", number: "text-cream-300" },
    },
  ],
});

/** Gold, red at `warnSeconds` or fewer, grey while paused. */
export function ringTone(
  timer: PublicTimer,
  now: number,
  warnSeconds = 4,
): RingTone {
  if (timer.endsAt === null) return "grey";
  return Math.ceil(timeLeft(timer, now) / 1000) <= warnSeconds ? "red" : "gold";
}
