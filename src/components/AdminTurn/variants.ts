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
    // On the right, on its second line too.
    legend: "ml-auto flex flex-wrap gap-x-2.5 text-sm/[18px] text-brass-305",
    swatch: "size-3 rounded-[3px] border-2",
    // Beside the title when the legend drops.
    letterWorth:
      "mr-auto flex items-center gap-1.5 text-[15px]/5 text-brass-305",
    worth: "flex items-center gap-1.5 text-[17px]/5 font-bold text-gold-260",
    guess: "grid grid-cols-2 gap-3 @max-[320px]:grid-cols-1",
    hand: "grid @max-[320px]:grid-cols-2",
    // Clear of the expiry pips, which hang under a rare card.
    card: "flex min-w-0 flex-col gap-[11px]",
    // A played card, 8 px up.
    waiting:
      "relative -top-2 transition-[filter] duration-400 motion-reduce:transition-none",
    badge: "absolute -top-2.5 -right-2",
    noCards: "text-base/5 text-brass-305",
    hint: "mt-[7px] text-sm/[18px] text-brass-305",
  },
  variants: {
    // all-or-nothing-closed: a bet that counts for nothing goes grey in its place.
    closed: { true: { waiting: "brightness-70 saturate-30" } },
    // Room for the lifted card and its badge.
    raised: { true: { hand: "mt-3.5" } },
    places: {
      3: { hand: "grid-cols-3 gap-2.5" },
      // From `host-panel-double-full-hand`: smaller buttons under the cards
      // too, where "Vale normal" can take two lines.
      4: {
        hand: "grid-cols-4 gap-2 [&>*>:nth-child(2)]:px-0.5 [&>*>:nth-child(2)]:text-[14px] [&>*>:nth-child(2)]:leading-none [&>*>:nth-child(2)]:whitespace-normal",
      },
      // The same, a size smaller, and on two rows where a name wouldn't fit.
      5: {
        hand: "grid-cols-5 gap-x-1.5 gap-y-5 @max-[360px]:grid-cols-3 [&>*>:nth-child(2)]:px-0 [&>*>:nth-child(2)]:text-[13px] [&>*>:nth-child(2)]:leading-none [&>*>:nth-child(2)]:whitespace-normal",
      },
    },
    swatch: {
      correct: { swatch: "border-correct-510 bg-correct-720" },
      wrong: { swatch: "border-wrong-630 bg-wrong-790" },
      banned: { swatch: "border-dashed border-rust-500 bg-iron-895" },
    },
  },
});

/** Why Tudo ou nada is closed: the texts lie over each other, and one shows at a time. */
export const closedReason = tv({
  slots: {
    root: "grid font-ui text-brass-305",
    text: "col-start-1 row-start-1 transition-[opacity,visibility] duration-200",
  },
  variants: {
    place: {
      under: {
        root: "justify-items-center text-center text-[13px]/4 text-balance",
      },
      beside: {
        root: "justify-items-end text-right text-lg/5.5 whitespace-nowrap",
      },
    },
    shown: { true: {}, false: { text: "invisible opacity-0" } },
  },
  defaultVariants: { place: "under", shown: false },
});
