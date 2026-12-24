import { tv } from "tailwind-variants";

/** "+2" on a stage tile. */
const points =
  "absolute flex h-[66px] w-[110px] items-center justify-center rounded-2xl bg-gold-890 font-ui text-[52px] font-bold text-gold-260 inset-ring-3 inset-ring-brass-470";

/** A big tile of the fanned word on the TV, from `tv-round`. */
export const tile = tv({
  slots: {
    root: "relative h-[336px] w-[278px] flex-none",
    // All the tile draws, and all that moves at rest: scenes move and measure the root.
    face: "absolute inset-0 rounded-[30px] border-9 bg-linear-to-b shadow-tile outline-3 outline-ink",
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
    tab: "absolute -top-0.5 -left-0.5 h-[74px] w-[76px] rounded-br-[30px] text-center font-position",
    // Where the round's end leaves it, `raised().badge`, from inside the border.
    // anim-letter's BADGE is its middle and text size: change both together.
    points: `top-[235px] left-[7px] ${points}`,
    // The button around a pickable tile. It stays put while the tile lifts, so
    // the pointer never falls off the lower edge; positioned, so the tile it
    // overlaps doesn't take the pointer there.
    button: "group/pick relative block cursor-pointer outline-none",
  },
  variants: {
    state: {
      revealed: {
        face: "border-brass-420 from-tile-50 from-60% to-tile-200",
        number: "text-brass-550",
        letter: "text-iron-750",
        strip: "from-tile-60 via-tile-180 via-45% to-tile-455",
        stripLetter: "text-tile-55",
      },
      prize: {
        face: "border-brass-420 from-prize-55 from-55% to-prize-235",
        number: "text-prize-515",
        letter: "text-prize-700",
        strip: "from-prize-85 via-prize-225 via-45% to-prize-480",
        stripLetter: "text-prize-50",
      },
      hidden: {
        face: "idle-tile overflow-hidden border-brass-420 from-iron-595 to-iron-845",
        oval: "fill-iron-740",
        ovalBack: "fill-iron-845",
      },
      // The two purples below are the hidden prize tile's, from the animations
      // reference and `single-screen-x-ray-position-wrapped`, not in colors.css.
      hiddenPrize: {
        face: "idle-tile overflow-hidden border-brass-420 from-prize-480 to-prize-775",
        oval: "fill-[#a88bc4] stroke-[#a88bc4]",
        ovalBack: "fill-[#33263f]",
      },
      // A hidden tile the host typed a guess letter on, from `single-screen`.
      typed: {
        face: "idle-tile overflow-hidden border-gold-260 from-iron-595 to-iron-845",
        letter: "text-gold-260",
      },
      // The next hidden tile to type, with the caret.
      caret: {
        face: "idle-tile overflow-hidden border-gold-260 from-iron-595 to-iron-845",
      },
    },
    // A hidden tile the host can click to pick its position, from
    // `single-screen-x-ray-position`.
    pickable: {
      true: {
        root: "group-hover/pick:z-10 group-hover/pick:-translate-y-[30px] group-focus-visible/pick:z-10 group-focus-visible/pick:-translate-y-[30px]",
        face: "group-hover/pick:border-gold-260 group-focus-visible/pick:border-gold-260",
      },
      false: {},
    },
  },
  // The tab's type and colors per look: tailwind-merge isn't installed, so no
  // two classes set the same property.
  compoundVariants: [
    {
      pickable: false,
      class: { tab: "text-[46px] leading-[70px] text-advantage-to" },
    },
    {
      pickable: false,
      state: ["hidden", "hiddenPrize"],
      class: { tab: "bg-brass-420" },
    },
    {
      pickable: false,
      state: ["typed", "caret"],
      class: { tab: "bg-gold-260" },
    },
    {
      pickable: true,
      state: ["hidden", "hiddenPrize"],
      class: {
        tab: "bg-linear-to-b from-gold-260 to-gold-465 text-[50px] leading-[70px] text-wood-900",
      },
    },
  ],
  defaultVariants: { pickable: false },
});

/** Darkens a tile that can't be picked. A filter, not opacity: the tiles overlap. */
export const shade = tv({
  variants: {
    by: {
      /** An open tile while a position is picked. */
      open: "brightness-45",
      /** Every tile while the pick is paused. */
      paused: "brightness-50 grayscale",
    },
  },
});

/**
 * A flat tile of the word on the host panel, from `host-panel-responsive`. Its
 * height and letter follow its width, `--tile` on the board.
 */
export const hostTile = tv({
  slots: {
    // Container queries measure inside the 2 px borders: 44 px is a 48 px tile.
    root: "@container relative flex h-[calc(var(--tile)*0.6+35px)] w-(--tile) flex-none items-center justify-center rounded-lg border-2 bg-linear-to-b pt-[11px] font-letter text-[calc(var(--tile)*0.36+13px)] leading-none font-extrabold",
    number: "absolute top-px left-1 font-position text-sm/[17px] font-normal",
    /** Instead of the number on a pickable tile, from `host-panel-x-ray-position`. */
    tab: "absolute -top-0.5 -left-0.5 h-5.5 min-w-5.5 rounded-[8px_0_8px_0] bg-linear-to-b from-gold-260 to-gold-465 px-0.5 text-center font-position text-sm/5.5 font-normal text-wood-900",
    // On a small tile it hangs on the corner with a dark outline, clear of a two-digit number.
    star: "absolute top-1 right-1 w-[15px] @max-[44px]:-top-2 @max-[44px]:-right-2 @max-[44px]:w-[17px] @max-[44px]:overflow-visible @max-[44px]:stroke-ink @max-[44px]:[paint-order:stroke] @max-[44px]:*:[stroke-width:8]",
    /** 7 px out of the bottom edge, from inside the border. */
    points:
      "absolute -bottom-[9px] left-1/2 h-5 -translate-x-1/2 rounded-md bg-gold-890 px-1.5 font-ui text-[15px]/5 font-bold text-gold-260 inset-ring-[1.5px] inset-ring-brass-470",
    caret: "",
    /** Around a pickable tile, as on the stage look. */
    button: "group/pick flex-none cursor-pointer outline-none",
  },
  variants: {
    state: {
      open: { root: "border-brass-420" },
      hidden: {
        root: "border-dashed from-iron-685 to-iron-845 text-iron-200",
        number: "text-brass-305",
      },
      // A letter of the typed guess, or the next one's caret: the stage look's.
      guess: {
        root: "border-gold-260 from-iron-595 to-iron-845 text-gold-260",
        number: "text-gold-260",
        caret: "h-[calc(var(--tile)*0.36+4px)] w-[3px] bg-gold-260",
      },
    },
    prize: {
      // Over the next tile, which would cover the star on the corner.
      true: { root: "z-1" },
      false: {},
    },
    // A hidden tile the host can click to pick its position.
    pickable: {
      true: {
        root: "group-hover/pick:z-10 group-hover/pick:-translate-y-1.5 group-hover/pick:border-solid group-hover/pick:border-gold-260 group-focus-visible/pick:z-10 group-focus-visible/pick:-translate-y-1.5 group-focus-visible/pick:border-solid group-focus-visible/pick:border-gold-260",
      },
    },
  },
  // tailwind-merge isn't installed, so no two classes set the same property.
  compoundVariants: [
    {
      state: "open",
      prize: false,
      class: {
        root: "from-tile-50 from-60% to-tile-200 text-iron-750",
        number: "text-brass-610",
      },
    },
    {
      state: "open",
      prize: true,
      class: {
        root: "from-prize-55 from-55% to-prize-235 text-prize-700",
        number: "text-prize-515",
        star: "fill-prize-480 stroke-prize-480",
      },
    },
    { state: "hidden", prize: false, class: { root: "border-brass-535" } },
    // The two purples below are from `host-panel-responsive`, not in colors.css.
    {
      state: "hidden",
      prize: true,
      class: {
        root: "border-[#9d7fb5]",
        star: "fill-[#b79acb] stroke-[#b79acb]",
      },
    },
  ],
});

/**
 * A stage tile the round's end turned over, left lifted on the round end,
 * from `tv-round-end` and `tv-round-end-two-rows`. On the tile's wrapper.
 */
export const raised = tv({
  slots: {
    lift: "relative -translate-y-7",
    glow: "rounded-[30px] shadow-glow-gold",
    // "+2" inside the tile, on one row or two (decision 155)
    badge: `top-[244px] left-4 ${points}`,
  },
});
