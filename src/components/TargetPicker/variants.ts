import { tv } from "tailwind-variants";

/** A player in the stage list, from `tv-attack` and `single-screen` ("Escolhendo o alvo"). */
export const row = tv({
  slots: {
    root: "flex h-[133px] w-full items-center gap-[26px] rounded-[18px] border-3 px-7 text-left",
    // `single-screen`: 64 px, gold; a "–" in iron for a row that can't be picked.
    chip: "size-16 flex-none rounded-[14px] border-3 text-center font-ui text-[38px] leading-[56px] font-bold",
    who: "flex min-w-0 items-center gap-3.5",
    mark: "size-11 flex-none",
    name: "min-w-0 truncate font-title text-[54px] leading-[60px] font-medium whitespace-nowrap",
    label: "font-ui text-[30px] whitespace-nowrap",
    end: "ml-auto flex flex-none items-center gap-[30px]",
    well: "flex h-24 items-center gap-1 rounded-xl border border-ink bg-iron-910 px-1.5 shadow-well",
    slot: "h-19 w-11.25 flex-none",
    score:
      "w-[110px] text-right font-ui text-[80px] leading-none font-bold whitespace-nowrap",
  },
  variants: {
    dim: {
      true: {
        root: "border-iron-800 bg-ink/50",
        name: "text-iron-440",
        score: "text-iron-440",
        chip: "border-iron-750 text-iron-750",
      },
      false: {
        root: "border-brass-420 bg-linear-to-b from-iron-745 to-iron-845 shadow-card-soft",
        name: "text-white",
        score: "text-white",
        chip: "border-gold-260 text-gold-260",
      },
    },
    pickable: {
      true: {
        root: "cursor-pointer focus-visible:ring-4 focus-visible:ring-gold-260 focus-visible:outline-none",
      },
      false: {},
    },
    mark: { curse: {}, block: {} },
    next: {
      true: { label: "text-gold-260" },
      false: { label: "text-iron-440" },
    },
  },
  compoundVariants: [
    { dim: true, class: { mark: "text-iron-440" } },
    { dim: false, mark: "curse", class: { mark: "text-white" } },
    { dim: false, mark: "block", class: { mark: "text-wrong-255" } },
  ],
  defaultVariants: { dim: false, pickable: false, next: false },
});
