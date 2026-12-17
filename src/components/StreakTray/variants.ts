import { tv } from "tailwind-variants";

export const streakTray = tv({
  slots: {
    root: "flex flex-none items-center",
    diamonds: "flex",
    diamond: "block flex-none",
    card: "flex h-[50px] w-9 flex-none items-center justify-center rounded-lg border-3 border-brass-540 bg-back-medallion-to ring-1 ring-ink",
  },
  variants: {
    size: {
      tv: {
        root: "h-[66px] gap-[9px] rounded-xl border border-ink bg-iron-910 pr-2 pl-[11px] shadow-well-brass",
        diamonds: "gap-[5px]",
        diamond: "size-[34px]",
      },
      compact: {
        diamonds: "gap-[3px]",
        diamond: "size-4",
      },
    },
  },
  defaultVariants: { size: "tv" },
});
