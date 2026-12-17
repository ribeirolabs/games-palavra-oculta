import { tv } from "tailwind-variants";

export const panel = tv({
  slots: {
    root: "flex h-full w-100 flex-col border-l-3 border-brass-420 bg-iron-870 px-6 py-5.5 font-ui shadow-drawer",
    body: "flex flex-col gap-3.25",
    header: "flex items-center gap-3",
    title:
      "font-title text-[32px]/[38px] font-medium whitespace-nowrap text-cream-130",
    divider: "h-0.5 flex-none bg-brass-470",
    label: "text-[18px]/[22px] font-bold whitespace-nowrap text-brass-305",
    note: "text-[16px]/[20px] whitespace-nowrap text-iron-320",
    list: "flex flex-col",
    foot: "mt-auto",
  },
});

export const row = tv({
  slots: {
    base: "flex h-12.5 items-center gap-3",
    name: "min-w-0 truncate font-title text-[24px]/[29px] font-medium text-cream-130",
    tag: "flex-none text-[16px]/[20px] whitespace-nowrap text-brass-305",
    // Two lines fit the row, so a long name or question still reads.
    ask: "line-clamp-2 min-w-0 flex-1 text-[16px]/[20px] font-bold text-cream-130",
    actions: "ml-auto flex flex-none gap-2",
  },
  variants: {
    // Eight players: a little shorter, so the panel fits 810 px with "Ver a palavra".
    compact: { true: { base: "h-11" } },
  },
});

export const menuButton = tv({
  base: "flex flex-none cursor-pointer items-center justify-center gap-2.5 rounded-[10px] border-2 px-3.5 leading-[1.1] font-bold whitespace-nowrap disabled:cursor-default disabled:border-iron-800 disabled:bg-iron-910 disabled:bg-none disabled:text-iron-440 disabled:shadow-none",
  variants: {
    size: {
      sm: "h-10 text-[17px]",
      lg: "h-12.5 w-full text-[19px]",
    },
    tone: {
      outline: "border-iron-685 bg-transparent text-cream-300",
      plain:
        "border-iron-570 bg-linear-to-b from-iron-740 to-iron-840 text-cream-100 shadow-drop-3",
      danger:
        "border-wrong-375 bg-linear-to-b from-wrong-585 to-wrong-690 text-white shadow-drop-3",
    },
  },
  defaultVariants: { size: "lg", tone: "plain" },
});

export const keyChip = tv({
  base: "rounded-[5px] border border-current px-1.75 text-[16px]/[22px] font-normal opacity-80",
});

export const nameField = tv({
  base: "h-12.5 w-full min-w-0 rounded-[10px] border border-ink bg-iron-910 px-4 font-title text-[24px] font-medium text-cream-100 shadow-well-md outline-0 placeholder:text-iron-480",
});
