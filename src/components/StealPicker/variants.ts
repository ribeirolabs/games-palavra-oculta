import { tv } from "tailwind-variants";

/**
 * The target's hand, right of the `tv-attack` split (stage) or of the Card Steal
 * card (admin). The backdrop, headlines, card and Cancelar come from `TargetPicker`.
 */
export const steal = tv({
  slots: {
    area: "flex flex-col items-center justify-center",
    hand: "flex items-start",
    // The card sets the width; the label wraps under it instead of widening it.
    slot: "flex flex-none flex-col items-center",
    card: "",
    chip: "flex-none text-center font-bold",
    label: "line-clamp-2 w-0 min-w-full text-center text-balance text-iron-440",
    nothing: "text-center",
    // Inside `stage().who`, which has no width: long names end in "…".
    which: "block max-w-[800px] truncate",
  },
  variants: {
    layout: {
      // In `stage().rows`, down to the band: 176 to 784.
      stage: {
        area: "h-[608px] w-[780px] gap-4",
        hand: "gap-[18px]",
        slot: "gap-5",
        // The target picker's chip, from `single-screen`.
        chip: "size-16 rounded-[14px] border-3 border-gold-260 font-ui text-[38px] leading-[56px] text-gold-260",
        label: "h-16 font-ui text-[26px] leading-8",
        nothing:
          "font-ui text-[40px] leading-[52px] font-bold text-balance text-cream-95",
      },
      // In `admin().tiles`, as tall as the target tiles.
      admin: {
        area: "h-[404px] w-full gap-6",
        hand: "gap-6",
        slot: "gap-3.5",
        // The tile key, as in `TargetPicker`'s admin tiles.
        chip: "rounded-[5px] border border-current px-1.75 text-base/[22px] text-cream-100 opacity-80",
        label: "h-11 text-[18px] leading-[22px]",
        nothing: "text-[20px] leading-[25px] text-brass-305",
      },
    },
    /** Stage only: how many cards the hand has. */
    count: { 1: {}, 2: {}, 3: {} },
    pickable: {
      true: {
        slot: "cursor-pointer rounded-[14px] focus-visible:ring-4 focus-visible:ring-gold-260 focus-visible:outline-none",
      },
      false: {},
    },
  },
  compoundVariants: [
    // The defense countdown's zoom for one, two or three cards; one card at 1.8,
    // not 2, so its label and `nothing` still fit above the band.
    { layout: "stage", count: 1, class: { card: "[zoom:1.8]" } },
    { layout: "stage", count: 2, class: { card: "[zoom:1.5]" } },
    { layout: "stage", count: 3, class: { card: "[zoom:1.1]" } },
  ],
  defaultVariants: { layout: "stage", count: 3, pickable: false },
});
