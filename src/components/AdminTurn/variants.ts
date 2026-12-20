import { tv } from "tailwind-variants";

/** The turn's body, from `host-panel-responsive`: letters beside the guess and the cards, stacked in a narrow center. */
export const turnBody = tv({
  slots: {
    columns:
      "grid grid-cols-[minmax(0,7fr)_minmax(270px,5fr)] gap-x-8 gap-y-5 @max-[680px]:grid-cols-1",
    side: "flex min-w-0 flex-col gap-4",
    sectionHead:
      "mb-2 flex min-h-6.5 flex-wrap items-center justify-between gap-x-3 gap-y-1",
    sectionTitle: "font-title text-[19px]/6 font-medium text-cream-130",
    legend: "flex flex-wrap gap-x-2.5 text-sm/[18px] text-brass-305",
    swatch: "size-3 rounded-[3px] border-2",
    worth: "text-[17px]/5 font-bold text-gold-260",
    guess: "grid grid-cols-2 gap-3 @max-[320px]:grid-cols-1",
    hand: "grid grid-cols-3 gap-2.5 @max-[320px]:grid-cols-2",
    // Clear of the expiry pips, which hang under a rare card.
    card: "flex min-w-0 flex-col gap-[11px]",
    noCards: "text-base/5 text-brass-305",
    hint: "mt-[7px] text-sm/[18px] text-brass-305",
  },
  variants: {
    swatch: {
      correct: { swatch: "border-correct-510 bg-correct-720" },
      wrong: { swatch: "border-wrong-630 bg-wrong-790" },
      banned: { swatch: "border-dashed border-rust-500 bg-iron-895" },
    },
  },
});

/** The old head and buttons, for the moments `AdminMoment` doesn't draw yet. */
export const adminTurn = tv({
  slots: {
    root: "flex w-full flex-col gap-5 pt-4.5 font-ui",
    head: "flex h-24 items-center gap-5",
    title: "truncate font-title text-[42px]/[50px] font-medium text-cream-130",
    subtitle: "truncate text-xl/[25px] text-brass-305",
    button:
      "flex h-13 shrink-0 items-center justify-center gap-2.5 rounded-[10px] border-2 px-3.5 text-xl leading-[1.1] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
  },
  // Colors per state: tailwind-merge isn't installed, so no two classes set the same property.
  variants: {
    disabled: {
      true: {
        // Opacity too, so a disabled header button reads off without its colour.
        button:
          "cursor-default border-iron-800 bg-iron-910 text-iron-440 opacity-60",
      },
      false: {
        button:
          "cursor-pointer border-iron-570 bg-linear-to-b from-iron-740 to-iron-840 text-cream-100 shadow-drop-3",
      },
    },
  },
  defaultVariants: { disabled: false },
});
