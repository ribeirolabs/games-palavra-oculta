import { tv } from "tailwind-variants";

/** The dark well holding option buttons. */
export const segmentGroup = tv({
  base: "flex h-12 gap-1 rounded-[11px] border border-ink bg-iron-910 p-[3px] shadow-well-md",
});

export const segment = tv({
  base: "h-10 cursor-pointer rounded-lg font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
  variants: {
    selected: {
      true: "bg-linear-to-b from-gold-260 to-gold-470 text-wood-900 shadow-lift",
      false: "bg-transparent text-brass-305",
    },
    size: {
      sm: "px-3.5 text-[19px]",
      md: "px-4.5 text-[19px]",
      lg: "px-5.5 text-[19px]",
      /** The whole width: the first option takes its own, the others share the rest. */
      fill: "flex-1 px-3 text-[17px] first:flex-none",
    },
  },
  defaultVariants: { selected: false, size: "md" },
});
