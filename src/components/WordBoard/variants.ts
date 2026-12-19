import { tv } from "tailwind-variants";

/** A big tile of the fanned word on the TV, from `tv-round`. */
export const tile = tv({
  slots: {
    root: "relative h-[336px] w-[278px] flex-none rounded-[30px] border-9 bg-linear-to-b shadow-tile outline-3 outline-ink",
    number: "absolute top-3 left-5 font-position text-[46px] leading-[52px]",
    letter:
      "absolute top-[94px] left-0.5 flex h-[132px] w-[126px] items-center justify-center font-letter text-[132px] leading-none font-extrabold",
    strip:
      "absolute top-3 right-3 bottom-3 w-[108px] overflow-hidden rounded-[14px] bg-linear-to-b",
    stripLetter:
      "absolute inset-x-0 bottom-1.5 text-center font-title text-[128px] leading-[124px]",
    star: "absolute bottom-4 left-[18px] size-[46px] fill-prize-480 stroke-prize-480",
    oval: "absolute top-[43px] left-[55px] h-[232px] w-[150px]",
    ovalBack: "",
    caret: "h-[104px] w-1.5 bg-gold-260",
    tab: "absolute -top-0.5 -left-0.5 h-[74px] w-[76px] rounded-br-[30px] text-center font-position text-[46px] leading-[70px] text-advantage-to",
  },
  variants: {
    state: {
      revealed: {
        root: "border-brass-420 from-tile-50 from-60% to-tile-200",
        number: "text-brass-550",
        letter: "text-iron-750",
        strip: "from-tile-60 via-tile-180 via-45% to-tile-455",
        stripLetter: "text-tile-55",
      },
      prize: {
        root: "border-brass-420 from-prize-55 from-55% to-prize-235",
        number: "text-prize-515",
        letter: "text-prize-700",
        strip: "from-prize-85 via-prize-225 via-45% to-prize-480",
        stripLetter: "text-prize-50",
      },
      hidden: {
        root: "overflow-hidden border-brass-420 from-iron-595 to-iron-845",
        tab: "bg-brass-420",
        oval: "fill-iron-740",
        ovalBack: "fill-iron-845",
      },
      // The two purples below appear only in the animations reference
      // (docs/design/animations, the hidden prize tile), not in colors.css.
      hiddenPrize: {
        root: "overflow-hidden border-brass-420 from-prize-480 to-prize-775",
        tab: "bg-brass-420",
        oval: "fill-[#a88bc4] stroke-[#a88bc4]",
        ovalBack: "fill-[#33263f]",
      },
      // A hidden tile the host typed a guess letter on, from `single-screen`.
      typed: {
        root: "overflow-hidden border-gold-260 from-iron-595 to-iron-845",
        letter: "text-gold-260",
        tab: "bg-gold-260",
      },
      // The next hidden tile to type, with the caret.
      caret: {
        root: "overflow-hidden border-gold-260 from-iron-595 to-iron-845",
        tab: "bg-gold-260",
      },
    },
    // A hidden tile the host can click to pick its position.
    pickable: {
      true: {
        root: "block cursor-pointer hover:z-10 hover:border-gold-260 focus-visible:z-10 focus-visible:border-gold-260 focus-visible:outline-6 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
      },
    },
  },
});

/** A flat tile of the word on the host panel, from `host-panel`. */
export const hostTile = tv({
  slots: {
    root: "relative flex h-[112px] w-[104px] flex-none items-center justify-center rounded-[11px] border-3 bg-linear-to-b pt-4 font-letter text-[56px] leading-none font-extrabold",
    number:
      "absolute top-[3px] left-[7px] font-position text-[18px] leading-[22px] font-normal",
    star: "absolute top-[5px] right-1.5 size-5 fill-prize-480 stroke-prize-480",
  },
  variants: {
    hidden: {
      false: {
        root: "border-brass-420 from-tile-50 from-60% to-tile-200 text-iron-750",
        number: "text-brass-610",
      },
      true: {
        root: "border-dashed border-brass-535 from-iron-685 to-iron-845 text-iron-200",
        number: "text-iron-260",
      },
    },
    prize: {
      true: {
        root: "from-prize-55 from-55% to-prize-235 text-prize-700",
        number: "text-prize-515",
      },
    },
    // A hidden tile the host can click to pick its position.
    pickable: {
      true: {
        root: "cursor-pointer hover:border-gold-260 focus-visible:border-gold-260 focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-gold-260",
      },
    },
  },
});

/**
 * A stage tile the round's end turned over, left lifted on the round end,
 * from `tv-round-end` and `tv-round-end-two-rows`. On the tile's wrapper.
 */
export const raised = tv({
  slots: {
    lift: "relative -translate-y-7",
    glow: "rounded-[30px] shadow-glow-gold",
    // "+2" under the tile, on one row
    chip: "absolute top-[374px] left-1.5 flex h-[62px] w-[130px] items-center justify-center font-ui text-[52px] font-bold text-gold-260 text-shadow-gold",
    // "+2" inside the tile, on two rows
    badge:
      "absolute top-[244px] left-4 flex h-[66px] w-[110px] items-center justify-center rounded-2xl bg-gold-890 font-ui text-[52px] font-bold text-gold-260 inset-ring-3 inset-ring-brass-470",
  },
});
