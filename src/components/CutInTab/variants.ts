import { tv } from "tailwind-variants";

// Values from pressure-anytime and tv-cut-in-guessing. tailwind-merge isn't
// installed, so each look sets its colours once.
export const cutInTab = tv({
  slots: {
    // Under the stage's players slot and its 4 px border.
    root: "pointer-events-none absolute top-1 left-1/2 -translate-x-1/2",
    // Panel widths from C/PlayerPanel/variants.ts: w-110 current, w-80 the others.
    // pt-47: the 188 px height of a panel that isn't the current one.
    slot: "flex-none pt-47",
    tab: "flex h-14 w-80 items-center justify-center gap-3.5 pb-0.5 font-ui text-[32px] font-bold inset-ring-3 last:rounded-b-[14px]",
    art: "size-10 flex-none",
  },
  variants: {
    current: { true: { slot: "w-110" }, false: { slot: "w-80" } },
    look: {
      offer: {
        tab: "pointer-events-auto cursor-pointer bg-linear-to-b text-cream-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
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
    card: { "cut-in": {}, pressure: {} },
  },
  compoundVariants: [
    {
      look: "offer",
      card: "cut-in",
      className: {
        tab: "from-steel-690 to-steel-850 inset-ring-steel-375",
        art: "text-reaction-icon",
      },
    },
    {
      look: "offer",
      card: "pressure",
      className: {
        tab: "from-rust-605 to-rust-795 inset-ring-rust-350",
        art: "text-rust-85",
      },
    },
  ],
  defaultVariants: { current: false, look: "offer", card: "cut-in" },
});
