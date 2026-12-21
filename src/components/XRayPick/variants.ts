import { tv } from "tailwind-variants";

/**
 * The stage under a dark veil with the word above it, from `tv-x-ray-position`.
 * No z-index, transform, filter or opacity on the root: whatever the caller
 * renders after it, positioned, paints above the veil.
 */
export const stagePick = tv({
  slots: {
    root: "absolute inset-0",
    veil: "absolute inset-0 bg-iron-975/96",
    // The padding is the stage's side margin.
    top: "absolute inset-x-0 top-4 flex h-[280px] items-center justify-center gap-12 px-[100px]",
    // anim-card-play flies it over what the caller draws after the pick.
    // It turns whole, with its ring.
    card: "idle-shown pointer-events-none z-1 flex-none rounded-[24px] ring-4 ring-gold-260 [--idle-depth:840px]",
    text: "flex min-w-0 flex-col gap-1.5",
    headline: "flex items-baseline gap-5",
    name: "min-w-0 truncate font-title text-[84px] leading-[101px] font-medium text-cream-65",
    uses: "shrink-0 font-ui text-[44px] leading-none font-bold whitespace-nowrap text-cream-300",
    question:
      "font-title text-[60px] leading-[72px] font-medium whitespace-nowrap text-gold-260",
    timer:
      "flex items-baseline gap-2.5 font-ui leading-[normal] whitespace-nowrap",
    seconds: "text-[40px] font-bold",
    unit: "text-[26px] text-cream-300",
    // It takes no room, so the block is the same with and without the pill.
    cancel: "ml-5 flex size-0 items-center self-center",
  },
  variants: {
    stopped: {
      true: { seconds: "text-iron-320" },
      false: { seconds: "text-gold-260" },
    },
  },
});
