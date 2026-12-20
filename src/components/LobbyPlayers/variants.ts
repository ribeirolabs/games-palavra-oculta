import { tv } from "tailwind-variants";

export const panel = tv({
  slots: {
    base: "@container border-t-4 border-brass-420 texture-panel shadow-panel-raised",
    // Its own element, because a container can't use its own cqi.
    inner: "flex flex-col px-[clamp(16px,5cqi,32px)] py-5.5",
    header:
      "mb-2.5 flex items-baseline justify-between border-b-2 border-brass-470 pb-2",
    title: "font-title text-[32px]/10 font-medium text-cream-130",
    count: "text-xl text-iron-310",
    list: "flex flex-col",
  },
});

export const row = tv({
  slots: {
    base: "flex items-center gap-2 border-y-2 @max-[430px]:gap-1",
    handle:
      "flex size-11 flex-none cursor-grab items-center justify-center rounded-md text-brass-470 outline-none focus-visible:ring-2 focus-visible:ring-gold-260 @max-[430px]:w-8",
    number: "w-5 flex-none text-center text-xl font-bold text-iron-350",
    remove:
      "flex size-12 flex-none items-center justify-center rounded-md text-brass-305 outline-none focus-visible:ring-2 focus-visible:ring-gold-260 @max-[430px]:w-10",
  },
  variants: {
    // The design shrinks the rows when the list is full, so 8 fit the panel.
    compact: { false: { base: "h-16.5" }, true: { base: "h-14" } },
    dragging: { true: { base: "opacity-40" } },
    // Where the dragged row lands: above the row when moving up, below when moving down.
    dropTarget: {
      none: { base: "border-transparent" },
      above: { base: "border-t-gold-260 border-b-transparent" },
      below: { base: "border-t-transparent border-b-gold-260" },
    },
  },
  defaultVariants: { compact: false, dragging: false, dropTarget: "none" },
});

export const nameField = tv({
  base: "min-w-0 flex-1 rounded-[10px] border bg-iron-910 px-4 font-title font-medium text-ellipsis text-cream-100 shadow-well-md outline-none @max-[430px]:px-3",
  variants: {
    compact: {
      false: "h-14.5 text-3xl @max-[430px]:text-[26px]",
      true: "h-12 text-[26px]",
    },
    invalid: {
      false: "border-ink focus:border-gold-260",
      true: "border-wrong-375 inset-ring-2 inset-ring-wrong-375",
    },
  },
  defaultVariants: { compact: false, invalid: false },
});

export const addButton = tv({
  base: "mt-2 flex h-15 flex-none items-center justify-center gap-3 rounded-xl border border-ink bg-linear-to-b from-iron-720 to-iron-840 text-[22px] font-bold text-cream-145 shadow-button outline-none focus-visible:ring-2 focus-visible:ring-gold-260",
});
