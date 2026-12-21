import { tv } from "tailwind-variants";

/** The stage's pause after a miss: single-screen, "Pausa depois de um erro". */
export const prompt = tv({
  slots: {
    root: "absolute inset-0",
    veil: "absolute inset-0 bg-iron-975/96",
    row: "absolute inset-x-0 top-100 flex h-126 items-center justify-center gap-17.5 px-17.5",
    // The card is 22px round, zoomed 1.7.
    // It turns whole, with its ring.
    card: "idle-shown shrink-0 rounded-[37.4px] ring-5 ring-gold-260 [--idle-depth:1360px]",
    title:
      "font-title text-[92px]/[110px] font-medium text-balance text-cream-65",
    ask: "mt-2.5 font-ui text-[42px]/[52px] text-cream-300",
  },
});
