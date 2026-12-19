import { tv } from "tailwind-variants";

// Values from docs/design/screens/tv-round-end.html, the round-end boards.
// Merging is off: tv's built-in merge drops the theme size `text-stage-line`
// next to a text color. No two classes on a slot set the same property.
export const roundEnd = tv(
  {
    slots: {
      root: "relative flex size-full flex-col items-center overflow-hidden texture-stone",
      // Centered behind the word; size and top per kind.
      light: "absolute left-1/2 -translate-x-1/2",
      glow: "absolute inset-0 bg-radial from-gold-260/30 to-transparent to-42%",
      rays: "absolute inset-0 texture-rays [--rays-fade:25%] [--rays-shade:0]",
      header:
        "relative mt-[30px] flex max-w-[1840px] flex-col items-center text-center",
      round: "font-ui text-stage-line font-bold text-brass-305",
      // No truncate on short titles: it would clip the drop shadow.
      title:
        "max-w-full font-title leading-[109px] font-bold whitespace-nowrap",
      detail: "mt-0.5 font-ui text-stage-line font-bold text-cream-300",
      word: "absolute inset-x-0 flex justify-center",
      row: "absolute inset-x-0 bottom-[108px] flex justify-center",
      pedestals: "flex items-end gap-5",
      up: "flex items-center gap-2 font-ui text-stage-line leading-9 font-bold text-correct-265",
      down: "flex items-center gap-2 font-ui text-stage-line leading-9 font-bold text-brass-305",
      freeCard:
        "flex h-[62px] w-11 items-center justify-center rounded-[9px] border-4 border-gold-260 bg-linear-to-b from-wood-820 to-back-medallion-to shadow-glow-gold-sm",
      bar: "absolute inset-x-0 bottom-0 flex h-[108px] items-center justify-center gap-7.5 border-t-8 border-iron-605 bg-linear-to-b from-iron-805 to-iron-895 font-ui text-stage-line font-bold whitespace-nowrap",
      barNext: "text-gold-260",
      barLast: "text-cream-300",
    },
    variants: {
      // A long name shrinks the title so it keeps one line above the word.
      long: {
        false: { title: "text-[96px]" },
        true: { title: "truncate pb-3 text-[72px]" },
      },
      kind: {
        guessed: {
          light: "top-[-540px] size-[1800px] opacity-30",
          title:
            "bg-linear-to-b from-gold-145 from-12% via-gold-260 via-45% to-gold-510 to-88% bg-clip-text text-transparent drop-shadow-gold",
        },
        completed: {
          light: "top-[-400px] size-[1600px] opacity-15",
          title:
            "bg-linear-to-b from-gold-145 from-12% via-gold-260 via-45% to-gold-510 to-88% bg-clip-text text-transparent drop-shadow-gold",
        },
        nobody: {
          light: "hidden",
          title: "text-cream-130 text-shadow-engraved",
        },
      },
      // The word on two rows (`tv-round-end-two-rows`).
      wrapped: { true: {}, false: {} },
    },
    // The word's top, per kind and rows; merging is off, so one class each.
    compoundVariants: [
      { kind: "guessed", wrapped: false, class: { word: "top-[218px]" } },
      { kind: "guessed", wrapped: true, class: { word: "top-[200px]" } },
      {
        kind: ["completed", "nobody"],
        wrapped: false,
        class: { word: "top-[286px]" },
      },
      // Under the detail line and clear of the pedestal names: design's answer
      {
        kind: ["completed", "nobody"],
        wrapped: true,
        class: { word: "top-[246px]" },
      },
    ],
  },
  { twMerge: false },
);
