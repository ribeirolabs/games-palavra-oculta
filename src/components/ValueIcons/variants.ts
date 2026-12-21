import { tv } from "tailwind-variants";

/** From `tv-double-waiting` and `all-or-nothing-closed`, case 2. */
export const valueIcons = tv({
  slots: {
    root: "flex",
    icon: "block flex-none text-gold-260",
    // A larger click area that stops halfway to the next icon.
    button:
      "relative cursor-pointer rounded-lg before:absolute focus-visible:ring-4 focus-visible:ring-gold-260 focus-visible:outline-none",
  },
  variants: {
    size: {
      stage: {
        root: "gap-2.5",
        icon: "size-11",
        button:
          "before:-inset-2.5 not-first:before:-left-1.25 not-last:before:-right-1.25",
      },
      panel: {
        root: "gap-1.5",
        icon: "size-6",
        button:
          "before:-inset-1 not-first:before:-left-0.75 not-last:before:-right-0.75",
      },
    },
    closed: { true: { icon: "text-iron-480" } },
  },
});
