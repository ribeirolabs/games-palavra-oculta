import { tv } from "tailwind-variants";

/** The admin's center for a choice (`host-panel`): the big option buttons and the head above them. */
export const choice = tv({
  slots: {
    root: "flex w-full flex-col gap-6.5 pt-4.5 font-ui",
    head: "flex items-center gap-5",
    title:
      "font-title text-[42px]/[50px] font-medium text-balance text-cream-130",
    subtitle: "mt-0.5 text-xl/[25px] text-brass-305",
    aside:
      "ml-auto flex shrink-0 items-center gap-2 text-xl/[25px] text-brass-305",
    body: "flex items-center gap-6",
    options: "flex min-w-0 flex-1 gap-6",
    option:
      "flex h-101 min-w-0 flex-1 basis-0 flex-col items-center justify-between rounded-[14px] border-2 p-5 text-cream-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
    label: "text-center text-[28px]/[35px] font-bold",
    detail: "mt-0.5 text-center text-xl/[25px]",
    key: "rounded-[5px] border border-current px-1.75 text-base/[22px] opacity-80",
    // The attack, the chosen shop option or the new card, beside the options.
    lead: "flex w-46.5 shrink-0 flex-col items-center gap-2.5 text-center",
    leadName: "text-2xl/[30px] font-bold text-white",
    leadCaption: "text-xl/[25px] text-brass-305",
    arrow: "shrink-0 fill-brass-470",
    // The shop's round title, above the line.
    banner:
      "flex h-42.5 flex-col justify-center gap-2 border-b-2 border-brass-470",
    bannerTitle: "font-title text-[40px]/[48px] font-medium text-cream-130",
    back: "flex h-13 shrink-0 items-center rounded-[10px] border-2 px-3.5 text-xl leading-[1.1] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
  },
  variants: {
    tone: { use: {}, decline: {} },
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
  defaultVariants: { tone: "use", disabled: false },
});
