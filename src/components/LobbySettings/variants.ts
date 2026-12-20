import { tv } from "tailwind-variants";

/** The iron panel with the brass top line (lobby.html, "Partida"). */
export const panel = tv({
  slots: {
    base: "@container border-t-4 border-brass-420 texture-panel text-cream-145 shadow-panel-raised",
    // Its own element, because a container can't use its own cqi.
    inner: "px-[clamp(16px,5cqi,32px)] py-5.5",
    header: "mb-2.5 border-b-2 border-brass-470 pb-2",
    title: "font-title text-[32px] leading-10 font-medium text-cream-130",
    more: "mt-1 border-t-2 border-brass-470",
  },
});

export const row = tv({
  slots: {
    base: "flex items-start gap-4 py-1.5",
    label: "flex min-h-12 items-center text-[22px]/[26px]",
    // Reversed, so the main choice (last) stays beside the label and its
    // detail wraps to the line below.
    controls:
      "flex min-w-min flex-1 flex-wrap-reverse items-center justify-end gap-x-4.5 gap-y-2.5",
    /** Controls that wrap together, as one detail. */
    detail: "flex flex-wrap items-center justify-end gap-x-4.5 gap-y-2.5",
  },
});

/** The raised iron button: stepper "−"/"+" and Abrir na TV. */
export const ironButton = tv({
  base: "flex h-12 flex-none cursor-pointer items-center justify-center rounded-[10px] border border-ink bg-linear-to-b from-iron-720 to-iron-840 shadow-button focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260 disabled:cursor-default disabled:opacity-35",
  variants: {
    shape: {
      square: "w-12",
      wide: "gap-3 rounded-xl px-4 text-[19px] font-bold whitespace-nowrap text-cream-145",
    },
  },
  defaultVariants: { shape: "square" },
});

export const stepper = tv({
  slots: {
    base: "flex items-center gap-2",
    value: "text-center leading-12 font-bold whitespace-nowrap text-cream-100",
  },
  variants: {
    wide: {
      true: { value: "min-w-[110px]" },
      false: { value: "min-w-[50px]" },
    },
    text: {
      true: { value: "text-[22px]" },
      false: { value: "text-[28px]" },
    },
  },
  defaultVariants: { wide: false, text: false },
});

/** The dark well holding option buttons. */
export const segmentGroup = tv({
  base: "flex h-12 gap-1 rounded-[11px] border border-ink bg-iron-910 p-[3px] shadow-well-md",
});

export const segment = tv({
  base: "h-10 cursor-pointer rounded-lg text-[19px] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
  variants: {
    selected: {
      true: "bg-linear-to-b from-gold-260 to-gold-470 text-wood-900 shadow-lift",
      false: "bg-transparent text-brass-305",
    },
    size: {
      sm: "px-3.5",
      md: "px-4.5",
      lg: "px-5.5",
    },
  },
  defaultVariants: { selected: false, size: "md" },
});

export const toggle = tv({
  slots: {
    base: "flex h-12 cursor-pointer items-center gap-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
    track:
      "relative block h-[38px] w-[72px] rounded-full border border-ink shadow-toggle",
    knob: "absolute top-1 size-7 rounded-full shadow-lift",
    label: "min-w-[104px] text-left text-[22px] font-bold",
  },
  variants: {
    on: {
      true: {
        track: "bg-brass-680",
        knob: "right-1 bg-linear-to-b from-gold-145 to-gold-375",
        label: "text-gold-260",
      },
      false: {
        track: "bg-iron-910",
        knob: "left-1 bg-defense-hatch",
        label: "text-iron-350",
      },
    },
  },
});

export const tvStatus = tv({
  slots: {
    base: "flex items-center gap-2.5 text-[19px] font-bold whitespace-nowrap",
    dot: "size-3 flex-none rounded-full",
  },
  variants: {
    connected: {
      true: { base: "text-correct-265", dot: "bg-correct-265" },
      false: { base: "text-wrong-245", dot: "bg-wrong-375" },
    },
  },
});
