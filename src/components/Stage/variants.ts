import { tv } from "tailwind-variants";

export const stage = tv({
  slots: {
    root: "flex size-full flex-col",
    area: "relative flex min-h-0 flex-1 items-center justify-center overflow-hidden",
    canvas: "relative h-[1080px] w-[1920px] shrink-0",
    players:
      "absolute top-0 left-1/2 flex max-w-[1720px] -translate-x-1/2 items-start border-t-4 border-brass-420",
    // On a taller stage, the word and info take half the extra height above them.
    word: "absolute top-[calc(304px+(100%-1080px)/2)] right-[100px] left-[100px] flex h-[390px] flex-col items-center justify-center",
    info: "absolute top-[calc(702px+(100%-1080px)/2)] right-[100px] left-[100px] flex h-[72px] items-center justify-center",
    footer: "absolute inset-x-0 bottom-0 h-[296px]",
    // A fixed 1920×1080 board sits top-centre, on stone when it is one.
    overlay:
      "absolute inset-0 flex justify-center has-[>.texture-stone]:texture-stone",
    controls: "shrink-0",
  },
  variants: {
    clear: { true: {}, false: { area: "texture-stone" } },
  },
  defaultVariants: { clear: false },
});
