import { tv } from "tailwind-variants";

/** From `tv-double-waiting` and `host-panel-responsive-double`. */
export const doubleBadge = tv({
  base: "flex flex-none items-center justify-center rounded-full border-ink bg-linear-to-b from-gold-260 to-gold-510 font-ui leading-none font-bold text-gold-890",
  variants: {
    size: {
      stage: "h-14 w-21 border-3 text-[38px] shadow-drop-4",
      panel: "h-6 border-2 px-2 text-base",
    },
  },
});
