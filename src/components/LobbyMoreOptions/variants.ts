import { tv } from "tailwind-variants";

// Sizes from the "Mais opções" boards in docs/design/screens/lobby.html.

export const summary = tv({
  base: "flex h-14 cursor-pointer list-none items-center justify-between font-ui text-[22px] font-bold text-gold-260 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260 [&::-webkit-details-marker]:hidden",
});

// On the path, not the svg: a turning box sticks out of the panel's row.
export const chevron = tv({
  base: "origin-center transition-transform group-open:rotate-180",
});

export const row = tv({
  slots: {
    base: "flex gap-4 py-1.5 font-ui text-[22px] text-cream-145",
    label: "flex min-h-12 items-center leading-6.5",
    controls: "flex min-h-12 min-w-min flex-1 items-center justify-end",
  },
  variants: {
    kind: {
      prices: { base: "items-end @max-[780px]:items-center" },
      plain: { base: "items-start" },
    },
  },
});

/** Four in a row, or two by two: never three and one. */
// The 780px switch, here and in row, needs an ancestor @container: the panel.
export const prices = tv({
  base: "grid grid-cols-[repeat(4,auto)] gap-x-3.5 gap-y-2 @max-[780px]:grid-cols-[repeat(2,auto)]",
});

export const priceLabel = tv({
  base: "text-center text-[19px]/[26px] text-cream-300",
});

export const stepper = tv({
  slots: {
    base: "flex items-center",
    value: "text-center font-bold text-cream-100",
    button:
      "flex flex-none cursor-pointer items-center justify-center rounded-[10px] border border-ink bg-linear-to-b from-iron-720 to-iron-840 text-cream-145 shadow-button disabled:cursor-not-allowed disabled:opacity-35",
  },
  variants: {
    size: {
      price: {
        base: "gap-1",
        value: "min-w-9 text-[26px] leading-11",
        button: "size-11",
      },
      // The plain stepper of lobby-responsive-full.html, as in LobbySettings.
      count: {
        base: "gap-2",
        value: "min-w-[50px] text-[28px] leading-12",
        button: "size-12",
      },
    },
  },
});
