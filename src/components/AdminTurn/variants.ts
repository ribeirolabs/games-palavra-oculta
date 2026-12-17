import { tv } from "tailwind-variants";

const box =
  "flex shrink-0 items-center justify-center gap-2.5 rounded-[10px] border-2 px-3.5 leading-[1.1] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260";
const off = "cursor-default border-iron-800 bg-iron-910 text-iron-440";
const iron =
  "cursor-pointer border-iron-570 bg-linear-to-b from-iron-740 to-iron-840 text-cream-100 shadow-drop-3";

/** The center of `host-panel` under the word, during a turn. */
export const adminTurn = tv({
  slots: {
    root: "flex w-full flex-col gap-5 pt-4.5 font-ui",
    head: "flex h-24 items-center gap-5",
    title: "truncate font-title text-[42px]/[50px] font-medium text-cream-130",
    subtitle: "truncate text-xl/[25px]",
    sectionTitle:
      "font-title text-2xl/[29px] font-medium whitespace-nowrap text-cream-130",
    legend: "size-4 rounded-sm border-2",
    button: `h-13 text-xl ${box}`,
    key: "rounded-[5px] border border-current px-1.75 text-base/[22px] font-normal opacity-80",
    guessButton: `h-19.5 w-45 text-[26px] ${box}`,
    cardColumn: "flex flex-col gap-2.5",
    playButton: `h-11 w-28.75 text-lg ${box}`,
    hint: "text-base/5 whitespace-nowrap text-iron-320",
  },
  variants: {
    tone: { plain: {}, danger: {}, correct: {}, wrong: {} },
    disabled: { true: {}, false: {} },
    swatch: {
      correct: { legend: "border-correct-510 bg-correct-720" },
      wrong: { legend: "border-wrong-630 bg-wrong-790" },
      banned: { legend: "border-dashed border-rust-500 bg-iron-895" },
    },
    late: {
      true: { subtitle: "text-wrong-200" },
      false: { subtitle: "text-brass-305" },
    },
  },
  // Colors per state: tailwind-merge isn't installed, so no two classes set the same property.
  compoundVariants: [
    {
      tone: "plain",
      disabled: false,
      class: { button: iron, playButton: iron },
    },
    {
      tone: "danger",
      disabled: false,
      class: {
        button:
          "cursor-pointer border-wrong-375 bg-linear-to-b from-wrong-585 to-wrong-690 text-white shadow-drop-3",
      },
    },
    {
      tone: "correct",
      disabled: false,
      class: {
        guessButton:
          "cursor-pointer border-correct-265 bg-linear-to-b from-correct-595 to-correct-700 text-white shadow-drop-3",
      },
    },
    {
      tone: "wrong",
      disabled: false,
      class: {
        guessButton:
          "cursor-pointer border-wrong-375 bg-linear-to-b from-wrong-585 to-wrong-690 text-white shadow-drop-3",
      },
    },
    {
      disabled: true,
      // Opacity too, so a disabled header button reads off without its colour.
      class: { button: `${off} opacity-60`, guessButton: off, playButton: off },
    },
  ],
  defaultVariants: { tone: "plain", disabled: false, late: false },
});
