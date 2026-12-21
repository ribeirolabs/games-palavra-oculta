import { tv } from "tailwind-variants";

// Values from docs/design/screens/last-place-card.html and host-panel-last-place-card.html.
export const held = tv({
  slots: {
    root: "relative size-full",
    veil: "absolute inset-0 bg-iron-975/94",
    content:
      "relative flex size-full flex-col items-center justify-center px-15 py-7.5 text-center font-ui",
    title: "text-[68px]/[80px] font-bold text-balance text-white",
    source: "text-[38px]/[50px] font-bold text-brass-305",
    list: "",
    /** One player's card; the animation pops it in. */
    entry: "",
    card: "",
    text: "min-w-0",
    names: "flex min-w-0 items-baseline",
    name: "max-w-full truncate font-title font-medium",
    cardName: "flex-none font-ui font-bold whitespace-nowrap",
    detail: "text-balance text-cream-300",
  },
  variants: {
    look: {
      one: {
        content: "gap-7.5",
        entry: "flex flex-col items-center gap-4.5",
        card: "idle-single [zoom:1.5]",
        detail: "text-[30px]/[38px]",
      },
      /** Two or three. */
      some: {
        content: "gap-6.5",
        list: "flex justify-center gap-18",
        // As wide as the card and its room, so a long name is cut inside it.
        entry: "flex w-114 flex-col items-center gap-4.5",
        card: "idle-single [zoom:1.2]",
        name: "text-[54px]/[64px] text-gold-260",
        // Empty under a face-up card, so the cards stay in line.
        detail: "min-h-19 text-[30px]/[38px]",
      },
      /** Four to seven. */
      many: {
        content: "gap-8.5",
        list: "grid w-full grid-cols-2 gap-x-7 gap-y-5 text-left",
        entry:
          "flex h-47.5 min-w-0 items-center gap-7 rounded-[18px] border-3 border-brass-700 bg-linear-to-b/srgb from-iron-800 to-iron-870 pr-8 pl-6",
        card: "[zoom:1.92]",
        names: "gap-5",
        name: "text-[46px]/[56px] text-gold-260",
        cardName: "text-[38px]/[56px] text-white",
        detail: "text-[32px]/10",
      },
      admin: {
        // The moment's button stays over the top of the list: a focused card scrolls clear of it.
        list: "grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-2.5 font-ui [&_button]:scroll-mt-24",
        entry:
          "flex min-w-0 items-center gap-3.5 rounded-[9px] border-2 border-iron-750 bg-linear-to-b/srgb from-iron-820 to-iron-870 py-2.5 pr-3.5 pl-2.5",
        card: "[zoom:0.82]",
        names: "flex-wrap gap-x-2",
        name: "text-xl/6 text-cream-100",
        cardName: "text-[17px]/[22px] text-gold-260",
        detail: "text-base/5",
      },
    },
  },
});
