import { tv, type VariantProps } from "tailwind-variants";

// Every class is set once per combination, so no class merging is needed.
// Inside `content`, positions are from the card's outer edge, so the thicker
// rare border never moves the medallion or the label.
export const card = tv({
  slots: {
    root: "relative block shrink-0 text-left font-ui",
    // All the card draws, and all that moves at rest: scenes move and measure the root.
    face: "absolute inset-0 rounded-[inherit]",
    frame:
      "absolute inset-0 overflow-hidden bg-linear-to-b/srgb bg-clip-padding",
    content: "absolute",
    medallion: "absolute flex items-center justify-center bg-linear-to-b/srgb",
    icon: "shrink-0",
    label: "absolute text-center font-bold",
    text: "absolute inset-x-8.25 top-69.25 flex h-34 items-center justify-center text-center text-[27px]/[33px] text-balance whitespace-pre-line text-cream-65",
    footer:
      "absolute inset-x-10.75 bottom-7.25 flex items-center justify-between border-t-2 border-rare-ornament/45 pt-2.5 text-[24px]/[30px]",
    diamonds: "text-back-uncommon-mark",
    rays: "absolute overflow-hidden [mask-image:linear-gradient(#000_70%,transparent)]",
    beams: "absolute texture-rays",
    ornament: "absolute text-rare-ornament",
    hatch: "absolute",
    pips: "absolute bottom-0 left-1/2 flex -translate-x-1/2 translate-y-1/2",
    pip: "rounded-[5px]",
    glow: "idle-glow pointer-events-none absolute inset-0 rounded-[inherit]",
  },
  variants: {
    look: {
      attack: { icon: "text-attack-icon", footer: "text-attack-icon" },
      reaction: {
        frame: "from-reaction-from to-reaction-to",
        icon: "text-reaction-icon",
        footer: "text-reaction-icon",
      },
      defense: {
        frame: "from-defense-from to-defense-to",
        icon: "text-defense-icon",
        footer: "text-defense-icon",
      },
      advantage: { icon: "text-advantage-icon", footer: "text-advantage-icon" },
      backDefense: {
        frame: "from-defense-from to-defense-to",
        medallion: "from-defense-medallion-from to-defense-medallion-to",
        icon: "text-defense-icon",
        hatch: "text-defense-hatch opacity-30",
      },
      backCommon: {
        frame: "from-back-common-from to-back-common-to",
        medallion: "from-back-medallion-from to-back-medallion-to",
        icon: "text-back-common-mark",
        hatch: "text-back-common-hatch opacity-20",
      },
      backUncommon: {
        frame: "from-back-uncommon-from to-back-uncommon-to",
        medallion: "from-back-medallion-from to-back-medallion-to",
        icon: "text-back-uncommon-mark",
        hatch: "text-back-uncommon-hatch opacity-20",
      },
      backRare: {
        frame: "from-back-rare-from to-back-rare-to",
        medallion: "from-advantage-medallion-from to-advantage-medallion-to",
        icon: "text-back-rare-mark",
        beams: "[--rays-alpha:.16]",
      },
    },
    rare: {
      // The gold border is the face's gradient, seen through the frame's transparent border.
      true: {
        face: "bg-linear-165/srgb from-rare-frame-from via-rare-frame-via via-45% to-rare-frame-to",
        frame: "border-transparent",
        label: "text-card-label-rare",
      },
      false: { label: "text-card-label" },
    },
    size: {
      mini: {
        root: "h-19 w-11.25 rounded-lg",
        frame: "flex items-center justify-center rounded-lg shadow-card-mini",
        icon: "size-8.5",
        pips: "gap-0.5",
        pip: "h-1 w-2.25 ring-1",
      },
      row: {
        root: "h-8.5 w-5.5 rounded-[5px]",
        frame: "flex items-center justify-center rounded-[5px] ring-1 ring-ink",
        icon: "size-[15px]",
        pips: "gap-0.5",
        pip: "h-[3px] w-[5px] ring-1",
      },
      hand: {
        root: "h-63 w-46.5 rounded-[22px]",
        frame: "rounded-[22px] shadow-card outline-3 outline-ink",
        medallion: "top-6.25 left-10 h-32 w-26.5 rounded-[53px]",
        icon: "size-19",
        label:
          "inset-x-3.25 top-39.5 flex h-18 items-center justify-center text-balance",
        rays: "inset-x-3 top-3 h-37.5 rounded-[13px]",
        beams: "-top-10.75 -left-7.25 h-60 w-55",
        ornament: "top-1.75 left-1.75 h-59.5 w-43",
        hatch: "top-1.75 left-1.75 h-59.5 w-43",
        pips: "gap-1.5",
        pip: "h-2.5 w-6.5 ring-2",
      },
      panel: {
        root: "h-28.5 w-full rounded-[11px]",
        frame: "rounded-[11px] border-3 shadow-card-soft outline-2 outline-ink",
        content: "inset-0",
        medallion: "top-2 left-1/2 h-14.5 w-12 -translate-x-1/2 rounded-3xl",
        icon: "size-8.5",
        // The room under the medallion holds two lines.
        label:
          "inset-x-0.5 top-16.5 bottom-0 flex items-center justify-center text-balance",
        rays: "inset-x-0 top-0 bottom-[45%]",
        // Centered on the medallion, and bigger than the widest card.
        beams: "top-9.25 left-1/2 size-65 -translate-1/2 [--rays-fade:100%]",
        pips: "gap-[3px]",
        pip: "h-[7px] w-4 ring-1",
      },
      detail: {
        root: "h-125 w-90 rounded-[30px]",
        frame: "rounded-[30px] to-88% shadow-card outline-3 outline-ink",
        label: "inset-x-4.75 top-56.25 text-[38px]/[46px]",
        rays: "inset-x-4.5 top-4.5 h-53.5 rounded-[22px]",
        beams: "-top-16.25 -left-3.5 h-85 w-88 [--rays-fade:52%]",
        ornament: "top-2.25 left-2.25 h-120.5 w-85.5",
        hatch: "top-2.25 left-2.25 h-120.5 w-85.5",
        pips: "gap-2",
        pip: "h-4 w-10 ring-2",
      },
    },
    // One of four places, for the name's size only.
    narrow: { true: {}, false: {} },
    disabled: {
      true: { root: "opacity-32" },
    },
    idle: {
      float: { face: "idle-float" },
      mini: { face: "idle-mini" },
      shown: { face: "idle-shown" },
    },
    filled: {
      true: {
        pip: "bg-linear-to-b/srgb from-gold-260 to-gold-510 ring-rare-ring-edge",
      },
      // ponytail: one arbitrary inset shadow; no theme token has it without the socket ring.
      false: {
        pip: "bg-iron-910 inset-shadow-[0_2px_4px_rgb(0_0_0/0.8)] ring-brass-700",
      },
    },
  },
  compoundVariants: [
    // Seen from 4.3 times its width.
    { size: "hand", idle: "shown", class: { face: "[--idle-depth:800px]" } },
    { size: "detail", idle: "shown", class: { face: "[--idle-depth:1548px]" } },

    // Names: smaller in a narrow panel card, bigger on a hand card drawn smaller.
    { size: "hand", narrow: false, class: { label: "text-[32px]/[33px]" } },
    { size: "hand", narrow: true, class: { label: "text-[37px]/[37px]" } },
    { size: "panel", narrow: false, class: { label: "text-[15px]/4" } },
    { size: "panel", narrow: true, class: { label: "text-[14px]/4" } },

    // Frame gradient: attack and advantage are darker when rare.
    {
      look: "attack",
      rare: false,
      class: { frame: "from-attack-from to-attack-to" },
    },
    {
      look: "attack",
      rare: true,
      class: { frame: "from-attack-rare-from to-attack-rare-to" },
    },
    {
      look: "advantage",
      rare: false,
      class: { frame: "from-advantage-from to-advantage-to" },
    },
    {
      look: "advantage",
      rare: true,
      class: { frame: "from-advantage-rare-from to-advantage-rare-to" },
    },

    // Border, and the content box that starts at the border's outer edge.
    {
      size: "mini",
      rare: false,
      disabled: false,
      class: { frame: "border-3 border-brass-305" },
    },
    {
      size: "mini",
      rare: false,
      disabled: true,
      class: { frame: "border-3 border-brass-700" },
    },
    { size: "mini", rare: true, class: { frame: "border-5" } },
    {
      size: "row",
      rare: false,
      disabled: false,
      class: { frame: "border-2 border-brass-305" },
    },
    {
      size: "row",
      rare: false,
      disabled: true,
      class: { frame: "border-2 border-brass-700" },
    },
    { size: "row", rare: true, class: { frame: "border-2" } },
    {
      size: "panel",
      rare: false,
      disabled: false,
      class: { frame: "border-card-border" },
    },
    {
      size: "panel",
      rare: false,
      disabled: true,
      class: { frame: "border-brass-700" },
    },
    {
      size: "hand",
      rare: false,
      disabled: false,
      class: { frame: "border-7 border-card-border" },
    },
    {
      size: "hand",
      rare: false,
      disabled: true,
      class: { frame: "border-7 border-brass-700" },
    },
    { size: "hand", rare: false, class: { content: "-inset-1.75" } },
    {
      size: "hand",
      rare: true,
      class: { frame: "border-9", content: "-inset-2.25" },
    },
    {
      size: "detail",
      rare: false,
      disabled: false,
      class: { frame: "border-9 border-card-border" },
    },
    {
      size: "detail",
      rare: false,
      disabled: true,
      class: { frame: "border-9 border-brass-700" },
    },
    { size: "detail", rare: false, class: { content: "-inset-2.25" } },
    {
      size: "detail",
      rare: true,
      class: { frame: "border-12", content: "-inset-3" },
    },

    // Medallion: a plain dark oval, the rare ring, or the back's brass rim.
    {
      look: ["attack", "reaction", "defense", "advantage"],
      rare: false,
      class: { medallion: "from-black/26 to-black/46 shadow-medallion" },
    },
    {
      look: "attack",
      rare: true,
      class: { medallion: "from-attack-medallion-from to-attack-medallion-to" },
    },
    {
      look: "reaction",
      rare: true,
      class: {
        medallion: "from-reaction-medallion-from to-reaction-medallion-to",
      },
    },
    {
      look: "advantage",
      rare: true,
      class: {
        medallion: "from-advantage-medallion-from to-advantage-medallion-to",
      },
    },
    { size: "hand", rare: true, class: { medallion: "shadow-medallion-rare" } },
    {
      size: "panel",
      rare: true,
      class: {
        medallion:
          "ring-2 ring-rare-ring outline-1 outline-offset-2 outline-rare-ring-edge",
      },
    },
    {
      size: "detail",
      rare: true,
      class: { medallion: "shadow-medallion-rare-lg" },
    },
    {
      look: ["backDefense", "backCommon", "backUncommon"],
      size: "hand",
      class: { medallion: "border-3 border-card-border" },
    },

    // At detail size, a back has no label and one big medallion.
    {
      look: ["attack", "reaction", "defense", "advantage"],
      size: "detail",
      class: {
        medallion: "top-7.75 left-26.25 h-46 w-37.5 rounded-[75px]",
        icon: "size-26",
      },
    },
    {
      look: ["backDefense", "backCommon", "backUncommon", "backRare"],
      size: "detail",
      class: {
        medallion: "top-23 left-18.5 h-79 w-53 rounded-[106px]",
        icon: "size-39.5",
      },
    },
    {
      look: ["backDefense", "backCommon", "backUncommon"],
      size: "detail",
      class: { medallion: "border-4 border-card-border" },
    },

    // Rays: a little brighter on a card at hand size than on the details card.
    {
      look: ["attack", "reaction", "advantage"],
      size: ["hand", "panel"],
      class: { beams: "[--rays-alpha:.28]" },
    },
  ],
  defaultVariants: {
    size: "hand",
    rare: false,
    narrow: false,
    disabled: false,
    filled: false,
  },
});

export type CardVariants = VariantProps<typeof card>;
