import { tv } from "tailwind-variants";

// No class merging here: each class is set once per combination.

/** The big card and, beside it, the owner, the expiry and the card's rules. */
export const cardDetails = tv({
  slots: {
    root: "",
    backdrop: "",
    band: "",
    cardSlot: "",
    card: "",
    text: "",
    info: "flex flex-col font-ui",
    head: "flex items-center justify-between gap-6",
    owner:
      "min-w-0 truncate font-title text-[46px]/14 font-medium text-cream-130",
    expiry:
      "flex shrink-0 items-center font-bold whitespace-nowrap text-gold-260",
    hourglass: "block shrink-0 fill-gold-260",
    pips: "flex",
    pip: "",
    sections: "flex",
    section: "min-w-0 border-l-3 border-brass-470",
    sectionTitle: "font-bold text-brass-300",
    sectionText: "",
    faceDownTitle:
      "shrink-0 text-4xl/11 font-bold whitespace-nowrap text-defense-icon",
    intro: "",
    introLead: "font-bold text-gold-260",
    defenses: "",
    defense: "min-w-0",
    defenseName: "flex items-center font-bold text-white",
    medallion:
      "flex shrink-0 items-center justify-center border-card-border bg-linear-to-b/srgb from-defense-medallion-from to-defense-medallion-to",
    defenseIcon: "shrink-0 text-defense-icon",
    defenseText: "",
    close: "",
    closeIcon: "block shrink-0",
  },
  variants: {
    layout: {
      // The full-stage overlay, from tv-card-details.
      stage: {
        root: "relative size-full",
        backdrop: "absolute inset-0 bg-iron-975/96",
        band: "absolute inset-x-0 bottom-0 h-[404px] border-t-8 border-brass-420 texture-wood shadow-floor [--wood-stop:85%] [--wood-y:30%]",
        cardSlot: "absolute top-[calc(100%-784px)] left-[calc(50%-860px)]",
        expiry: "gap-3.5 text-4xl/11",
        hourglass: "size-9.5",
        pips: "gap-2",
        pip: "h-4 w-10 rounded-[5px]",
        card: "idle-single [zoom:1.5]",
        text: "absolute inset-y-0 right-[calc(50%-860px)] left-[calc(50%-276px)] flex flex-col justify-center pt-3.5 pb-5",
        sections: "gap-7",
        section: "flex-1 pl-[22px]",
        sectionTitle: "text-[34px]/[42px]",
        sectionText: "mt-1.5 text-[34px]/[42px] text-cream-65",
        intro: "text-[34px]/[42px] text-cream-65",
        defenses: "flex gap-[22px]",
        defense: "flex-1",
        defenseName: "gap-3 text-4xl/[42px]",
        medallion: "h-18.5 w-15 rounded-[30px] border-3",
        defenseIcon: "size-10",
        defenseText: "mt-2 text-[30px]/[35px] text-cream-300",
        // single-screen's stone X at the stage's top right, over the backdrop.
        close:
          "absolute top-10 right-10 flex size-22 cursor-pointer items-center justify-center rounded-[14px] border-2 border-iron-570 bg-linear-to-b from-iron-740 to-iron-840 text-cream-100 shadow-drop-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
        closeIcon: "size-11",
      },
      // The admin's center column, from host-panel's "Carta aberta na TV".
      admin: {
        // Beside the text, which goes under it in a narrow center.
        root: "flex flex-wrap items-start gap-x-12 gap-y-6 pt-2.5",
        // 228×317.
        card: "[zoom:.634]",
        // Only the expiry: the moment header above already names the owner.
        expiry: "gap-2 text-sm/[18px]",
        hourglass: "size-4",
        pips: "gap-1",
        pip: "h-[7px] w-4 rounded-[3px]",
        text: "min-w-0 flex-[1_1_280px]",
        info: "gap-4",
        sections: "flex-col gap-4",
        section: "pl-3",
        sectionTitle: "text-sm/[18px]",
        sectionText: "text-[17px]/[23px] text-cream-100",
        intro: "text-[17px]/[23px] text-cream-100",
        defenses:
          "grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-x-4 gap-y-3",
        defenseName: "gap-2 text-[17px]/[23px]",
        medallion: "h-[35px] w-[29px] rounded-[15px] border-2",
        defenseIcon: "size-[19px]",
        defenseText: "mt-0.5 text-sm/[18px] text-cream-300",
      },
    },
    faceDown: { true: {}, false: {} },
    filled: {
      true: {
        pip: "bg-linear-to-b/srgb from-gold-260 to-gold-510 ring-2 ring-rare-ring-edge",
      },
      false: { pip: "bg-iron-910 shadow-socket" },
    },
  },
  compoundVariants: [
    { layout: "stage", faceDown: false, class: { info: "gap-[22px]" } },
    { layout: "stage", faceDown: true, class: { info: "gap-3" } },
  ],
  defaultVariants: { layout: "stage", faceDown: false, filled: false },
});
