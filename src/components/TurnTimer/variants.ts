import { tv } from "tailwind-variants";

export const bar = tv({
  slots: {
    track: "relative h-4 w-full bg-ink shadow-timer-track",
    fill: "h-4 bg-linear-to-b shadow-timer-bar transition-[width] duration-300 ease-linear",
  },
  variants: {
    tone: {
      gold: { fill: "from-gold-260 to-gold-510" },
      red: { fill: "from-wrong-375 to-wrong-585" },
      grey: { fill: "from-brass-425 to-iron-600" },
    },
  },
});

export const disc = tv({
  slots: {
    svg: "block size-25",
    ring: "",
    face: "",
  },
  variants: {
    tone: {
      red: {
        svg: "drop-shadow-glow-attack",
        ring: "fill-wrong-375",
        face: "fill-wrong-660",
      },
      grey: { ring: "fill-brass-425", face: "fill-iron-600" },
    },
  },
});
