import { tv } from "tailwind-variants";

export const peekWord = tv({
  slots: {
    root: "fixed inset-0 z-50 overflow-hidden texture-stone",
    scrim: "absolute inset-0 bg-iron-975/96",
    column:
      "absolute inset-x-0 top-[190px] flex flex-col items-center gap-2.5 px-10",
    title: "font-title text-[64px]/[77px] font-medium text-cream-65",
    subtitle: "text-[28px]/[35px] text-cream-300",
    middle: "flex min-h-16 items-center justify-center",
    hint: "text-[22px]/[28px] text-brass-305",
    word: "flex flex-wrap justify-center gap-x-[26px] gap-y-2",
    group: "flex items-center gap-1.5",
    hyphen: "font-letter text-[34px] font-extrabold text-cream-300",
    tile: "flex h-[60px] w-[52px] flex-none items-center justify-center rounded-[11px] border-3 bg-linear-to-b font-letter text-[34px]/none font-extrabold",
    button:
      "flex h-[78px] w-[430px] cursor-pointer touch-none items-center justify-center gap-2.5 rounded-[10px] border-2 bg-linear-to-b px-3.5 text-[28px]/[1.1] font-bold whitespace-nowrap select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
    key: "rounded-[5px] border border-current px-[7px] text-base/[22px] font-normal opacity-80",
    footer:
      "absolute inset-x-0 bottom-0 flex h-[90px] items-center border-t-3 border-iron-750 bg-iron-940 pr-5 pl-[75px]",
    paused: "text-[24px]/[30px] text-brass-305",
    close:
      "ml-auto flex h-12 cursor-pointer items-center gap-2 text-[20px]/[24px] text-iron-320 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
  },
  variants: {
    showing: {
      false: {
        button:
          "border-gold-175 from-gold-260 to-gold-465 text-wood-900 shadow-drop-3",
      },
      true: {
        button:
          "border-iron-570 from-iron-740 to-iron-840 text-cream-100 shadow-field-soft",
      },
    },
    tile: {
      revealed: {
        tile: "border-brass-420 from-tile-50 from-60% to-tile-200 text-iron-750",
      },
      prize: {
        tile: "border-brass-420 from-prize-55 from-55% to-prize-235 text-prize-700",
      },
      hidden: {
        tile: "border-dashed border-brass-535 from-iron-685 to-iron-845 text-iron-200",
      },
    },
  },
});
