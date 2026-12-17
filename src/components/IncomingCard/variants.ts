import { tv } from "tailwind-variants";

// Values from docs/design/animations ("Ganha uma carta", "Ganha com a mão cheia").
export const incoming = tv({
  slots: {
    root: "relative size-full",
    veil: "absolute inset-0",
    /** 186×252 at 2.3×: 428×580, centered at x 960. */
    newCard: "absolute top-[240px] left-[746px]",
    /** The design's "Qual carta sai?" block; the reveal's caption sits right of the card. */
    caption: "absolute top-[568px] text-center font-bold text-balance",
    title: "text-[68px]/[80px] text-white",
    line: "text-[38px]/[50px] text-brass-305",
    handCard: "absolute top-[804px]",
    mark: "absolute rounded-full",
  },
  variants: {
    step: {
      reveal: {
        veil: "bg-iron-975/82",
        /** Right of the big card (it ends at x 1174). */
        caption: "left-[1190px] w-[700px]",
      },
      choose: {
        veil: "bg-iron-975/93",
        caption: "left-[1129px] w-[791px]",
      },
    },
    // tailwind-merge isn't installed, so size and place live only here.
    big: {
      /** Centered 8 px in from a hand card's right edge and 6 px below its top. */
      false: { mark: "-top-[26px] -right-[24px] size-16" },
      /** The new card's mark is 1.2× and sits 12 px in, 8 px down. */
      true: { mark: "-top-[30px] -right-[26px] size-[77px]" },
    },
    button: {
      true: {
        mark: "cursor-pointer focus-visible:ring-4 focus-visible:ring-gold-260 focus-visible:outline-none",
      },
    },
  },
  defaultVariants: { big: false, button: false },
});

/** The footer's three hand slots in `tv-round`. */
export const handSlots = [
  "left-[1235px]",
  "left-[1436px]",
  "left-[1637px]",
] as const;
