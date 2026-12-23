import { tv } from "tailwind-variants";

// Values from tv-round and host-panel. tailwind-merge isn't installed, so no two variants set
// the same property on a slot: each look is one compound variant.
export const panel = tv({
  slots: {
    root: "relative flex flex-none flex-col",
    header: "flex items-center justify-between",
    title: "flex min-w-0 flex-1 items-center",
    name: "truncate",
    points: "flex flex-none items-baseline font-ui font-bold",
    score: "",
    gain: "text-gold-260",
    line: "h-0.5 flex-none",
    /** The light that crosses the current player's panel, under the countdown's disc. */
    light: "pointer-events-none absolute inset-0 overflow-hidden",
    beam: "idle-light absolute inset-y-0 left-0 w-[250%]",
    /** While the plate slides: the panel's stone, last in it, under the plate and the content. */
    stone:
      "pointer-events-none absolute inset-x-0 top-0 h-47 border-b-6 border-ink shadow-panel",
    /** The wooden plate the row moves from player to player: wood, light and bar. */
    plate: "relative h-53.5 w-110 texture-wood shadow-float",
    body: "",
    well: "flex flex-none items-center",
    empty: "flex-none",
    who: "",
    label: "flex-none font-ui text-sm/6 whitespace-nowrap",
    counters: "flex",
    counter: "flex items-center",
    letterBox: "flex flex-none justify-center",
    letterIcon: "",
    guessIcon: "",
    count: "font-ui font-bold",
    /** An away player's chair, in the counters' place; on the TV, over the word. */
    away: "text-iron-320",
    awayIcon: "",
    marks: "flex flex-none items-center",
    /** Each mark owns the gap after it: `mark` to the next, `toName` for the last that stays. */
    mark: "relative flex flex-none",
    toName: "relative flex flex-none",
    // The design crops the curse art to 74 of its 80 units: it is drawn larger,
    // and the negative margin gives it the same room as the others.
    curse: "",
    block: "",
    toll: "",
    pressure: "",
  },
  variants: {
    layout: { tv: {}, admin: {} },
    current: { true: {}, false: {} },
    /** Out of the round, or away. */
    out: { true: {}, false: {} },
    /** Out of the round keeps the Block's red; away greys every mark. */
    away: {
      true: { block: "text-iron-480" },
      false: { block: "text-wrong-255" },
    },
    /** Admin only: the attack's target, choosing a defense. */
    answering: { true: {}, false: {} },
    /** Admin only: the player guessing with Cut In. */
    guessing: { true: {}, false: {} },
    /** Admin only: a shorter row in a short window. */
    dense: { true: {}, false: {} },
    /** Three marks or more: smaller and closer, to leave the name some room. */
    many: { true: {}, false: {} },
    /** On the TV, the row's plate is sliding, so the stone is a layer and the wood is the plate's. In the admin's list, the list draws the wood. */
    plated: { true: {}, false: {} },
  },
  compoundVariants: [
    {
      layout: "tv",
      current: false,
      class: {
        root: "h-47 w-80 border-b-6 px-[15px] pt-2",
        header: "h-12 gap-3",
        name: "min-w-0 flex-1 font-title text-[38px]/12 font-medium",
        score: "text-[46px]/12",
        line: "mt-1.5 mb-[9px]",
        body: "flex items-stretch gap-[11px]",
        well: "h-24 gap-1 rounded-xl border border-ink px-1.5",
        empty: "h-19 w-11.25",
        counters: "m-auto flex-col gap-1.5",
        away: "m-auto flex flex-col items-center gap-0.5 font-ui text-[30px]/[34px] font-bold",
        awayIcon: "size-13.5",
        counter: "gap-2.5",
        letterBox: "w-[62px]",
        letterIcon: "size-11",
        guessIcon: "h-11 w-[62px]",
        count: "text-[46px]/11",
      },
    },
    {
      layout: "tv",
      current: true,
      class: {
        root: "h-53.5 w-110 px-[26px] pt-[18px] font-ui text-cream-145",
        name: "min-w-0 flex-1 text-[50px]/[58px] font-bold",
        points: "gap-3",
        score: "text-[60px]/[58px]",
        gain: "text-[40px]/[58px]",
        line: "my-3.5 bg-brass-470",
        body: "grid h-[66px] grid-cols-[1fr_auto_1fr] items-center",
        counter: "gap-2",
        letterIcon: "size-[42px]",
        guessIcon: "h-[42px] w-[59px]",
        count: "text-[47px]/[42px]",
      },
    },
    {
      layout: "tv",
      current: false,
      out: false,
      class: {
        name: "text-cream-300",
        score: "text-cream-110",
        line: "bg-brass-470",
        well: "bg-iron-910 shadow-well",
        counters: "text-cream-145",
        marks: "text-cream-300",
      },
    },
    {
      layout: "tv",
      current: false,
      out: true,
      class: {
        name: "text-iron-480",
        score: "text-iron-480",
        line: "bg-iron-740",
        well: "bg-ink shadow-well-out",
        counters: "text-iron-480",
        marks: "text-iron-480",
      },
    },
    // At rest each panel is its own stone or wood; while the plate slides the
    // row draws the wood, and each panel its stone in a layer under it.
    {
      layout: "tv",
      current: false,
      plated: false,
      class: { root: "border-ink shadow-panel" },
    },
    {
      layout: "tv",
      current: false,
      plated: true,
      class: { root: "border-transparent" },
    },
    {
      layout: "tv",
      current: false,
      out: false,
      plated: false,
      class: { root: "texture-panel" },
    },
    {
      layout: "tv",
      current: false,
      out: true,
      plated: false,
      class: { root: "bg-linear-to-b from-stone to-ink" },
    },
    {
      layout: "tv",
      out: false,
      class: { stone: "texture-panel" },
    },
    {
      layout: "tv",
      out: true,
      class: { stone: "bg-linear-to-b from-stone to-ink" },
    },
    {
      layout: "tv",
      current: true,
      plated: false,
      // Above both neighbours while it shakes.
      class: { root: "idle-shake texture-wood shadow-float data-hurry:z-1" },
    },
    {
      layout: "tv",
      plated: true,
      // Above the plate, which is above the stone.
      class: {
        header: "relative z-2",
        line: "relative z-2",
        body: "relative z-2",
        stone: "z-0",
      },
    },
    {
      layout: "admin",
      class: {
        root: "justify-between rounded-lg border-l-4 pr-2.5 pl-3",
        header: "gap-1.5",
        // When the name and its note don't fit on one line, the note gives way:
        // it wraps onto a hidden second line. Then the name is cut.
        who: "flex h-6 min-w-0 flex-1 flex-wrap items-center gap-x-1.5 overflow-hidden",
        name: "max-w-full font-title text-xl/6 font-medium",
        points: "gap-1.5",
        gain: "text-[15px]/5",
        line: "hidden",
        body: "flex items-center gap-[7px]",
        well: "gap-[3px] rounded-[7px] p-1",
        empty: "h-8.5 w-5.5",
        counters: "ml-auto flex-none gap-[7px]",
        away: "ml-auto flex-none",
        awayIcon: "size-5.5",
        counter: "gap-1",
        letterIcon: "size-[17px]",
        guessIcon: "h-[17px] w-[25px]",
        count: "text-[17px]/5",
        curse: "-m-[0.5px] size-[18px]",
        block: "size-[17px]",
        toll: "size-[17px]",
        pressure: "size-[17px]",
      },
    },
    {
      layout: "admin",
      dense: false,
      class: {
        root: "min-h-22 gap-0.5 py-[7px]",
        score: "text-[27px]/[30px]",
      },
    },
    {
      layout: "admin",
      dense: true,
      class: {
        root: "min-h-22 gap-0.5 py-[7px] [@media(max-height:860px)]:min-h-18.5 [@media(max-height:860px)]:gap-0 [@media(max-height:860px)]:py-[3px]",
        score: "text-[27px]/[30px] [@media(max-height:860px)]:leading-6",
      },
    },
    {
      layout: "admin",
      current: true,
      class: { label: "text-gold-260" },
    },
    // The list's wood slides under the rows' content: the current row leaves its own to it.
    {
      layout: "admin",
      current: true,
      plated: false,
      class: {
        root: "border-gold-260 texture-wood [--wood-stop:85%] [--wood-to:var(--color-price-text)]",
      },
    },
    {
      layout: "admin",
      current: true,
      plated: true,
      class: { root: "border-transparent" },
    },
    {
      layout: "admin",
      plated: true,
      class: { header: "relative z-2", body: "relative z-2" },
    },
    {
      layout: "admin",
      current: false,
      answering: false,
      guessing: false,
      class: { root: "border-iron-750", label: "text-iron-320" },
    },
    {
      layout: "admin",
      current: false,
      guessing: true,
      class: { root: "border-steel-375", label: "text-steel-235" },
    },
    {
      layout: "admin",
      current: false,
      answering: true,
      class: { root: "border-wrong-375", label: "text-wrong-265" },
    },
    {
      layout: "admin",
      current: false,
      out: false,
      class: { root: "bg-linear-to-b from-iron-800 to-iron-870" },
    },
    {
      layout: "admin",
      out: true,
      class: {
        root: "bg-iron-940",
        name: "text-iron-480",
        score: "text-iron-480",
        well: "bg-ink shadow-well-sm-out",
        counters: "text-iron-480",
        marks: "text-iron-480",
      },
    },
    {
      layout: "admin",
      out: false,
      class: {
        name: "text-cream-145",
        score: "text-cream-145",
        well: "bg-iron-910 shadow-well-sm",
        counters: "text-cream-145",
        marks: "text-cream-145",
      },
    },
    {
      layout: "tv",
      current: false,
      many: false,
      class: {
        mark: "me-2.5",
        toName: "me-2.5",
        curse: "-m-[1.5px] size-[39px]",
        block: "size-9",
        toll: "size-9",
        pressure: "size-9",
      },
    },
    {
      layout: "tv",
      current: false,
      many: true,
      class: {
        mark: "me-1",
        toName: "me-2.5",
        curse: "-m-[1.25px] size-[32.5px]",
        block: "size-7.5",
        toll: "size-7.5",
        pressure: "size-7.5",
      },
    },
    {
      layout: "tv",
      current: true,
      many: false,
      class: {
        mark: "me-3.5",
        toName: "me-3.5",
        curse: "-m-[2px] size-[50px]",
        block: "size-[46px]",
        toll: "size-[46px]",
        pressure: "size-[46px]",
      },
    },
    {
      layout: "tv",
      current: true,
      many: true,
      class: {
        mark: "me-1.5",
        toName: "me-3.5",
        curse: "-m-[1.5px] size-[41px]",
        block: "size-9.5",
        toll: "size-9.5",
        pressure: "size-9.5",
      },
    },
    {
      layout: "admin",
      many: false,
      class: { mark: "me-1.5", toName: "me-1.5" },
    },
    {
      layout: "admin",
      many: true,
      class: { mark: "me-[3px]", toName: "me-1.5" },
    },
  ],
  defaultVariants: {
    layout: "tv",
    current: false,
    out: false,
    away: false,
    answering: false,
    guessing: false,
    dense: false,
    many: false,
    plated: false,
  },
});
