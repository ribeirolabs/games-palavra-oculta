import { tv } from "tailwind-variants";

// Values from single-screen-cut-in-* and tv-cut-in-guessing. tailwind-merge isn't
// installed, so each look sets its colours once.
export const cutInTab = tv({
  slots: {
    // Under the stage's players slot and its 4 px border.
    root: "pointer-events-none absolute top-1 left-1/2 -translate-x-1/2",
    // Panel widths from C/PlayerPanel/variants.ts: w-110 current, w-80 the others.
    slot: "flex-none",
    // mt-47: the 188 px height of a panel that isn't the current one.
    tab: "mt-47 flex h-16 w-80 items-center justify-center gap-3.5 rounded-b-[14px] pb-1 font-ui text-[32px] font-bold inset-ring-3",
    art: "size-[42px] flex-none",
    key: "rounded-[5px] border border-current px-1.75 text-2xl/8 font-normal opacity-80",
  },
  variants: {
    current: { true: { slot: "w-110" }, false: { slot: "w-80" } },
    look: {
      offer: {
        tab: "pointer-events-auto cursor-pointer bg-linear-to-b from-steel-690 to-steel-850 text-cream-100 inset-ring-steel-375 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
        art: "text-reaction-icon",
      },
      paused: {
        tab: "cursor-default bg-iron-890 text-iron-440 inset-ring-iron-750",
        art: "text-iron-480",
      },
      guessing: {
        tab: "bg-linear-to-b from-steel-485 to-steel-725 text-white inset-ring-steel-200",
        art: "text-white",
      },
    },
  },
  defaultVariants: { current: false, look: "offer" },
});
