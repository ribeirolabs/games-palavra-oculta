import { tv } from "tailwind-variants";

const band =
  "flex h-19 items-center justify-center self-stretch bg-linear-to-b/srgb font-ui text-[64px] leading-[70px] font-bold";
/** Letras and Double's bands. */
const small =
  "flex h-[58px] items-center justify-center self-stretch bg-linear-to-b/srgb font-ui text-[46px] font-bold whitespace-nowrap text-cream-65 text-shadow-drop-2";

/** Body height in px at score 0 and at the top score. */
export const bodyHeights = { round: [74, 284], podium: [0, 606] } as const;

// Values from docs/design/screens/tv-round-end.html. Colors never overlap between
// variants and compounds, so no class merging is needed.
export const pedestal = tv({
  slots: {
    root: "flex w-full flex-col items-center justify-end",
    header: "flex max-w-full items-center gap-3.5",
    name: "truncate font-title font-medium",
    cap: "relative z-1 self-stretch rounded-[6px_6px_3px_3px] bg-linear-to-b/srgb shadow-podium-cap",
    body: "relative mx-3 flex min-h-fit flex-col items-center self-stretch bg-linear-to-b/srgb shadow-podium",
    gain: `${band} from-gold-145 via-gold-375 via-55% to-gold-510 text-wood-870 shadow-gold-bar text-shadow-embossed`,
    toll: `${band} gap-[0.1875em] from-rust-545 to-rust-690 whitespace-nowrap text-cream-65 shadow-rust-bar text-shadow-drop-2`,
    letters: `${small} gap-3 from-iron-550 to-iron-665 leading-[52px] shadow-iron-bar`,
    lettersLabel: "text-[34px] font-normal",
    // 42 px icon and 12 px gap at 46 px, in em as Toll's.
    double: `${small} gap-[calc(12em/46)] from-brass-420 to-brass-620 leading-[1.1] shadow-brass-bar`,
    // In em, as the gap: both shrink with the number when the band opens.
    tollIcon: "size-[0.8125em] shrink-0",
    doubleIcon: "size-[calc(42em/46)] shrink-0",
    score: "font-ui font-bold whitespace-nowrap",
    place: "mt-auto font-title leading-[1.08] font-bold",
    light:
      "pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]",
    beam: "idle-light absolute inset-y-0 left-0 w-[250%]",
    // Behind every pedestal of the row, which is their layer.
    halo: "idle-halo pointer-events-none absolute inset-0 -z-1",
  },
  variants: {
    size: {
      round: {
        header: "mb-2",
        name: "text-[54px] leading-[76px]",
        cap: "h-[26px]",
        score:
          "mt-1.5 text-[66px] leading-[68px] text-cream-130 text-shadow-engraved",
      },
      podium: {
        header: "mb-2.5",
        name: "leading-[1.2]",
        score: "leading-[1.02]",
      },
    },
    medal: {
      none: {
        cap: "from-iron-550 to-iron-750",
        body: "from-iron-720 to-iron-885",
        place: "pb-[18px] text-[44px] text-cream-130/55",
      },
      gold: {
        name: "text-gold-260",
        cap: "from-gold-260 to-rare-frame-to",
        body: "from-brass-645 to-price-text",
        place: "pb-[26px] text-[60px] text-gold-260/60",
      },
      silver: {
        name: "text-cream-100",
        cap: "from-iron-315 to-iron-595",
        body: "from-iron-595 to-iron-845",
        place: "pb-[22px] text-[52px] text-cream-130/55",
      },
      bronze: {
        name: "text-cream-100",
        cap: "from-rust-330 to-rust-605",
        body: "from-rust-535 to-rust-795",
        place: "pb-5 text-[48px] text-cream-130/55",
      },
    },
  },
  compoundVariants: [
    { size: "round", medal: "none", class: { name: "text-cream-130" } },
    {
      size: "podium",
      medal: "none",
      class: {
        name: "text-[56px] text-cream-100",
        cap: "h-[26px]",
        score: "mt-3.5 text-[96px] text-cream-100 text-shadow-drop-3",
      },
    },
    {
      size: "podium",
      medal: "gold",
      class: {
        name: "text-[100px]",
        cap: "h-[34px]",
        score: "mt-10 text-[190px] text-gold-260 text-shadow-drop-5-soft",
      },
    },
    {
      size: "podium",
      medal: "silver",
      class: {
        name: "text-[78px]",
        cap: "h-[30px]",
        score: "mt-7.5 text-[150px] text-cream-100 text-shadow-drop-4",
      },
    },
    {
      size: "podium",
      medal: "bronze",
      class: {
        name: "text-[78px]",
        cap: "h-[30px]",
        score: "mt-5.5 text-[134px] text-cream-100 text-shadow-drop-4",
      },
    },
  ],
  defaultVariants: { medal: "none" },
});
