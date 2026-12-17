import { tv } from "tailwind-variants";

// Values from docs/design/screens/tv-round-end.html, the podium.
export const podium = tv({
  slots: {
    root: "relative flex h-[1080px] w-[1920px] flex-col items-center overflow-hidden texture-stone",
    // 2300 px square, centered 430 px down, behind the winners; left is set inline.
    rays: "absolute top-[-720px] size-[2300px] -translate-x-1/2 texture-rays opacity-38 [--rays-alpha:.3] [--rays-fade:25%] [--rays-shade:0]",
    glow: "absolute top-[-720px] size-[2300px] -translate-x-1/2 bg-radial from-gold-260/30 to-transparent to-42% opacity-38",
    header:
      "relative mt-[26px] flex max-w-[1840px] flex-col items-center text-center",
    kicker: "font-ui text-[38px] leading-[43px] font-bold text-cream-300",
    title:
      "line-clamp-2 bg-linear-to-b from-gold-145 from-12% via-gold-260 via-45% to-gold-510 to-88% bg-clip-text font-title text-[124px] leading-[141px] font-bold text-balance text-transparent drop-shadow-gold",
    row: "absolute inset-x-0 bottom-0 flex justify-center",
    pedestals: "flex items-end gap-3.5",
  },
});
