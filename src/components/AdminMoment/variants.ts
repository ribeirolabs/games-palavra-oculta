import { tv } from "tailwind-variants";

/** The center's content: 860 px at most, centered, with 20 px at each side. */
export const measure = "mx-auto w-full max-w-[900px] px-5";

/** A thin, dark scrollbar. */
export const thinScrollbar =
  "[scrollbar-color:var(--color-iron-685)_transparent] [scrollbar-width:thin]";

/** A shortcut chip beside a button's label. */
export const keyChip =
  "flex-none rounded-sm border border-current px-[5px] font-ui text-sm/[18px] font-normal whitespace-nowrap opacity-80";

/** A moment's layout, from `host-panel-responsive`. */
export const adminMoment = tv({
  slots: {
    // In the center, every moment takes the same cell of the grid.
    root: "@container col-start-1 row-start-1 flex min-h-0 min-w-0 flex-col font-ui",
    head: [
      measure,
      "flex flex-none flex-wrap items-center gap-x-3.5 gap-y-2 py-3 [@media(max-height:700px)]:py-2",
    ],
    // The shared `xs` ring, drawn 92 px wide: 66 here, 52 in a short window.
    ring: "[zoom:0.72] [@media(max-height:700px)]:[zoom:0.565]",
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
    late: {
      true: { subtitle: "text-wrong-200" },
      false: { subtitle: "text-brass-305" },
    },
    oneLine: { true: { sentence: "flex whitespace-pre" }, false: {} },
  },
  defaultVariants: { late: false, oneLine: false },
});

/** The center's buttons. */
export const adminButton = tv({
  base: "flex items-center justify-center rounded-lg border-2 leading-[1.1] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260 [&>svg]:flex-none",
  variants: {
    size: {
      /** Under a card. */
      sm: "h-8 w-full px-2 text-[15px]",
      /** In a moment's head. */
      md: "h-10 flex-none gap-2 px-3 text-[17px] [&>svg]:size-[17px]",
      /** Acertou and Errou. */
      lg: "h-13.5 w-full gap-2 px-2 text-[21px] [&>svg]:size-5",
    },
    tone: { plain: "", correct: "", danger: "" },
    disabled: {
      true: "cursor-default border-iron-800 bg-iron-910 text-iron-440",
      false: "cursor-pointer shadow-drop-3",
    },
  },
  // Colors per state: tailwind-merge isn't installed, so no two classes set the same property.
  compoundVariants: [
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
    // Opacity too, so a disabled button in the head reads off without its color.
    { size: "md", disabled: true, class: "opacity-60" },
  ],
  defaultVariants: { size: "md", tone: "plain", disabled: false },
});
