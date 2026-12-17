import { tv } from "tailwind-variants";

/** The pause after a miss: single-screen and host-panel, "Pausa depois de um erro". */
export const prompt = tv({
  slots: {
    root: "",
    veil: "",
    row: "flex items-center",
    card: "shrink-0",
    title: "font-title font-medium text-balance",
    ask: "font-ui",
    options: "",
    option: "",
    optionLabel: "",
    optionDetail: "",
    key: "",
  },
  variants: {
    layout: {
      // tailwind-merge isn't installed, so each slot's classes live in one place.
      stage: {
        root: "absolute inset-0",
        veil: "absolute inset-0 bg-iron-975/96",
        row: "absolute inset-x-0 top-100 h-126 justify-center gap-17.5 px-17.5",
        // The card is 22px round, zoomed 1.7.
        card: "rounded-[37.4px] ring-5 ring-gold-260",
        title: "text-[92px]/[110px] text-cream-65",
        ask: "mt-2.5 text-[42px]/[52px] text-cream-300",
      },
      admin: {
        root: "flex w-full flex-col gap-6.5 pt-4.5 font-ui",
        row: "gap-5",
        title: "text-[42px]/[50px] text-cream-130",
        ask: "mt-0.5 text-xl/[25px] text-brass-305",
        options: "flex gap-6",
        option:
          "flex h-101 min-w-0 flex-1 basis-0 cursor-pointer flex-col items-center justify-between rounded-[14px] border-2 bg-linear-to-b from-iron-780 to-iron-855 p-5 text-cream-100 shadow-drop-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
        optionLabel: "text-center text-[28px]/[35px] font-bold text-white",
        optionDetail: "mt-0.5 text-center text-xl/[25px] text-cream-300",
        key: "rounded-[5px] border border-current px-1.75 text-base/[22px] opacity-80",
      },
    },
    tone: {
      use: { option: "border-gold-260" },
      decline: { option: "border-iron-570" },
    },
  },
});
