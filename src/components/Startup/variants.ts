import { tv } from "tailwind-variants";

// Positions from docs/design/screens/startup.html.
export const startup = tv({
  slots: {
    root: "flex h-full w-full items-center justify-center overflow-hidden texture-stone",
    frame: "relative flex-none overflow-hidden",
    floor:
      "absolute inset-x-0 bottom-0 border-t-8 border-brass-420 texture-wood [--wood-y:30%]",
    backLeft: "absolute -rotate-8",
    backRight: "absolute rotate-8",
    backZoom: "idle-drift",
    hero: "absolute inset-x-0 flex justify-center",
    heroZoom: "",
    action: "absolute inset-x-0 flex justify-center",
  },
  variants: {
    mode: {
      notebook: {
        frame: "h-[900px] w-[1440px]",
        floor: "h-[324px]",
        backLeft: "top-[153px] left-[calc(358px+var(--bleed,0px))]",
        backRight: "top-[153px] left-[calc(773px+var(--bleed,0px))]",
        backZoom: "[zoom:.83]",
        hero: "top-[66px]",
        heroZoom: "[zoom:.83]",
        action: "top-[730px]",
      },
      tv: {
        frame: "h-[1080px] w-[1920px]",
        floor: "h-[388px]",
        backLeft: "top-[160px] left-[calc(524px+var(--bleed,0px))]",
        backRight: "top-[160px] left-[calc(1024px+var(--bleed,0px))]",
        hero: "top-[80px]",
        action: "top-[910px]",
      },
    },
  },
});

export const frameSize = {
  notebook: { width: 1440, height: 900 },
  tv: { width: 1920, height: 1080 },
} as const;
