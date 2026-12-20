import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import type { ActionInput, CardId } from "../engine/types";
import {
  act,
  atStart,
  type DoubleSetup,
  eventually,
  handCards,
  moves,
  near,
  part,
  record,
  realHand,
  realPile,
  settled,
  shown,
  undo,
} from "../fixtures/anim-double";
import { DoubleGame } from "../fixtures/DoubleGame";
import { t } from "../i18n";

// Developer text, not game text. "Host" plays the story's action, "Back" undoes it.

const play = (card: CardId): ActionInput => ({
  type: "playCard",
  player: "nina",
  card,
});
const ban = play("banned-letter");

const meta = {
  title: "Animations/CardPlay",
  component: DoubleGame,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DoubleGame>;

export default meta;
type Story = StoryObj<typeof meta>;

const single = (story: Story): Story => ({
  ...story,
  args: { ...story.args!, single: true } as Story["args"],
});

const nameOf = (card: CardId) => t(`i18n-cards.${card}.name`);

/** The card starts on its place in the hand, and the others on their old wells; all end at rest. */
const goesUp = async (root: HTMLElement, card: CardId) => {
  const old = new Map(
    [...handCards(root)].map(([name, el]) => [
      name,
      el.getBoundingClientRect(),
    ]),
  );
  await act(root);
  await eventually(() => expect(part(root, "pick-card")).not.toBeNull());
  const flying = part(root, "pick-card")!;
  await expect(near(atStart(flying), old.get(nameOf(card))!)).toBe(true);
  const held = handCards(root);
  await expect(held.size).toBe(old.size - 1);
  for (const [name, el] of held)
    await expect(near(atStart(el), old.get(name)!)).toBe(true);
  // The word is above the backdrop from the first frame.
  await expect(shown(part(root, "pick-lit"))).toBe(true);
  await settled(root);
  await expect(flying.isConnected).toBe(true);
  await expect(shown(flying)).toBe(true);
  await expect(shown(part(root, "pick-text"))).toBe(true);
  await expect(flying.getBoundingClientRect().top).toBeLessThan(
    old.get(nameOf(card))!.top,
  );
};

const from = (hand: CardId[]): Story => ({
  args: { setup: { doubles: 0, hand }, actions: [ban] },
  play: ({ canvasElement }) => goesUp(canvasElement, "banned-letter"),
});

/** Both cards to its right slide one well. */
export const FirstWell = from(["banned-letter", "x-ray", "block"]);
export const FirstWellSingle = single(FirstWell);
export const MiddleWell = from(["x-ray", "banned-letter", "block"]);
export const MiddleWellSingle = single(MiddleWell);
/** Nothing slides. */
export const LastWell = from(["x-ray", "block", "banned-letter"]);
export const LastWellSingle = single(LastWell);

/** The Double keeps the first well. */
export const DoubleInFirst: Story = {
  args: { setup: { hand: ["banned-letter", "block"] }, actions: [ban] },
  play: async ({ canvasElement }) => {
    const pile = realPile(canvasElement)!.getBoundingClientRect();
    await goesUp(canvasElement, "banned-letter");
    await expect(
      near(realPile(canvasElement)!.getBoundingClientRect(), pile),
    ).toBe(true);
  },
};
export const DoubleInFirstSingle = single(DoubleInFirst);

/** Block passes behind the Double, from the third well to the first. */
export const DoubleInMiddle: Story = {
  args: {
    setup: { doubles: 0, hand: ["banned-letter", "double", "block"] },
    actions: [play("double"), ban],
  },
  play: async ({ canvasElement }) => {
    await act(canvasElement);
    await eventually(() => expect(realPile(canvasElement)).not.toBeNull());
    await settled(canvasElement);
    const pile = realPile(canvasElement)!.getBoundingClientRect();
    await goesUp(canvasElement, "banned-letter");
    await expect(
      near(realPile(canvasElement)!.getBoundingClientRect(), pile),
    ).toBe(true);
  },
};
export const DoubleInMiddleSingle = single(DoubleInMiddle);

/** From four places beside an active Double: the others close the gap and grow. */
const fromFour = (hand: CardId[], setup?: DoubleSetup): Story => ({
  args: { setup: { hand, ...setup }, actions: [ban] },
  play: async ({ canvasElement }) => {
    const hand = () => realHand(canvasElement)!;
    await expect(hand().children).toHaveLength(4);
    const { width } = hand().getBoundingClientRect();
    await goesUp(canvasElement, "banned-letter");
    await expect(hand().children).toHaveLength(3);
    await expect(hand().getBoundingClientRect().width).toBeCloseTo(width, 0);
  },
});
export const FirstOfFour = fromFour([
  "banned-letter",
  "second-chance",
  "block",
]);
export const FirstOfFourSingle = single(FirstOfFour);
export const LastOfFour = fromFour(["second-chance", "block", "banned-letter"]);
export const LastOfFourSingle = single(LastOfFour);
export const FirstOfFourTwoDoubles = fromFour(
  ["banned-letter", "second-chance", "block"],
  { doubles: 2 },
);

/** The same flight and backdrop; only the word stays above it. */
export const XRay: Story = {
  args: {
    setup: { doubles: 0, hand: ["x-ray", "block"] },
    actions: [play("x-ray")],
  },
  play: ({ canvasElement }) => goesUp(canvasElement, "x-ray"),
};
export const XRaySingle = single(XRay);

/** Its picker opens with no flight. */
export const TargetCard: Story = {
  args: {
    setup: { doubles: 0, hand: ["block", "x-ray"] },
    actions: [play("block")],
  },
  play: async ({ canvasElement }) => {
    const played = record(() => moves(canvasElement).length);
    await act(canvasElement);
    await eventually(() => expect(handCards(canvasElement).size).toBe(1));
    await new Promise((r) => requestAnimationFrame(r));
    await expect(played.stop()).toEqual([0]);
  },
};
export const TargetCardSingle = single(TargetCard);

/** Undone in the air: anim-cancel-play flies the card home, and then it leaves its well again. */
export const Undone: Story = {
  args: {
    setup: { doubles: 0, hand: ["banned-letter", "x-ray"] },
    actions: [ban],
  },
  play: async ({ canvasElement }) => {
    await act(canvasElement);
    await eventually(() =>
      expect(part(canvasElement, "pick-card")).not.toBeNull(),
    );
    await undo(canvasElement);
    await eventually(() => expect(handCards(canvasElement).size).toBe(2));
    await eventually(() =>
      expect(part(canvasElement, "cancel-play")).toBeNull(),
    );
    await settled(canvasElement);
    await expect(part(canvasElement, "pick-card")).toBeNull();
    await goesUp(canvasElement, "banned-letter");
  },
};
export const UndoneSingle = single(Undone);

/** The pick is there at once. Only this query is faked, and only while the story runs. */
export const ReducedMotion: Story = {
  args: { setup: { doubles: 0, hand: ["banned-letter"] }, actions: [ban] },
  beforeEach: () => {
    const real = window.matchMedia;
    window.matchMedia = (query) =>
      query === "(prefers-reduced-motion: reduce)"
        ? ({ matches: true } as MediaQueryList)
        : real.call(window, query);
    return () => {
      window.matchMedia = real;
    };
  },
  play: async ({ canvasElement }) => {
    await act(canvasElement);
    await eventually(() =>
      expect(shown(part(canvasElement, "pick-card"))).toBe(true),
    );
    await expect(moves(canvasElement)).toHaveLength(0);
  },
};
