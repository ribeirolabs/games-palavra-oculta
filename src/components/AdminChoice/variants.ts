import { tv } from "tailwind-variants";

import { measure } from "../AdminMoment/variants";

/** The admin's choices, as an `AdminMoment`'s body: the big option buttons, from `host-panel` and `host-panel-after-miss-locked`. */
export const choice = tv({
  slots: {
    // The old head, until the round end uses `AdminMoment`.
    title:
      "font-title text-[42px]/[50px] font-medium text-balance text-cream-130",
    subtitle: "mt-0.5 text-xl/[25px] text-brass-305",
    // The lead card, the arrow and the options; one under the other in a very narrow center.
    body: "flex items-center gap-4 pt-2.5 @max-[480px]:flex-col",
    options:
      "grid w-full min-w-0 flex-1 grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3",
    option:
      "group flex min-h-56.5 min-w-0 flex-col items-center gap-1 rounded-[9px] border-2 p-3.5 font-ui text-cream-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
    label: "mt-auto text-center text-[19px]/6 font-bold text-balance",
    detail: "text-center text-sm/[18px] text-balance",
    skipArt: "my-auto",
    leadName: "block text-[17px]/5 font-bold text-white",
    leadCaption: "block",
    arrow: "size-[35px] flex-none fill-brass-470 @max-[480px]:rotate-90",
    // "45 vez em pausa", in the head.
    held: "flex items-center gap-2 text-base/5 text-brass-305",
    // The shop's round title.
    banner: [
      measure,
      "flex flex-col gap-1.5 py-4 [@media(max-height:700px)]:py-2",
    ],
    bannerTitle: "font-title text-[29px]/[35px] font-medium text-cream-130",
    bannerHint: "text-base/5 text-brass-305",
    bannerLine: "mt-2.5 h-0.5 bg-brass-470",
    back: "flex h-10 flex-none items-center rounded-lg border-2 px-3 text-[17px] leading-[1.1] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
  },
  variants: {
    tone: { use: {}, decline: {} },
    /** Four options take two rows of two before a row of three and one. */
    four: {
      beside: {
        options: "@max-[880px]:grid-cols-2",
        // The lead card stays in view, at the first row.
        body: "@min-[480px]:@max-[880px]:items-start",
        arrow: "@min-[480px]:@max-[880px]:mt-14",
      },
      alone: { options: "@max-[680px]:grid-cols-2" },
      no: {},
    },
    disabled: {
      // Decision 35: a disabled button is flat, grey and at 60%.
      true: {
        option: "cursor-default border-iron-800 bg-iron-910 opacity-60",
        label: "text-iron-440",
        detail: "text-iron-440",
        back: "cursor-default border-iron-800 text-iron-440 opacity-60",
      },
      false: {
        option:
          "cursor-pointer bg-linear-to-b from-iron-780 to-iron-855 shadow-drop-4",
        label: "text-white",
        detail: "text-cream-300",
        back: "cursor-pointer border-iron-685 text-cream-300",
      },
    },
  },
  // tailwind-merge isn't installed, so the edge colour is set once, only when enabled.
  compoundVariants: [
    { tone: "use", disabled: false, class: { option: "border-gold-260" } },
    { tone: "decline", disabled: false, class: { option: "border-iron-570" } },
  ],
  defaultVariants: { tone: "use", disabled: false, four: "no" },
});
