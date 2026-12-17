import { tv } from "tailwind-variants";

/** The text beside the big card: owner, expiry and the card's rules. */
export const info = tv({
  slots: {
    root: "flex flex-col justify-center gap-[22px] font-ui",
    head: "flex items-center justify-between gap-6",
    owner:
      "min-w-0 truncate font-title text-[46px]/14 font-medium text-cream-130",
    expiry:
      "flex shrink-0 items-center gap-3.5 text-4xl/11 font-bold whitespace-nowrap text-gold-260",
    hourglass: "block size-9.5 shrink-0 fill-gold-260",
    pips: "flex gap-2",
    pip: "h-4 w-10 rounded-[5px]",
    sections: "flex gap-7",
    section: "min-w-0 flex-1 border-l-3 border-brass-470 pl-[22px]",
    sectionTitle: "text-[34px]/[42px] font-bold text-brass-300",
    sectionText: "mt-1.5 text-[34px]/[42px] text-cream-65",
    faceDownTitle:
      "shrink-0 text-4xl/11 font-bold whitespace-nowrap text-defense-icon",
    intro: "text-[34px]/[42px] text-cream-65",
    introLead: "font-bold text-gold-260",
    defenses: "flex gap-[22px]",
    defense: "min-w-0 flex-1",
    defenseName: "flex items-center gap-3 text-4xl/[42px] font-bold text-white",
    medallion:
      "flex h-18.5 w-15 shrink-0 items-center justify-center rounded-[30px] border-3 border-card-border bg-linear-to-b/srgb from-defense-medallion-from to-defense-medallion-to",
    defenseIcon: "size-10 shrink-0 text-defense-icon",
    defenseText: "mt-2 text-[30px]/[35px] text-cream-300",
  },
  variants: {
    faceDown: { true: { root: "gap-3" } },
    filled: {
      true: {
        pip: "bg-linear-to-b/srgb from-gold-260 to-gold-510 ring-2 ring-rare-ring-edge",
      },
      false: { pip: "bg-iron-910 shadow-socket" },
    },
  },
  defaultVariants: { faceDown: false, filled: false },
});
