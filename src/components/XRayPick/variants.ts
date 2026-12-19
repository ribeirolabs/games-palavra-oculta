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
    card: "flex-none rounded-[24px] ring-4 ring-gold-260",
    text: "flex min-w-0 flex-col gap-1.5",
    headline: "flex items-baseline gap-5",
    name: "min-w-0 truncate font-title text-[84px] leading-[101px] font-medium text-cream-65",
    uses: "shrink-0 font-ui text-[44px] leading-none font-bold whitespace-nowrap text-cream-300",
    question:
      "font-title text-[60px] leading-[72px] font-medium whitespace-nowrap text-gold-260",
    timer:
      "flex items-baseline gap-2.5 font-ui leading-[normal] whitespace-nowrap",
    seconds: "text-[40px] font-bold",
    unit: "text-[26px]",
  },
  variants: {
    stopped: {
      true: { timer: "text-iron-320" },
      false: { seconds: "text-gold-260", unit: "text-cream-300" },
    },
  },
});

/** The admin's 1000×636 center under its line, from `host-panel-x-ray-position`. */
export const adminPick = tv({
  slots: {
    root: "relative h-[636px] w-[1000px] font-ui",
    head: "absolute inset-x-0 top-4.5",
    hint: "truncate text-xl/[25px]",
    card: "absolute top-[190px] left-0 flex w-[186px] flex-col items-center gap-3.5",
    owner: "max-w-full truncate text-xl/[25px] text-brass-305",
    body: "absolute top-[190px] left-[240px] w-[760px]",
  },
  variants: {
    paused: {
      true: { hint: "text-iron-440" },
      false: { hint: "text-brass-305" },
    },
  },
});
