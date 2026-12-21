import { tv } from "tailwind-variants";

export const adminHeader = tv({
  slots: {
    root: "flex-none border-b-2 border-iron-750 bg-iron-895 font-ui",
    // As wide as the page under it, and it wraps when it doesn't fit.
    content:
      "mx-auto flex min-h-11 w-full max-w-[1440px] flex-wrap items-center gap-x-4 gap-y-1 px-4 py-1 text-[15px]/5 whitespace-nowrap",
    title: "font-title text-[19px]/6 font-medium text-cream-130",
    // The TV shows both too, so they go first in a narrow window.
    meta: "text-brass-305 [@media(max-width:820px)]:hidden",
    actions:
      "ml-auto flex flex-wrap items-center justify-end gap-x-2.5 gap-y-1",
    status: "flex items-center gap-[7px]",
    dot: "size-[9px] rounded-full",
    button:
      "flex h-8 cursor-pointer items-center justify-center gap-2 rounded-lg border-2 px-2.5 leading-[1.1] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260 [&>svg]:size-[17px] [&>svg]:flex-none",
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
      ghost: {
        button:
          "border-iron-685 bg-transparent text-cream-300 disabled:cursor-default disabled:border-iron-800 disabled:bg-iron-910 disabled:text-iron-440",
      },
    },
  },
});
