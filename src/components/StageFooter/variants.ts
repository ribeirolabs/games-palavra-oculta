import { tv } from "tailwind-variants";

/**
 * Values from `tv-round`. Children are placed from the root's outer top, over its
 * 8 px border, like the design. The diagonal is four copies of one wedge, each
 * shifted right; the clip paths are geometry from the design.
 */
export const footer = tv({
  slots: {
    root: "relative size-full border-t-8 border-iron-605 bg-linear-to-b from-iron-805 to-iron-895",
    edge: "absolute inset-x-0 -top-2 h-[296px] bg-ink [clip-path:polygon(1188px_0,1920px_0,1920px_296px,1127px_296px)]",
    gold: "absolute inset-x-0 -top-2 h-[296px] bg-gold-335 [clip-path:polygon(1193px_0,1920px_0,1920px_296px,1132px_296px)]",
    inner:
      "absolute inset-x-0 -top-2 h-[296px] bg-ink [clip-path:polygon(1199px_0,1920px_0,1920px_296px,1138px_296px)]",
    wood: "absolute inset-x-0 -top-2 h-[296px] bg-linear-to-b from-wood-745 to-wood-875 [clip-path:polygon(1204px_0,1920px_0,1920px_296px,1143px_296px)]",
    band: "h-2 bg-brass-420",
    alphabet: "absolute top-8 left-[100px] w-[1000px]",
    slots: "absolute top-[18px] left-[1229px] flex gap-3",
    well: "relative h-[252px] w-[189px] rounded-[26px] bg-wood-910 shadow-slot",
    card: "absolute top-1.5 left-1.5 [zoom:.95]",
    // single-screen "Chute": a scrim over the wood and the cards.
    scrim:
      "absolute inset-x-0 -top-2 h-[296px] bg-iron-975/72 [clip-path:polygon(1204px_0,1920px_0,1920px_296px,1143px_296px)]",
  },
  variants: {
    dimmed: {
      // The guess frame fades the used letters (Alphabet draws them as role="img"); unused ones stay buttons.
      true: { alphabet: "[&_[role=img]]:opacity-30" },
      false: { scrim: "hidden" },
    },
  },
  defaultVariants: { dimmed: false },
});
