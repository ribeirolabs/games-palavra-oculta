import { tv } from "tailwind-variants";

export const adminHeader = tv({
  slots: {
    root: "flex h-14 items-center justify-between border-b-2 border-iron-750 bg-iron-895 px-6",
    title:
      "font-title text-[24px] leading-[29px] font-medium whitespace-nowrap text-cream-130",
    meta: "text-[18px] leading-[22px] whitespace-nowrap text-brass-305",
    status:
      "flex items-center gap-[9px] text-[18px] leading-[22px] whitespace-nowrap",
    dot: "size-3 rounded-full",
    button:
      "flex h-10 cursor-pointer items-center justify-center gap-2.5 rounded-[10px] border-2 px-3.5 text-[18px] leading-[1.1] font-bold whitespace-nowrap",
  },
  variants: {
    connected: {
      true: { status: "text-cream-300", dot: "bg-correct-405" },
      false: { status: "text-wrong-245", dot: "bg-wrong-375" },
    },
    button: {
      primary: {
        button:
          "border-iron-570 bg-linear-to-b from-iron-740 to-iron-840 text-cream-100 shadow-drop-3",
      },
      ghost: { button: "border-iron-685 bg-transparent text-cream-300" },
    },
  },
});
