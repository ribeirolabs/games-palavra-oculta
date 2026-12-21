import { tv } from "tailwind-variants";

import { t } from "../../i18n";

/** The ring pill of `card-cancel-window`, at the stage's 1920×1080 sizes. */
export const pill = tv({
  slots: {
    root: "flex h-16 w-fit flex-none items-center gap-3.5 rounded-[32px] border-2 border-iron-685 bg-iron-840/60 pr-6 pl-2 font-ui text-[30px] leading-none font-bold whitespace-nowrap transition-[opacity,scale] duration-250 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260 motion-reduce:transition-none",
    ring: "block size-13 flex-none",
    track: "stroke-iron-820",
    arc: "",
    number: "fill-current text-[26px]",
  },
  variants: {
    open: {
      true: {},
      // It keeps its place, so nothing beside it moves.
      false: { root: "scale-80 opacity-0" },
    },
    stopped: {
      true: { root: "text-iron-320", arc: "stroke-iron-480" },
      false: { root: "text-cream-300", arc: "stroke-cream-300" },
    },
    clickable: {
      true: {
        root: "cursor-pointer hover:border-cream-300 hover:bg-iron-740 hover:text-cream-65",
      },
      false: { root: "cursor-default" },
    },
    /** A fresh window: it grows in as it mounts. */
    enter: {
      true: { root: "starting:scale-80 starting:opacity-0" },
      false: {},
    },
  },
});

/** "3 segundos para cancelar", for screen readers. */
export const cancelLeft = (ms: number) => {
  const n = Math.ceil(ms / 1000);
  return t(n === 1 ? "card-cancel-window.leftOne" : "card-cancel-window.left", {
    n,
  });
};
