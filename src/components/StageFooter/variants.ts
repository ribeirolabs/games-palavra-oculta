import { tv } from "tailwind-variants";

/** The footer's box; the children's offsets count from inside its top border. */
const box = "relative size-full border-t-8";

/**
 * Values from `tv-round`. Children are placed from the root's outer top, over its
 * 8 px border, like the design. The diagonal is four copies of one wedge, each
 * shifted right; the clip paths are geometry from the design.
 */
export const footer = tv({
  slots: {
    // Isolated, so the pile is above the scrim but under the stage's overlays.
    root: `${box} isolate border-iron-605 bg-linear-to-b from-iron-805 to-iron-895`,
    // The same box with nothing drawn, to lay a copy of the alphabet exactly over the footer's.
    place: `${box} border-transparent`,
    edge: "absolute inset-x-0 -top-2 h-[296px] bg-ink [clip-path:polygon(calc(50%_+_228px)_0,100%_0,100%_296px,calc(50%_+_167px)_296px)]",
    gold: "absolute inset-x-0 -top-2 h-[296px] bg-gold-335 [clip-path:polygon(calc(50%_+_233px)_0,100%_0,100%_296px,calc(50%_+_172px)_296px)]",
    inner:
      "absolute inset-x-0 -top-2 h-[296px] bg-ink [clip-path:polygon(calc(50%_+_239px)_0,100%_0,100%_296px,calc(50%_+_178px)_296px)]",
    wood: "absolute inset-x-0 -top-2 h-[296px] bg-linear-to-b from-wood-745 to-wood-875 [clip-path:polygon(calc(50%_+_244px)_0,100%_0,100%_296px,calc(50%_+_183px)_296px)]",
    band: "h-2 bg-brass-420",
    alphabet: "absolute top-8 left-[calc(50%-860px)] w-[1000px]",
    slots: "absolute top-[18px] left-[calc(50%+269px)] flex gap-3",
    well: "bg-wood-910 shadow-slot",
    // `--card-zoom` keeps the float at 10 px of the stage.
    card: "[zoom:var(--card-zoom)]",
    // From `tv-double-waiting`: 28 px out of the well, over the next one and the scrim.
    pile: "relative z-1",
    second: "absolute -top-3.5 left-4",
    badge: "absolute -top-5.5 -right-5.5",
    // single-screen "Chute": a scrim over the wood and the cards.
    scrim:
      "absolute inset-x-0 -top-2 h-[296px] bg-iron-975/72 [clip-path:polygon(calc(50%_+_244px)_0,100%_0,100%_296px,calc(50%_+_183px)_296px)]",
  },
  variants: {
    dimmed: {
      // The guess frame fades the used letters; unused and banned ones stay buttons.
      // Depends on Alphabet drawing every non-button key as role="img".
      true: { alphabet: "[&_[role=img]]:opacity-30" },
      false: { scrim: "hidden" },
    },
    // all-or-nothing-closed: a bet that counts for nothing drops to 8 px over its place.
    settled: {
      true: { pile: "-top-2 brightness-70 saturate-30" },
      false: { pile: "-top-7" },
    },
    // From `tv-round` and `tv-double-full-hand`.
    places: {
      3: {
        well: "h-[252px] w-[189px] rounded-[26px] p-1.5",
        card: "[--card-zoom:.95]",
      },
      4: {
        // As tall as three places, with the margins.
        well: "my-[33.5px] h-[185px] w-[138.75px] rounded-[19px] p-[4.5px]",
        card: "[--card-zoom:.6975]",
      },
      // The same, a size smaller.
      5: {
        well: "my-[53.6px] h-[144.8px] w-[108.6px] rounded-[15px] p-[3.45px]",
        card: "[--card-zoom:.5468]",
        badge: "[zoom:.784]",
      },
    },
  },
  defaultVariants: { dimmed: false, settled: false, places: 3 },
});
