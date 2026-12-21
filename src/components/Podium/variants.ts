import { tv } from "tailwind-variants";

// Values from docs/design/screens/tv-round-end.html, the podium.
export const podium = tv({
  slots: {
    root: "relative flex size-full flex-col items-center overflow-hidden texture-stone",
    // 2300 px square, centered 430 px down, behind the winners; left is set inline.
    light:
      "absolute top-[calc(100%-1800px)] size-[2300px] -translate-x-1/2 opacity-38",
    glow: "absolute inset-0 bg-radial from-gold-260/30 to-transparent to-42%",
    rays: "try-rays absolute inset-0 texture-rays [--rays-alpha:.3] [--rays-fade:25%] [--rays-shade:0]",
    header:
      "relative mt-[26px] flex max-w-[1840px] flex-col items-center text-center",
    kicker: "font-ui text-[38px] leading-[43px] font-bold text-cream-300",
    title:
      "bg-linear-to-b from-gold-145 from-12% via-gold-260 via-45% to-gold-510 to-88% bg-clip-text font-title font-bold text-balance text-transparent drop-shadow-gold",
    row: "absolute inset-x-0 bottom-0 flex justify-center",
    pedestals: "flex items-end gap-3.5",
  },
  variants: {
    // More than three winners shrink so every name fits in two lines.
    many: {
      false: { title: "text-[124px] leading-[141px]" },
      true: { title: "text-[64px] leading-[72px]" },
    },
  },
});
