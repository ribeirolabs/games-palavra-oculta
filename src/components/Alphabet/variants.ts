import { tv } from "tailwind-variants";

export const grid = tv({
  base: "grid",
  variants: {
    size: {
      stage: "grid-cols-[repeat(13,66px)] gap-x-[11px] gap-y-4",
      // Nine per row where a moment's body is stacked, then fewer, so no key is under 32 px.
      admin:
        "w-full max-w-[640px] grid-cols-7 gap-2 @max-[680px]:grid-cols-9 @max-[480px]:grid-cols-7 @max-[320px]:grid-cols-4",
    },
  },
});

/** The dark hollow a read-only or pickable stage key sits in (`tv-round`). */
export const well = tv({
  base: "h-[104px] w-[66px] rounded-[13px] bg-iron-910 shadow-slot-iron",
});

export const key = tv({
  base: "relative box-border flex items-center justify-center p-0 font-letter leading-none font-extrabold",
  variants: {
    size: {
      stage: "h-[104px] w-[66px] rounded-[13px] text-[44px]",
      admin: "h-13.5 w-full rounded-lg border-2 text-[27px]",
    },
    state: {
      unused:
        "border-brass-420 bg-linear-to-b/srgb from-iron-685 to-iron-820 text-white",
      // Can't be called now, from the design's "Disabled" look.
      off: "cursor-default border-iron-780 bg-iron-910 text-iron-440 opacity-60",
      correct: "border-correct-510 bg-correct-720 text-correct-125",
      wrong: "border-wrong-630 bg-wrong-790 text-wrong-290",
      banned: "",
      // A letter a card has just removed, while its scene shows it.
      removing: "border-wrong-455 bg-wrong-680 text-white",
    },
    clickable: {
      true: "cursor-pointer active:translate-y-0.5",
      false: "",
    },
    // A letter the host can pick for a card, inside `pickButton`, from
    // `single-screen-banned-letter` and `host-panel-banned-letter`.
    pickable: {
      true: "group-hover/pick:border-gold-260 group-focus-visible/pick:border-gold-260",
      false: "",
    },
    // Bright red that fades to the key's own look.
    highlighted: { true: "animate-removed-key", false: "" },
  },
  compoundVariants: [
    { size: "stage", state: ["unused", "off"], class: "border-3" },
    {
      size: "stage",
      state: ["correct", "wrong", "removing"],
      class: "border-4",
    },
    {
      size: "stage",
      state: "banned",
      class: "border-4 border-attack-from bg-wood-905 text-rust-500",
    },
    {
      size: "admin",
      state: "banned",
      class: "border-dashed border-rust-500 bg-iron-895 text-iron-475",
    },
    {
      size: "stage",
      clickable: true,
      class: "shadow-drop-5 active:shadow-drop-3",
    },
    {
      size: "admin",
      clickable: true,
      // ponytail: the theme has no 1 px drop; add --shadow-drop-1 if another key needs it.
      class: "shadow-drop-3 active:shadow-[0_1px_0_var(--color-ink)]",
    },
    {
      size: "stage",
      pickable: true,
      class:
        "group-hover/pick:-translate-y-3.5 group-hover/pick:border-4 group-focus-visible/pick:-translate-y-3.5 group-focus-visible/pick:border-4",
    },
    {
      size: "admin",
      pickable: true,
      class:
        "shadow-drop-3 group-hover/pick:-translate-y-1.5 group-hover/pick:border-3 group-focus-visible/pick:-translate-y-1.5 group-focus-visible/pick:border-3",
    },
  ],
  defaultVariants: {
    size: "stage",
    state: "unused",
    clickable: false,
    pickable: false,
    highlighted: false,
  },
});

/** Around a pickable key. It stays put while the key lifts, so the pointer never falls off the lower edge. */
export const pickButton = tv({
  base: "group/pick block cursor-pointer outline-none",
});

/** The circle-and-slash on a banned key. */
export const sign = tv({
  base: "absolute flex items-center justify-center",
  variants: {
    size: {
      stage:
        "-right-[9px] -bottom-[9px] size-[30px] rounded-full bg-wood-905 stroke-wrong-260 [&>svg]:size-7",
      admin: "top-0.5 right-0.5 stroke-wrong-375 [&>svg]:size-4",
    },
  },
});
