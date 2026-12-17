import { tv } from "tailwind-variants";

// Sizes from the "Mais opções" boards in docs/design/screens/lobby.html.

export const summary = tv({
  base: "flex h-14 cursor-pointer list-none items-center justify-between font-ui text-[22px] font-bold text-gold-260 [&::-webkit-details-marker]:hidden",
});

export const chevron = tv({
  base: "size-6 flex-none transition-transform group-open:rotate-180",
});

export const row = tv({
  base: "flex justify-between font-ui text-[22px] whitespace-nowrap text-cream-145",
  variants: {
    kind: {
      prices: "items-end pb-2",
      streak: "h-15 items-center",
    },
  },
});

export const priceLabel = tv({
  base: "text-[19px] text-cream-300",
});

export const stepValue = tv({
  base: "text-center text-[26px] leading-11 font-bold text-cream-100",
  variants: {
    size: {
      price: "min-w-9",
      streak: "min-w-20",
    },
  },
});

export const stepButton = tv({
  base: "flex size-11 flex-none cursor-pointer items-center justify-center rounded-[10px] border border-ink bg-linear-to-b from-iron-720 to-iron-840 text-cream-145 shadow-button disabled:cursor-not-allowed disabled:from-iron-845 disabled:to-iron-845 disabled:text-iron-595 disabled:shadow-button-disabled",
});
