import { tv } from "tailwind-variants";

/** From `tv-attack`, the duel boards. 1920×1080, the top 784 px split by the diagonal. */
export const countdown = tv({
  slots: {
    root: "relative h-[1080px] w-[1920px] overflow-hidden texture-stone",
    // Drawn with the attack on the left; mirrored when a chain puts it on the right.
    backdrop: "absolute inset-x-0 top-0 h-[784px]",
    half: "absolute inset-0",
    diagonal: "absolute inset-0",
    glow: "absolute top-[115.8px] left-[675.8px] size-[568.4px] bg-radial-[closest-side] to-transparent opacity-60",
    ring: "absolute top-[192px] left-[752px]",
    headline:
      "absolute top-7 flex h-[124px] w-[800px] items-baseline gap-[26px] font-ui leading-[124px] font-bold whitespace-nowrap text-shadow-title",
    name: "min-w-0 truncate text-[112px] text-white",
    verb: "shrink-0 text-[50px]",
    cardArea:
      "absolute top-[176px] flex h-[504px] w-[656px] -translate-x-1/2 items-start justify-center",
    column: "flex flex-none flex-col items-center",
    tilt: "relative flex-none",
    zoom: "",
    caption: "text-center font-ui font-bold text-balance",
    used: "absolute top-[154px] left-[398px] rotate-9",
    usedZoom: "[zoom:1.3]",
    band: "absolute inset-x-0 top-[784px] h-[296px] border-t-8 border-iron-605 bg-linear-to-b/srgb from-iron-805 to-iron-895",
    wordZoom: "[zoom:.6]",
    word: "absolute inset-x-0 top-[826px] flex h-[202px] items-center justify-center opacity-80",
    bandTimer:
      "absolute top-[906px] left-[60px] flex h-[52px] items-center gap-3 font-ui text-[38px] leading-[52px] font-bold whitespace-nowrap text-brass-305",
  },
  variants: {
    side: {
      // In backdrop coordinates the attack is always on the left.
      attack: {
        half: "bg-linear-100/srgb from-rust-910 via-rust-740 via-62% to-rust-555 [clip-path:polygon(0_0,1040px_0,880px_784px,0_784px)]",
        verb: "text-wrong-255",
      },
      defense: {
        half: "bg-linear-260/srgb from-iron-905 via-iron-770 via-62% to-iron-540 [clip-path:polygon(1040px_0,1920px_0,1920px_784px,880px_784px)]",
        verb: "text-gold-260",
      },
    },
    place: {
      left: { headline: "left-[70px] justify-start" },
      right: { headline: "left-[1050px] justify-end" },
    },
    chain: {
      true: { backdrop: "-scale-x-100" },
      false: {},
    },
    tone: {
      gold: { glow: "from-gold-260/45" },
      red: { glow: "from-wrong-420/60" },
      grey: { glow: "hidden" },
    },
    /** How many cards share the side: one big, two medium, three small (`Alvo com três defesas`). */
    defenses: {
      1: {
        column: "w-[656px]",
        zoom: "[zoom:2]",
        // Wider than the design's 568 px: the `short` texts are longer than its captions.
        // One line sits at y=706 as drawn; two lines fill 680-784 and clear the band.
        caption:
          "flex h-[104px] w-[656px] items-center justify-center text-[40px] leading-[52px]",
      },
      // No board draws two defenses: sizes interpolated between one and three.
      2: {
        cardArea: "gap-[18px] pt-[54px]",
        column: "w-[279px] gap-5",
        zoom: "[zoom:1.5]",
        caption: "w-[279px] text-[32px] leading-[38px]",
      },
      3: {
        cardArea: "gap-[18px] pt-[114px]",
        column: "w-[204.6px] gap-5",
        zoom: "[zoom:1.1]",
        caption: "w-[204.6px] text-[32px] leading-[38px]",
      },
    },
    dim: {
      true: { caption: "text-iron-480" },
      false: {},
    },
    glowing: {
      true: { tilt: "rounded-[44px] shadow-glow-attack" },
      false: {},
    },
  },
  compoundVariants: [
    // Card centers: 444 and 1492 on the main board, 428 and 1410 in "Reverso: o ataque volta".
    { place: "left", chain: false, class: { cardArea: "left-[444px]" } },
    {
      place: "right",
      chain: false,
      defenses: 1,
      class: { cardArea: "left-[1492px]" },
    },
    // "Alvo com três defesas": the group is centered at 1532.
    {
      place: "right",
      chain: false,
      defenses: [2, 3],
      class: { cardArea: "left-[1532px]" },
    },
    { place: "left", chain: true, class: { cardArea: "left-[428px]" } },
    { place: "right", chain: true, class: { cardArea: "left-[1410px]" } },
    { place: "left", defenses: 1, class: { tilt: "-rotate-4" } },
    { place: "right", defenses: 1, class: { tilt: "rotate-4" } },
    { defenses: 1, dim: false, class: { caption: "text-cream-95" } },
    { defenses: [2, 3], dim: false, class: { caption: "text-cream-145" } },
  ],
  defaultVariants: { chain: false, defenses: 1, dim: false, glowing: false },
});
