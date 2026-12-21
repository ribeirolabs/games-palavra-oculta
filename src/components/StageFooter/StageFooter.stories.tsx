import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, within } from "storybook/test";

import { SLIDE, type TurnSlide } from "../../animations/turn-slide.timing";

import type {
  CardId,
  Letter,
  LetterState,
  PublicCard,
} from "../../engine/types";
import { t } from "../../i18n";
import { timelineNow } from "../marks";
import { Stage } from "../Stage/Stage";
import { StageFooter } from "./StageFooter";
import type { Waiting } from "./wells";

function letters(states: Partial<Record<Letter, LetterState>> = {}) {
  return Object.fromEntries(
    [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((l) => [
      l,
      states[l as Letter] ?? "unused",
    ]),
  ) as Record<Letter, LetterState>;
}

const up = (card: CardId, roundsLeft: number | null = null): PublicCard => ({
  faceDown: false,
  card,
  roundsLeft,
});
const down: PublicCard = { faceDown: true };

/** A played Double, in this well. */
const double = (slot: number, times = 2): Waiting => ({
  double: { slot, times },
  bet: null,
});

// The tv-round sample: A, O, T in the word, M, N, S not.
const round = {
  A: "correct",
  O: "correct",
  T: "correct",
  M: "wrong",
  N: "wrong",
  S: "wrong",
} as const;

const meta = {
  title: "Components/StageFooter",
  component: StageFooter,
  parameters: { layout: "fullscreen" },
  args: { letters: letters(round), hand: [up("block"), up("x-ray"), down] },
  render: (args) => (
    <div className="h-[296px] w-[1920px]">
      <StageFooter {...args} />
    </div>
  ),
} satisfies Meta<typeof StageFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TvRound: Story = {};

export const FullHand: Story = {
  args: { hand: [up("double"), up("all-or-nothing", 2), up("x-ray")] },
};

export const EmptyHand: Story = { args: { hand: [] } };

export const OneCard: Story = { args: { hand: [up("block")] } };

/** The backs show only "Defesa": the DOM carries no defense id. */
export const FaceDownDefense: Story = {
  args: { hand: [down, down, up("x-ray")] },
};

export const BannedLetter: Story = {
  args: { letters: letters({ ...round, U: "banned" }), onLetter: fn() },
};

/** Removed by Remove 3 Letters: drawn as wrong. */
export const RemovedLetters: Story = {
  args: {
    letters: letters({ ...round, K: "removed", W: "removed", Y: "removed" }),
  },
};

export const Clickable: Story = {
  args: { onLetter: fn(), onCardClick: fn() },
};

/** single-screen "Chute": used letters fade and the cards' side goes dark. */
export const Dimmed: Story = {
  args: { onLetter: fn(), onCardClick: fn(), dimmed: true },
};

export const InStage: Story = {
  // The board is TV-sized, so the window must be too
  globals: { viewport: { value: "1920x1080" } },
  render: (args) => (
    <div className="h-[1080px] w-[1920px]">
      <Stage
        players={null}
        word={null}
        info={null}
        footer={<StageFooter {...args} />}
      />
    </div>
  ),
};

/** tv-double-waiting: Dobro lifted out of its well, with "×2". */
export const DoubleWaiting: Story = {
  ...InStage,
  args: {
    hand: [up("x-ray"), down],
    waiting: double(0),
    onCardClick: fn(),
  },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Dobro" }));
    await expect(args.onCardClick).toHaveBeenLastCalledWith("waiting");
    await userEvent.click(canvas.getByRole("button", { name: "Raio-X" }));
    await expect(args.onCardClick).toHaveBeenLastCalledWith(0);
    await userEvent.click(
      canvas.getByRole("button", { name: t("i18n-cards.faceDown.label") }),
    );
    await expect(args.onCardClick).toHaveBeenLastCalledWith(1);
  },
};

/** tv-double-waiting-two: one pile, one "×4". */
export const TwoDoublesWaiting: Story = {
  ...InStage,
  args: { hand: [up("x-ray"), down], waiting: double(0, 4) },
};

/** Played from the middle: the held cards stay on its sides. */
export const DoubleWaitingMiddle: Story = {
  ...InStage,
  args: { hand: [up("x-ray"), down], waiting: double(1) },
};

export const DoubleWaitingAlone: Story = {
  ...InStage,
  args: { hand: [], waiting: double(2, 4) },
};

/** A second Dobro in hand, still to be played. */
export const DoubleWaitingBesideDouble: Story = {
  ...InStage,
  args: {
    hand: [up("double"), up("block")],
    waiting: double(0),
    onCardClick: fn(),
  },
  play: async ({ args, canvas, userEvent }) => {
    const [waiting, held] = canvas.getAllByRole("button", { name: "Dobro" });
    await userEvent.click(waiting!);
    await expect(args.onCardClick).toHaveBeenLastCalledWith("waiting");
    await userEvent.click(held!);
    await expect(args.onCardClick).toHaveBeenLastCalledWith(0);
  },
};

/** tv-double-full-hand: a fourth place, all four as wide as the three. */
export const FourPlaces: Story = {
  ...InStage,
  args: {
    hand: [up("x-ray"), down, up("second-chance")],
    waiting: double(0),
    onCardClick: fn(),
  },
  play: async ({ canvas }) => {
    const hand = canvas.getByRole("group", { name: t("ui-stage-footer.hand") });
    await expect(hand.children).toHaveLength(4);
    await expect(hand.offsetWidth).toBe(591);
    await expect(hand.offsetHeight).toBe(252);
  },
};
export const FourPlacesTwoDoubles: Story = {
  ...FourPlaces,
  args: { ...FourPlaces.args, waiting: double(0, 4) },
};
/** Played after a bet that waits in the third place: the fourth is there with no, one or two cards held. */
export const DoubleInFourthPlace: Story = {
  render: (args) => (
    <>
      {[[], [up("x-ray")], [up("x-ray"), down]].map((hand) => (
        <div key={hand.length} className="h-[296px] w-[1920px]">
          <StageFooter {...args} hand={hand} />
        </div>
      ))}
    </>
  ),
  args: { waiting: double(3) },
  play: async ({ canvas }) => {
    const hands = canvas.getAllByRole("group", {
      name: t("ui-stage-footer.hand"),
    });
    await expect(hands).toHaveLength(3);
    for (const hand of hands) {
      await expect(hand.children).toHaveLength(4);
      await expect(
        hand.children[3]!.querySelector('[data-part="waiting-double"]'),
      ).toBeVisible();
    }
  },
};
/** Played from the last place, with the longest names. */
export const FourPlacesDoubleLast: Story = {
  ...FourPlaces,
  args: {
    hand: [
      up("remove-3-letters"),
      up("all-or-nothing", 2),
      up("second-chance"),
    ],
    waiting: double(2),
  },
};

/** Whether the middle of `el` is what a click there would hit. */
const onTop = (el: Element) => {
  const r = el.getBoundingClientRect();
  return el.contains(
    document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
  );
};

/** Typing a word guess: the pile stays lit, the held cards darken. */
export const DoubleWaitingDimmed: Story = {
  ...InStage,
  args: {
    hand: [up("x-ray"), down],
    waiting: double(0, 4),
    onLetter: fn(),
    dimmed: true,
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(
      onTop(canvasElement.querySelector('[data-part="waiting-double"]')!),
    ).toBe(true);
    await expect(
      onTop(
        canvasElement.querySelector(
          '[data-part="waiting-double"] [data-part="double-badge"]',
        )!,
      ),
    ).toBe(true);
    await expect(onTop(canvas.getByRole("group", { name: "Raio-X" }))).toBe(
      false,
    );
  },
};

/** A played Tudo ou nada in this well, beside a Double or not. */
const bet = (slot: number, closed = false, double: number | null = null) => ({
  double: double === null ? null : { slot: double, times: 2 },
  bet: { slot, closed },
});

/** How far over its place the card in `part` is, at the stage's size. */
const lift = (root: HTMLElement, part: string) => {
  const card = root.querySelector(`[data-part="${part}"]`)!;
  const well = card.parentElement!;
  const pad = parseFloat(getComputedStyle(well).paddingTop);
  const k = well.getBoundingClientRect().width / well.offsetWidth;
  return (
    (well.getBoundingClientRect().top - card.getBoundingClientRect().top) / k +
    pad
  );
};

/** all-or-nothing-closed, case 2: lifted as the Double is, with "×3". */
export const BetWaiting: Story = {
  ...InStage,
  args: {
    hand: [up("x-ray"), down],
    waiting: bet(0),
    onCardClick: fn(),
  },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await expect(lift(canvasElement, "waiting-bet")).toBeCloseTo(28, 0);
    await expect(
      canvas.getByRole("img", { name: "Tudo ou nada ativo: ×3" }),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Tudo ou nada" }));
    await expect(args.onCardClick).toHaveBeenLastCalledWith("bet");
    await userEvent.click(canvas.getByRole("button", { name: "Raio-X" }));
    await expect(args.onCardClick).toHaveBeenLastCalledWith(0);
  },
};

/** Half of the word is open: 8 px over its place, grey, and with no badge. */
export const BetWaitingClosed: Story = {
  ...InStage,
  args: { hand: [up("x-ray"), down], waiting: bet(0, true) },
  play: async ({ canvas, canvasElement }) => {
    await expect(lift(canvasElement, "waiting-bet")).toBeCloseTo(8, 0);
    await expect(canvas.queryByRole("img", { name: /×3/ })).toBeNull();
  },
};

export const BetBesideDouble: Story = {
  ...InStage,
  args: { hand: [up("x-ray")], waiting: bet(0, false, 2) },
};
/** Only the bet drops. */
export const BetBesideDoubleClosed: Story = {
  ...InStage,
  args: { hand: [up("x-ray")], waiting: bet(1, true, 0) },
  play: async ({ canvasElement }) => {
    await expect(lift(canvasElement, "waiting-bet")).toBeCloseTo(8, 0);
    await expect(lift(canvasElement, "waiting-double")).toBeCloseTo(28, 0);
  },
};

export const FourPlacesBet: Story = {
  ...FourPlaces,
  args: { ...FourPlaces.args, waiting: bet(3) },
};

/** Both beside three held cards with the longest names: as wide as three places. */
export const FivePlaces: Story = {
  ...InStage,
  args: {
    hand: [up("remove-3-letters"), down, up("second-chance", 2)],
    waiting: bet(1, false, 3),
  },
  play: async ({ canvas }) => {
    const hand = canvas.getByRole("group", { name: t("ui-stage-footer.hand") });
    await expect(hand.children).toHaveLength(5);
    await expect(hand.offsetWidth).toBe(591);
    await expect(hand.offsetHeight).toBe(252);
  },
};
export const FivePlacesClosed: Story = {
  ...FivePlaces,
  args: { ...FivePlaces.args, waiting: bet(1, true, 3) },
};
/** The badge is smaller too, and leaves the next card's icon clear. */
export const FivePlacesTwoDoubles: Story = {
  ...FivePlaces,
  args: {
    ...FivePlaces.args,
    waiting: { ...bet(1), double: { slot: 3, times: 4 } },
  },
  play: async ({ canvasElement }) => {
    const badge = canvasElement.querySelector<HTMLElement>(
      '[data-part="waiting-double"] [data-part="double-badge"]',
    )!;
    const well = badge.closest('[data-part="waiting-double"]')!.parentElement!;
    // Beside the 108.6 px well: 84 px wide in four places, 0.784 of it in five.
    const ratio =
      badge.getBoundingClientRect().width / well.getBoundingClientRect().width;
    await expect(ratio * 108.6).toBeCloseTo(66, 0);
  },
};

/** Typing a word guess: the bet stays lit too. */
export const BetWaitingDimmed: Story = {
  ...InStage,
  args: {
    hand: [up("x-ray"), down],
    waiting: bet(0),
    onLetter: fn(),
    dimmed: true,
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(
      onTop(canvasElement.querySelector('[data-part="waiting-bet"]')!),
    ).toBe(true);
    await expect(onTop(canvas.getByRole("group", { name: "Raio-X" }))).toBe(
      false,
    );
  },
};

// ---------- The turn passes

/** Nina's three cards give way to Davi's two, as the plate sets off when it mounts. */
function Swap({
  from = "nina",
  held = false,
  chained = false,
}: {
  from?: string | null;
  held?: boolean;
  chained?: boolean;
}) {
  const [start] = useState(() => (held ? null : timelineNow()));
  const slide: TurnSlide = {
    from,
    to: "davi",
    start,
    bar: 1,
    seconds: null,
    chained,
  };
  return (
    <div className="h-[296px] w-[1920px] overflow-hidden">
      <StageFooter
        letters={letters(round)}
        hand={[up("cut-in"), down]}
        slide={slide}
        was={{ hand: [up("block"), up("x-ray"), down] }}
      />
    </div>
  );
}

const handOf = (root: HTMLElement) =>
  within(root).getByRole("group", { name: t("ui-stage-footer.hand") });
const oldHand = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-part="old-hand"]');
/** Each card's motion, in its well's order: delay and length in ms. */
const motionOf = (slots: HTMLElement) =>
  [...slots.children].flatMap((well) =>
    (well.firstElementChild?.getAnimations() ?? []).map((a) => {
      const { delay, duration } = a.effect!.getTiming();
      return [delay, duration];
    }),
  );

/** The old cards drop 0.05 s apart; the new rise from 0.27 s. The empty place stays. */
export const HandSwap: Story = {
  render: () => <Swap />,
  play: async ({ canvasElement: root }) => {
    await expect(motionOf(oldHand(root)!)).toEqual([
      [0, 200],
      [50, 200],
      [100, 200],
    ]);
    await expect(motionOf(handOf(root))).toEqual([
      [270, 300],
      [320, 300],
    ]);
    // Davi's third place is empty, and doesn't move.
    await expect(handOf(root).children).toHaveLength(3);
    // At the start Nina's cards show over Davi's places, the empty one too.
    for (const a of root.getAnimations({ subtree: true }))
      if (!(a instanceof CSSAnimation)) {
        a.pause();
        a.currentTime = 0;
      }
    const third = oldHand(root)!.children[2]!.firstElementChild!;
    // The footer is 1920 px wide: bring the place into the window.
    third.scrollIntoView({ inline: "center", block: "center" });
    const box = third.getBoundingClientRect();
    // An inert layer takes no clicks, so the point skips it: only for the check.
    oldHand(root)!.inert = false;
    const hit = document.elementFromPoint(
      box.left + box.width / 2,
      box.top + box.height / 2,
    );
    oldHand(root)!.inert = true;
    await expect(oldHand(root)!.contains(hit)).toBe(true);
  },
};

/** Held for a scene: nothing moves yet. */
export const HandHeld: Story = {
  render: () => <Swap held />,
  play: async ({ canvasElement: root }) => {
    await expect(oldHand(root)).toBeNull();
    await expect(motionOf(handOf(root))).toEqual([]);
  },
};

/** A new round: only the new hand rises, from 0.2 s. */
export const HandFall: Story = {
  render: () => <Swap from={null} />,
  play: async ({ canvasElement: root }) => {
    await expect(oldHand(root)).toBeNull();
    await expect(motionOf(handOf(root))).toEqual([
      [SLIDE.fallSwap * 1000, 300],
      [(SLIDE.fallSwap + SLIDE.gap) * 1000, 300],
    ]);
  },
};

/** The turn passes again before the plate lands: the hand is the new one at once. */
export const HandChained: Story = {
  render: () => <Swap chained />,
  play: async ({ canvasElement: root }) => {
    await expect(oldHand(root)).toBeNull();
    await expect(motionOf(handOf(root))).toEqual([]);
  },
};
