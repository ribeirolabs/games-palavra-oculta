import { tv } from "tailwind-variants";

/** The center's content: 860 px at most, centered, with 20 px at each side. */
export const measure = "mx-auto w-full max-w-[900px] px-5";

/** A thin, dark scrollbar. */
export const thinScrollbar =
  "[scrollbar-color:var(--color-iron-685)_transparent] [scrollbar-width:thin]";

/** A shortcut chip beside a button's label. */
export const keyChip =
  "flex-none rounded-sm border border-current px-[5px] font-ui text-sm/[18px] font-normal whitespace-nowrap opacity-80";

/** The card a moment is about: a hand card at 134×181, or 96×130 in a narrow center. */
export const lead = tv({
  slots: {
    root: "flex w-33.5 flex-none flex-col items-center gap-2.5 font-ui @max-[680px]:w-24",
    card: "[zoom:0.72] @max-[680px]:[zoom:0.516]",
    caption:
      "w-full text-center text-sm/[18px] text-balance wrap-break-word text-brass-305",
  },
});

/** A hand card inside an option: 104×141. */
export const optionCard = "[zoom:0.56]";

/** A moment's body: the lead card, and the rest beside it. */
export const pick = "flex gap-7 pt-2.5 @max-[680px]:gap-4";

/** A moment that rises in as it opens: 0.2 s `out`, from 12 px below. Only on opening. */
export const riseIn =
  "transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.33,1,0.68,1)] motion-reduce:transition-none starting:translate-y-3 starting:opacity-0";

/** A moment's layout, from `host-panel-responsive`. */
export const adminMoment = tv({
  slots: {
    // In the center, every moment takes the same cell of the grid.
    root: "@container col-start-1 row-start-1 flex min-h-0 min-w-0 flex-col font-ui",
    banner: "flex-none",
    head: [
      measure,
      "flex flex-none flex-wrap items-center gap-x-3.5 gap-y-2 py-3 [@media(max-height:700px)]:py-2",
    ],
    ring: "[@media(max-height:700px)]:[--ring:52px]",
    text: "min-w-0 flex-[1_1_200px]",
    title:
      "font-title text-[30px]/[34px] font-medium text-cream-130 [@media(max-height:700px)]:text-[26px]/7",
    subtitle: "text-base/5",
    sentence: "",
    name: "inline-block max-w-full truncate align-bottom",
    actions: "ml-auto flex flex-wrap items-center gap-2.5 @max-[480px]:ml-0",
    scroll: [thinScrollbar, "min-h-0 flex-1 overflow-y-auto"],
    // A picked key lifts 6 px.
    body: [measure, "pt-1.5 pb-5"],
  },
  variants: {
    tone: {
      normal: { subtitle: "text-brass-305" },
      paused: { subtitle: "text-iron-440" },
      late: { subtitle: "text-wrong-200" },
    },
    // So a center moment that fails to hide can't show through.
    opaque: { true: { root: "relative z-10 bg-stone" }, false: {} },
    oneLine: { true: { sentence: "flex whitespace-pre" }, false: {} },
  },
  defaultVariants: { tone: "normal", opaque: false, oneLine: false },
});

/** The center's buttons. */
export const adminButton = tv({
  base: "flex items-center justify-center rounded-lg border-2 leading-[1.1] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260 [&>svg]:flex-none",
  variants: {
    size: {
      /** Under a card. */
      sm: "h-8 w-full px-2 text-[15px]",
      /** In a list row, beside its text. */
      xs: "h-8 flex-none gap-2 px-2.5 text-[15px] [&>svg]:size-[17px]",
      /** In a moment's head. */
      md: "h-10 flex-none gap-2 px-3 text-[17px] [&>svg]:size-[17px]",
      /** Acertou and Errou. */
      lg: "h-13.5 w-full gap-2 px-2 text-[21px] [&>svg]:size-5",
      /** The one button of the round's end. */
      wide: "h-13.5 w-fit min-w-60 gap-2 px-6 text-[21px] [&>svg]:size-[17px]",
    },
    tone: { plain: "", correct: "", danger: "", gold: "", outline: "" },
    disabled: {
      true: "cursor-default border-iron-800 bg-iron-910 text-iron-440",
      false: "cursor-pointer",
    },
  },
  // Colors per state: tailwind-merge isn't installed, so no two classes set the same property.
  compoundVariants: [
    // An outline button lies flat.
    {
      tone: ["plain", "correct", "danger", "gold"],
      disabled: false,
      class: "shadow-drop-3",
    },
    {
      tone: "outline",
      disabled: false,
      class: "border-iron-685 bg-transparent text-cream-300",
    },
    {
      tone: "plain",
      disabled: false,
      class:
        "border-iron-570 bg-linear-to-b from-iron-740 to-iron-840 text-cream-100",
    },
    {
      tone: "correct",
      disabled: false,
      class:
        "border-correct-265 bg-linear-to-b from-correct-595 to-correct-700 text-white",
    },
    {
      tone: "danger",
      disabled: false,
      class:
        "border-wrong-375 bg-linear-to-b from-wrong-585 to-wrong-690 text-white",
    },
    {
      tone: "gold",
      disabled: false,
      class:
        "border-gold-175 bg-linear-to-b from-gold-260 to-gold-465 text-wood-900",
    },
    // Opacity too, so a disabled button that stands alone reads off without its color.
    { size: ["md", "wide"], disabled: true, class: "opacity-60" },
  ],
  defaultVariants: { size: "md", tone: "plain", disabled: false },
});

/** The cancel window at the bottom of Cancelar, from `card-cancel-window`: it empties from right to left. */
export const cancelBar = tv({
  base: "absolute inset-x-0 bottom-0 h-[5px] origin-left transition-opacity duration-200",
  variants: {
    open: { true: "", false: "opacity-0" },
    stopped: { true: "bg-iron-480", false: "bg-cream-300" },
  },
});
