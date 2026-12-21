import { tv } from "tailwind-variants";

import { isPaused, timeLeft } from "../../engine/timer";
import type { PublicTimer } from "../../engine/types";

export type RingSize = "lg" | "md" | "sm" | "xs";
export type RingTone = "gold" | "red" | "grey";

/** From docs/design, in svg units: 1 unit is 1 px, except in `xs`, which scales. Its dark edge hangs outside the box. */
export const geometry: Record<
  RingSize,
  { box: number; outer: number; ring: number; width: number; face: number }
> = {
  lg: { box: 416, outer: 208, ring: 182, width: 28, face: 160 },
  md: { box: 250, outer: 125, ring: 99, width: 28, face: 77 },
  sm: { box: 120, outer: 60, ring: 50.5, width: 11, face: 42 },
  xs: { box: 92, outer: 49, ring: 42, width: 8, face: 38 },
};

// tailwind-merge isn't installed, so no two variants set the same property on a slot.
const board = ["lg", "md", "sm"] as const;

export const ring = tv({
  slots: {
    root: "relative shrink-0",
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
        root: "size-104",
        track: "stroke-wood-810",
        number: "font-letter text-[255px] font-extrabold text-shadow-drop-5",
      },
      md: {
        root: "size-62.5",
        track: "stroke-wood-810",
        number: "font-letter text-[147px] font-extrabold text-shadow-drop-5",
      },
      sm: {
        root: "size-30",
        track: "stroke-wood-810",
        number: "font-ui text-[56px] font-bold",
      },
      // The admin panel's timer keeps its iron face in every tone; its number is white, or brass when `quiet`.
      xs: {
        root: "size-[var(--ring,66px)]",
        track: "stroke-back-medallion-from",
        face: "fill-iron-895",
        number: "font-ui text-[length:calc(var(--ring,66px)*0.44)] font-bold",
      },
    },
    quiet: { true: {}, false: {} },
  },
  compoundVariants: [
    { size: "xs", quiet: false, className: { number: "text-white" } },
    { size: "xs", quiet: true, className: { number: "text-brass-305" } },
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
  defaultVariants: { quiet: false },
});

/** `now` can be a tick older than a timer that just resumed: it never has more left than it started with. */
export const msLeft = (timer: PublicTimer, now: number): number =>
  Math.min(timer.remainingMs, timeLeft(timer, now));

/** Gold, red at `warnSeconds` or fewer, grey while paused. */
export function ringTone(
  timer: PublicTimer,
  now: number,
  warnSeconds = 4,
): RingTone {
  if (isPaused(timer, now)) return "grey";
  return Math.ceil(msLeft(timer, now) / 1000) <= warnSeconds ? "red" : "gold";
}
