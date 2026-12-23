import { tv } from "tailwind-variants";

/** A player in the stage list, from `tv-attack` and `single-screen` ("Escolhendo o alvo"). */
export const row = tv({
  slots: {
    root: "flex h-[133px] w-full items-center gap-[26px] rounded-[18px] border-3 px-7 text-left",
    // `single-screen`: 64 px, gold; a "–" in iron for a row that can't be picked.
    chip: "size-16 flex-none rounded-[14px] border-3 text-center font-ui text-[38px] leading-[56px] font-bold",
    who: "flex min-w-0 items-center gap-3.5",
    marks: "flex flex-none items-center",
    // The curse art is drawn larger but takes the same room, as in the player panel.
    curse: "",
    block: "",
    toll: "",
    pressure: "",
    text: "flex min-w-0 items-center gap-x-[26px]",
    name: "max-w-full min-w-0 truncate font-title text-[54px] leading-[60px] font-medium whitespace-nowrap",
    label: "flex-none font-ui text-[30px] whitespace-nowrap",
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
        marks: "text-iron-440",
        name: "text-iron-440",
        score: "text-iron-440",
        chip: "border-iron-750 text-iron-750",
        label: "text-iron-440",
      },
      false: {
        root: "border-brass-420 bg-linear-to-b from-iron-745 to-iron-845 shadow-card-soft",
        marks: "text-white",
        block: "text-wrong-255",
        name: "text-white",
        score: "text-white",
        chip: "border-gold-260 text-gold-260",
        label: "text-gold-260",
      },
    },
    pickable: {
      true: {
        root: "cursor-pointer focus-visible:ring-4 focus-visible:ring-gold-260 focus-visible:outline-none",
      },
      false: {},
    },
    /** The chair goes before the label. */
    away: { true: { label: "flex items-center gap-2.5" }, false: {} },
    /**
     * When the name and the label don't fit on one line, the label gives way: it
     * wraps onto a hidden second line. Then the name is cut. "Não pode ser alvo" and
     * "Ausente" stay.
     */
    givesWay: {
      true: { text: "h-15 flex-wrap overflow-hidden" },
      false: {},
    },
    /** Three marks or more: smaller and closer, to leave the name some room. */
    many: {
      true: {
        marks: "gap-1.5",
        curse: "-m-[1.5px] size-[39px]",
        block: "size-9",
        toll: "size-9",
        pressure: "size-9",
      },
      false: {
        marks: "gap-3.5",
        curse: "-m-[1.75px] size-[47.5px]",
        block: "size-11",
        toll: "size-11",
        pressure: "size-11",
      },
    },
  },
  defaultVariants: {
    dim: false,
    pickable: false,
    away: false,
    givesWay: false,
    many: false,
  },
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
    rows: "absolute top-[176px] left-[1070px] w-[780px]",
    rowsZoom: "flex flex-col gap-4",
    // `single-screen` draws the turn time here; the TV frame leaves it out.
    timer:
      "absolute top-[890px] left-[60px] flex h-[90px] items-center gap-4 font-ui whitespace-nowrap",
    seconds: "text-[64px] leading-[70px] font-bold text-gold-260",
    unit: "text-[34px] text-brass-305",
    // `single-screen` draws Cancelar in the host's line under the stage, which this frame
    // doesn't reach; it sits in the band with that look: 20 px there is 26 px on the
    // stage canvas, drawn at 0.75 in single screen.
    cancel:
      "absolute top-[903px] right-[60px] flex h-16 items-center gap-2.5 font-ui text-[26px] leading-8 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
    // Centred on the seconds' line.
    pill: "absolute top-[903px] right-[60px]",
    key: "rounded-[7px] border border-current px-2.5 text-[21px] leading-[29px] opacity-80",
  },
  variants: {
    // As a disabled plain action of `HostControls`.
    disabled: {
      true: { cancel: "cursor-default text-iron-440 opacity-60" },
      false: { cancel: "cursor-pointer text-iron-320" },
    },
  },
  defaultVariants: { disabled: false },
});

/** The admin's tiles, beside the card: as many columns as fit, from `host-panel-responsive-target`. */
export const tiles =
  "grid flex-1 grid-cols-[repeat(auto-fit,minmax(124px,1fr))] gap-2.5";

export const tile = tv({
  slots: {
    root: "flex min-h-32.5 min-w-0 flex-col items-center gap-1 rounded-[9px] border-2 px-2 pt-3 pb-2.5 font-ui",
    name: "max-w-full truncate font-title text-xl/6 font-medium",
    score: "my-auto text-[34px]/[38px] font-bold",
    label: "min-h-4.5 text-center text-sm/[18px]",
  },
  variants: {
    /** The chair goes before the label, which stays light (player-away). */
    away: {
      true: { label: "flex items-center gap-[5px] text-brass-305" },
      false: {},
    },
    off: {
      no: {
        root: "cursor-pointer border-iron-570 bg-linear-to-b from-iron-780 to-iron-855 shadow-drop-4 focus-visible:ring-4 focus-visible:ring-gold-260 focus-visible:outline-none",
        name: "text-cream-100",
        score: "text-white",
        label: "text-cream-300",
      },
      // Out of the round, or can't be a target.
      dim: {
        root: "border-iron-800 bg-stone",
        name: "text-iron-440",
        score: "text-iron-440",
      },
      // Decision 35: a disabled button is flat, grey and at 60%.
      held: {
        root: "cursor-default border-iron-800 bg-iron-910 opacity-60",
        name: "text-iron-440",
        score: "text-iron-440",
        label: "text-iron-440",
      },
    },
  },
  compoundVariants: [
    { off: "dim", away: false, class: { label: "text-iron-440" } },
  ],
  defaultVariants: { away: false },
});
