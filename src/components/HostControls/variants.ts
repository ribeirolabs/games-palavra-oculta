import { tv } from "tailwind-variants";

/** The dark bar under the game; its top edge turns red at zero and gold while guessing. */
export const line = tv({
  base: "flex h-22.5 items-center gap-6.5 border-t-3 pr-5 pl-18.75 font-ui",
  variants: {
    tone: {
      plain: "border-iron-750 bg-iron-940",
      danger: "border-wrong-375 bg-rust-915",
      gold: "border-gold-260 bg-iron-940",
    },
  },
  defaultVariants: { tone: "plain" },
});

export const action = tv({
  base: "flex shrink-0 items-center whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
  variants: {
    tone: {
      plain: "h-12 gap-2 text-lg/6",
      accent: "h-12 gap-2 text-lg/6",
      outline:
        "h-13.5 gap-2.5 rounded-[10px] border-2 px-3.5 text-[22px]/[1.1] font-bold",
      gold: "h-13.5 gap-2.5 rounded-[10px] border-2 px-3.5 text-[22px]/[1.1] font-bold",
      danger:
        "h-13.5 gap-2.5 rounded-[10px] border-2 px-3.5 text-[22px]/[1.1] font-bold",
    },
    disabled: { true: "cursor-default", false: "cursor-pointer" },
  },
  // Colors per state, so no two classes fight over the same property.
  compoundVariants: [
    { tone: "plain", disabled: false, class: "text-iron-320" },
    { tone: "accent", disabled: false, class: "text-gold-260" },
    { tone: ["plain", "accent"], disabled: true, class: "text-iron-440" },
    {
      tone: "outline",
      disabled: false,
      class:
        "border-gold-510 bg-linear-to-b from-iron-740 to-iron-840 text-gold-260 shadow-drop-3",
    },
    {
      tone: "gold",
      disabled: false,
      class:
        "border-gold-175 bg-linear-to-b from-gold-260 to-gold-465 text-wood-900 shadow-drop-3",
    },
    {
      tone: "danger",
      disabled: false,
      class:
        "border-wrong-375 bg-linear-to-b from-wrong-585 to-wrong-690 text-white shadow-drop-3",
    },
    {
      tone: ["outline", "gold", "danger"],
      disabled: true,
      class: "border-iron-800 bg-iron-910 text-iron-440",
    },
  ],
  defaultVariants: { tone: "plain", disabled: false },
});

/** A shortcut chip beside an action's label. */
export const key = tv({
  base: "rounded-[5px] border border-current px-1.75 font-ui text-base/[22px] font-normal opacity-80",
});

export const status = tv({
  base: "min-w-0 truncate",
  variants: {
    tone: {
      quiet: "text-2xl/[30px] text-brass-305",
      plain: "font-title text-[32px]/[38px] font-medium text-cream-100",
      danger: "font-title text-[32px]/[38px] font-medium text-wrong-200",
    },
  },
  defaultVariants: { tone: "plain" },
});

export const detail = tv({
  // Shrinks with the status, so a long name never hides the hint.
  base: "min-w-0 truncate text-[22px]/[28px]",
  variants: {
    tone: { plain: "text-brass-305", gold: "text-gold-260" },
  },
  defaultVariants: { tone: "plain" },
});

export const menu = tv({
  base: "flex size-12 shrink-0 cursor-pointer items-center justify-center text-iron-320 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
});
