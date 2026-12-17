import { tv } from "tailwind-variants";

/** A player in the stage list, from `tv-attack` and `single-screen` ("Escolhendo o alvo"). */
export const row = tv({
  slots: {
    root: "flex h-[133px] w-full items-center gap-[26px] rounded-[18px] border-3 px-7 text-left",
    // `single-screen`: 64 px, gold; a "–" in iron for a row that can't be picked.
    chip: "size-16 flex-none rounded-[14px] border-3 text-center font-ui text-[38px] leading-[56px] font-bold",
    who: "flex min-w-0 items-center gap-3.5",
    mark: "size-11 flex-none",
    name: "min-w-0 truncate font-title text-[54px] leading-[60px] font-medium whitespace-nowrap",
    label: "font-ui text-[30px] whitespace-nowrap",
    end: "ml-auto flex flex-none items-center gap-[30px]",
    well: "flex h-24 items-center gap-1 rounded-xl border border-ink bg-iron-910 px-1.5 shadow-well",
    slot: "h-19 w-11.25 flex-none",
    score:
      "w-[110px] text-right font-ui text-[80px] leading-none font-bold whitespace-nowrap",
  },
  variants: {
    dim: {
      true: {
        root: "border-iron-800 bg-ink/50",
        name: "text-iron-440",
        score: "text-iron-440",
        chip: "border-iron-750 text-iron-750",
      },
      false: {
        root: "border-brass-420 bg-linear-to-b from-iron-745 to-iron-845 shadow-card-soft",
        name: "text-white",
        score: "text-white",
        chip: "border-gold-260 text-gold-260",
      },
    },
    pickable: {
      true: {
        root: "cursor-pointer focus-visible:ring-4 focus-visible:ring-gold-260 focus-visible:outline-none",
      },
      false: {},
    },
    mark: { curse: {}, block: {} },
    next: {
      true: { label: "text-gold-260" },
      false: { label: "text-iron-440" },
    },
  },
  compoundVariants: [
    { dim: true, class: { mark: "text-iron-440" } },
    { dim: false, mark: "curse", class: { mark: "text-white" } },
    { dim: false, mark: "block", class: { mark: "text-wrong-255" } },
  ],
  defaultVariants: { dim: false, pickable: false, next: false },
});

/** The stage board, from the top frame of `tv-attack`: 1920×1080, the top 784 px split by the diagonal. */
export const stage = tv({
  slots: {
    root: "relative h-[1080px] w-[1920px] overflow-hidden texture-stone",
    attack:
      "absolute inset-x-0 top-0 h-[784px] bg-linear-100/srgb from-rust-910 via-rust-740 via-62% to-rust-555 [clip-path:polygon(0_0,1040px_0,880px_784px,0_784px)]",
    players:
      "absolute inset-x-0 top-0 h-[784px] bg-linear-260/srgb from-iron-905 via-iron-770 via-62% to-iron-540 [clip-path:polygon(1040px_0,1920px_0,1920px_784px,880px_784px)]",
    diagonal: "absolute inset-x-0 top-0",
    headline:
      "absolute top-7 left-[70px] flex h-[124px] w-[800px] items-baseline gap-[26px] font-ui leading-[124px] font-bold whitespace-nowrap text-shadow-title",
    name: "min-w-0 truncate text-[112px] text-white",
    verb: "shrink-0 text-[50px] text-wrong-255",
    who: "absolute top-7 right-[70px] font-ui text-[76px] leading-[124px] font-bold text-gold-260 text-shadow-title",
    tilt: "absolute top-[176px] left-[348px] -rotate-4 rounded-[44px] shadow-glow-attack",
    zoom: "[zoom:2]",
    // Wider than the design's 568 px, as in the countdown: the `short` texts are longer.
    caption:
      "absolute top-[680px] left-[206px] flex h-[104px] w-[656px] items-center justify-center text-center font-ui text-[40px] leading-[52px] font-bold text-balance text-cream-95",
    rows: "absolute top-[176px] left-[1070px] flex flex-col gap-4",
    band: "absolute inset-x-0 top-[784px] h-[296px] border-t-8 border-iron-605 bg-linear-to-b/srgb from-iron-805 to-iron-895",
    // `single-screen` draws the turn time here; the TV frame leaves it out.
    timer:
      "absolute top-[890px] left-[60px] flex h-[90px] items-center gap-4 font-ui whitespace-nowrap",
    seconds: "text-[64px] leading-[70px] font-bold text-gold-260",
    unit: "text-[34px] text-brass-305",
    word: "absolute inset-x-0 top-[826px] flex h-[202px] items-center justify-center opacity-80",
    wordZoom: "[zoom:.6]",
    // `single-screen` draws Cancelar in the host's line under the stage; here it sits in the band.
    cancel:
      "absolute top-[908px] right-[60px] flex h-[54px] cursor-pointer items-center gap-3 font-ui text-[30px] whitespace-nowrap text-iron-320 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
    key: "rounded-[7px] border border-current px-2.5 text-[22px] leading-[30px] opacity-80",
  },
});
