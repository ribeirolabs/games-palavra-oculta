import { tv } from "tailwind-variants";

// Buttons and their read-only labels share a slot: `enabled:` only matches the button.
const focus =
  "enabled:cursor-pointer focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-gold-260";

// Positions are tv-shop's, on the 1920×1080 stage, kept from the centre line
// and, below the header, from the bottom, so a larger stage only adds room. tailwind-merge isn't
// installed, so no two variants set the same property on a slot.
export const shop = tv({
  slots: {
    root: "relative size-full overflow-hidden font-ui",
    backdrop: "absolute inset-0 bg-iron-975/[.985]",
    floor:
      "absolute inset-x-0 bottom-0 h-123 border-t-8 border-brass-420 texture-wood shadow-floor [--wood-stop:85%] [--wood-y:30%]",
    // Clear of the ring on both sides, so the line stays centered.
    header: "absolute inset-x-82 top-6.5 text-center",
    title:
      "font-title text-[66px]/[76px] font-medium whitespace-nowrap text-cream-130",
    name: "inline-block max-w-115 truncate align-bottom",
    points: "text-[36px]/[46px] text-cream-300",
    score: "font-bold text-gold-260",
    ring: "absolute top-6.5 left-[calc(50%+632px)]",
    options:
      "absolute top-[calc(100%-916px)] left-[calc(50%-754px)] flex gap-11",
    option: "flex w-86 flex-col items-center gap-3",
    pick: "block cursor-pointer rounded-[41px] focus-visible:ring-4 focus-visible:ring-gold-260 focus-visible:outline-none",
    zoom: "relative [zoom:1.85]",
    tag: "absolute top-1.75 right-1.75 flex h-11.5 w-13.5 items-center justify-center rounded-tr-[15px] rounded-bl-[15px] font-title text-[33px]/[46px] font-medium text-price-text",
    keeps: "flex h-23 items-center justify-center gap-4.5 whitespace-nowrap",
    keepsLabel: "text-[34px]/[39px] text-cream-300",
    keepsValue: "text-[84px]/[92px] font-bold text-cream-65",
    short: "text-[40px]/[92px] font-bold text-brass-305",
    divider:
      "absolute top-[calc(100%-332px)] left-[calc(50%-754px)] h-0.5 w-377 bg-brass-595",
    hand: "absolute top-[calc(100%-292px)] left-[calc(50%-754px)] flex h-63 w-377 items-center gap-4.5",
    held: "relative shrink-0",
    slot: "h-63 w-46.5 shrink-0 rounded-[22px] bg-wood-910 shadow-slot",
    mark: `idle-float absolute -top-3 -right-3 flex size-14 items-center justify-center rounded-full border-4 border-ink bg-wrong-585 ${focus}`,
    note: "ml-11.5 max-w-120 min-w-0 flex-1",
    noteTitle: "text-[46px]/[54px] font-bold text-cream-65",
    noteHint: "mt-2 text-[36px]/[44px] text-cream-300",
    actions: "ml-auto flex shrink-0 items-center gap-6",
    skip: `flex items-center gap-4.5 text-[52px]/[60px] font-bold whitespace-nowrap text-gold-260 ${focus}`,
    back: `flex h-15 items-center rounded-[14px] border-3 border-iron-685 px-5 text-[30px]/[1.1] font-bold whitespace-nowrap text-cream-300 ${focus}`,
  },
  variants: {
    rare: {
      true: { tag: "bg-linear-to-b from-rare-frame-from to-rare-frame-via" },
      false: { tag: "bg-brass-420" },
    },
    /** Out of reach, or not the option chosen at the discard step. */
    dimmed: {
      true: { zoom: "brightness-36 saturate-60" },
      // Turns about the card's center, so it stays on its face.
      false: {
        tag: "idle-shown origin-[-32px_119px] [--idle-depth:800px]",
      },
    },
    /** After a purchase only the hand, its line and Continuar show. The rest keeps its place, where anim-shop-skip finds it. */
    bought: {
      true: {
        header: "invisible",
        options: "invisible",
        divider: "invisible",
      },
    },
    /** The other options' "fica com" at the discard step. */
    faded: {
      true: { keeps: "opacity-35" },
    },
  },
  defaultVariants: { rare: false, dimmed: false, faded: false },
});

export const bought = tv({
  slots: {
    root: "relative size-full overflow-hidden font-ui",
    backdrop: "absolute inset-0 bg-iron-975/96",
    floor:
      "absolute inset-x-0 bottom-0 h-101 border-t-8 border-brass-420 texture-wood shadow-floor [--wood-stop:85%] [--wood-y:30%]",
    info: "absolute inset-y-0 right-[calc(50%-860px)] left-[calc(50%-276px)] flex flex-col justify-center gap-4",
    row: "flex items-center justify-between gap-8",
    line: "min-w-0 truncate font-title text-[50px]/[60px] font-medium text-cream-130",
    total: "flex items-baseline gap-4.5 font-bold whitespace-nowrap",
    score: "text-[96px]/[96px] text-cream-65",
    delta: "text-[54px]/[96px] text-gold-260",
    text: "text-[40px]/[50px] text-balance text-cream-65",
    strong: "font-bold text-gold-260",
    faceDown: "text-[38px]/[44px] font-bold whitespace-nowrap text-gold-260",
    card: "absolute top-[calc(100%-784px)] left-[calc(50%-860px)]",
    zoom: "[zoom:1.5]",
  },
});
