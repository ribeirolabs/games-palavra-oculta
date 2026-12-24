import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode } from "react";
import { expect, waitFor } from "storybook/test";

import type { CardId, DefenseCardId, PlayerId } from "../engine/types";
import {
  aim,
  centre,
  fakeReducedMotion,
  heldCard,
  near,
  playCard,
  seek,
} from "../fixtures/anim-attack-open";
import { act, shown } from "../fixtures/anim-double";
import { UndoGame } from "../fixtures/UndoGame";
import { down, up } from "../fixtures/wire-reaction";
import { t } from "../i18n";
import { HIT_EXIT } from "./anim-attack-defend.timing";
import { HOME_LANDS_AT, LANDS_AT } from "./anim-steal.timing";

// Developer text, not game text. "Host" plays the story's next action.

const meta = {
  title: "Animations/Steal",
  component: UndoGame,
  // As main.tsx runs the app: effects run twice on mount
  decorators: (Story) => (
    <StrictMode>
      <Story />
    </StrictMode>
  ),
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof UndoGame>;

export default meta;
type Story = StoryObj<typeof meta>;

const single = (story: Story): Story => ({
  ...story,
  args: { ...story.args!, single: true },
});
const eventually = (check: () => unknown, timeout = 3000) =>
  waitFor(check, { timeout, interval: 16 });
const defend = (card: DefenseCardId) =>
  ({ type: "playDefense", card }) as const;
const through = { type: "letAttackThrough" } as const;

const scene = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-part="steal"]');
const flying = (root: HTMLElement) =>
  root.querySelector('[data-part="stolen-card"]')!;
/** The card's own element: `el` or the one in it. */
const cardIn = (el: Element) =>
  el.matches("[aria-label]") ? el : el.querySelector("[aria-label]")!;
const kept = (root: HTMLElement) =>
  root.querySelector('[data-part="stolen-kept"] > *');
const named = (root: ParentNode | null, card: CardId) =>
  root?.querySelector(`[aria-label="${t(`i18n-cards.${card}.name`)}"]`);
const small = (root: HTMLElement, player: PlayerId, card: CardId) =>
  named(root.querySelector(`[data-hand="${player}"]`), card);

/**
 * The card leaves from where `from` finds it before the action, shows at the
 * centre and lands on the thief's own, `to`. With no pick, the hit plays first
 * and the card stays drawn in the victim's hand.
 */
const steals =
  (
    from: (root: HTMLElement) => Element | null | undefined,
    to: (root: HTMLElement) => Element | null | undefined,
    hit = true,
  ): Story["play"] =>
  async ({ canvasElement: root }) => {
    const start = centre(from(root)!);
    await act(root);
    if (hit) {
      await eventually(() => expect(kept(root)).not.toBeNull());
      await expect(near(centre(kept(root)!), start)).toBe(true);
    }
    await eventually(() => expect(scene(root)).not.toBeNull(), 6000);
    seek(root, 0);
    const first = centre(flying(root));
    // The card itself, face up, with the rounds it has left
    const face = (el: Element) => [
      el.getAttribute("aria-label"),
      el.querySelector("[aria-label]")?.getAttribute("aria-label"),
    ];
    const look = face(cardIn(flying(root)));
    seek(root, LANDS_AT);
    const middle = centre(flying(root));
    seek(root, HOME_LANDS_AT);
    const last = centre(flying(root));
    const end = centre(to(root)!);
    await expect(kept(root)).toBeNull();
    await expect(near(first, start)).toBe(true);
    await expect(middle.x).toBeCloseTo(root.clientWidth / 2, 0);
    await expect(near(last, end)).toBe(true);
    await eventually(() => expect(scene(root)).toBeNull());
    await expect(shown(to(root))).toBe(true);
    await expect(face(cardIn(to(root)!))).toEqual(look);
  };

const inFooter = (card: CardId) => (root: HTMLElement) => heldCard(root, card);
const inPanel = (player: PlayerId, card: CardId) => (root: HTMLElement) =>
  small(root, player, card);

/** Davi's only card: no pick. */
export const OneCard: Story = {
  args: {
    setup: { hand: ["card-steal", "x-ray"] },
    hands: { davi: [up("block")] },
    opened: [playCard("card-steal")],
    then: [aim("davi")],
  },
  play: steals(inPanel("davi", "block"), inFooter("block")),
};
export const OneCardSingle: Story = single(OneCard);

/** The first of three, the others already Nina's: they close the gap. */
export const OneOfThree: Story = {
  args: {
    ...OneCard.args!,
    hands: {
      nina: [up("card-steal"), up("x-ray"), up("toll")],
      davi: [up("block"), up("x-ray"), up("toll")],
    },
  },
  play: OneCard.play,
};

const onBoard = (card: CardId) => (root: HTMLElement) =>
  named(root.querySelector('[data-part="picker-card"]')!.parentElement, card);
/** The second card of the board: it leaves from there. */
export const AfterPick: Story = {
  args: {
    setup: { hand: ["card-steal", "x-ray"] },
    hands: { davi: [up("block"), { ...up("toll"), roundsLeft: 2 }] },
    opened: [playCard("card-steal"), aim("davi")],
    then: [{ type: "chooseSteal", from: "davi", card: "toll" }],
  },
  play: steals(onBoard("toll"), inFooter("toll"), false),
};
export const AfterPickSingle: Story = single(AfterPick);

/** A defense the countdown revealed: face up all the way. */
export const AfterPickDefense: Story = {
  args: {
    setup: { hand: ["card-steal", "x-ray"] },
    hands: { davi: [up("block"), down("shield")] },
    opened: [playCard("card-steal"), aim("davi"), through],
    then: [{ type: "chooseSteal", from: "davi", card: "shield" }],
  },
  play: steals(onBoard("shield"), inFooter("shield"), false),
};

/** The countdown showed the Shield, and it is all there is to take. */
export const RevealedDefense: Story = {
  args: {
    setup: { hand: ["card-steal", "x-ray"] },
    hands: { davi: [down("shield")] },
    opened: [playCard("card-steal"), aim("davi")],
    then: [through],
  },
  play: async (context) => {
    const { canvasElement: root } = context;
    await eventually(() =>
      expect(root.querySelector('main [role="timer"]')).not.toBeNull(),
    );
    await act(root);
    // Still in the duel, which shows it being knocked aside.
    await eventually(() =>
      expect(
        named(root.querySelector('[role="region"]'), "shield"),
      ).toBeTruthy(),
    );
    await expect(named(kept(root)!.parentElement, "shield")).toBeTruthy();
    await eventually(() => expect(scene(root)).not.toBeNull(), 6000);
    await expect(named(flying(root), "shield")).toBeTruthy();
    await eventually(() => expect(scene(root)).toBeNull(), 6000);
    await expect(shown(heldCard(root, "shield"))).toBe(true);
  },
};

/** Two to take after a countdown: the duel gives way to the pick's board. */
export const PickAfterCountdown: Story = {
  args: {
    setup: { hand: ["card-steal", "x-ray"] },
    hands: { davi: [up("block"), down("shield")] },
    opened: [playCard("card-steal"), aim("davi")],
    then: [through],
  },
  play: async ({ canvasElement: root }) => {
    const duel = () => root.querySelector("[data-playing]");
    const lead = () =>
      root.querySelector<HTMLElement>('[data-part="picker-card"]')!;
    await act(root);
    await eventually(() => expect(duel()).not.toBeNull());
    seek(root, HIT_EXIT + 0.94);
    const copy = [
      ...root.querySelectorAll(
        `[aria-label="${t("i18n-cards.card-steal.name")}"]`,
      ),
    ].at(-1)!;
    await expect(near(centre(copy), centre(lead().firstElementChild!))).toBe(
      true,
    );
    await eventually(() => expect(duel()).toBeNull(), 6000);
    await expect(shown(lead())).toBe(true);
  },
};
export const PickAfterCountdownSingle: Story = single(PickAfterCountdown);

/** Davi robs Nina: from the footer to his panel. */
export const Reversed: Story = {
  args: {
    setup: { hand: ["card-steal", "x-ray"] },
    hands: { davi: [down("reverse")] },
    opened: [playCard("card-steal"), aim("davi")],
    then: [defend("reverse")],
  },
  play: async (context) => {
    const { canvasElement: root } = context;
    await act(root);
    await eventually(() => expect(scene(root)).not.toBeNull(), 6000);
    seek(root, HOME_LANDS_AT);
    await expect(
      near(centre(flying(root)), centre(small(root, "davi", "x-ray")!)),
    ).toBe(true);
    await eventually(() => expect(scene(root)).toBeNull(), 6000);
    await expect(shown(small(root, "davi", "x-ray"))).toBe(true);
  },
};

/** Davi robs Rui: from panel to panel. */
export const Deflected: Story = {
  args: {
    setup: { hand: ["card-steal", "x-ray"] },
    hands: { davi: [up("curse"), down("deflect")], rui: [up("block")] },
    opened: [playCard("card-steal"), aim("davi"), defend("deflect")],
    then: [{ type: "chooseRedirectTarget", target: "rui" }],
  },
  play: steals(inPanel("rui", "block"), inPanel("davi", "block")),
};

/** Beside a waiting Double, the hand opens a fourth place, and a fifth beside a bet too. */
export const ToFourthPlace: Story = {
  args: {
    ...OneCard.args!,
    setup: { hand: ["card-steal", "x-ray", "toll"], doubles: 1 },
  },
  play: OneCard.play,
};
export const ToFifthPlace: Story = {
  args: {
    ...OneCard.args!,
    setup: { hand: ["card-steal", "x-ray", "toll"], doubles: 1, betSlot: 2 },
  },
  play: OneCard.play,
};

/** Eight players and a long name. */
export const Crowd: Story = {
  args: { ...OneCard.args!, setup: { ...OneCard.args!.setup, crowd: true } },
  play: OneCard.play,
};

/** The card and the caption, still. */
export const Reduced: Story = {
  args: AfterPick.args!,
  beforeEach: fakeReducedMotion,
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(scene(root)).not.toBeNull());
    await expect(centre(flying(root)).x).toBeCloseTo(root.clientWidth / 2, 0);
    await eventually(() => expect(scene(root)).toBeNull(), 4000);
    await expect(shown(heldCard(root, "toll"))).toBe(true);
  },
};
