import { tv } from "tailwind-variants";

// Values from tv-round. tailwind-merge isn't installed, so no two variants set
// the same property on a slot: colors live only in the `out` variant.
export const panel = tv({
  slots: {
    root: "relative flex flex-none flex-col",
    header: "flex items-center justify-between",
    title: "flex min-w-0 flex-1 items-center",
    name: "min-w-0 flex-1 truncate",
    score: "flex-none font-ui font-bold",
    line: "h-0.5 flex-none",
    body: "flex",
    well: "flex flex-none items-center border border-ink",
    empty: "h-19 w-11.25 flex-none",
    counters: "flex flex-col",
    counter: "flex items-center",
    letterBox: "flex flex-none justify-center",
    letterIcon: "",
    guessIcon: "",
    count: "font-ui font-bold",
    curse: "",
    block: "text-wrong-255",
  },
  variants: {
    layout: {
      tv: {
        root: "h-47 w-80 border-b-6 border-ink px-[15px] pt-2 shadow-panel",
        header: "h-12 gap-3",
        title: "gap-2.5",
        name: "font-title text-[38px]/12 font-medium",
        score: "text-[46px]/12",
        line: "mt-1.5 mb-[9px]",
        body: "items-stretch gap-[11px]",
        well: "h-24 gap-1 rounded-xl px-1.5",
        counters: "m-auto gap-1.5",
        counter: "gap-2.5",
        letterBox: "w-[62px]",
        letterIcon: "size-11",
        guessIcon: "h-11 w-[62px]",
        count: "text-[46px]/11",
        // The design crops the curse art to 74 of its 80 units.
        curse: "-m-[1.5px] size-[39px]",
        block: "size-9",
      },
      admin: {},
    },
    out: {
      false: {
        root: "texture-panel",
        name: "text-cream-300",
        score: "text-cream-110",
        line: "bg-brass-470",
        well: "bg-iron-910 shadow-well",
        counters: "text-cream-145",
        curse: "text-cream-300",
      },
      true: {
        root: "bg-linear-to-b from-stone to-ink",
        name: "text-iron-480",
        score: "text-iron-480",
        line: "bg-iron-740",
        well: "bg-ink shadow-well-out",
        counters: "text-iron-480",
        curse: "text-iron-480",
      },
    },
  },
  defaultVariants: { layout: "tv", out: false },
});
