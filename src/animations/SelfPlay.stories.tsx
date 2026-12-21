import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode } from "react";
import { flushSync } from "react-dom";
import { expect, within } from "storybook/test";

import type { ActionInput, CardId } from "../engine/types";
import {
  centre,
  heldCard,
  near,
  playCard,
  seek,
} from "../fixtures/anim-attack-open";
import {
  eventually,
  part,
  realHand,
  realPile,
  record,
  settled,
  shown,
} from "../fixtures/anim-double";
import { UndoGame } from "../fixtures/UndoGame";
import { up } from "../fixtures/wire-reaction";
import { t } from "../i18n";
import { SG, VD } from "./self-play";
import { SLIDE } from "./turn-slide.timing";

// Developer text, not game text. "Host" plays the story's next action.

const meta = {
  title: "Animations/SelfPlay",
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

/** Clicks, with the result on screen as this returns: the moves start in this frame. */
const press = (root: HTMLElement, name: string) =>
  flushSync(() => within(root).getByRole("button", { name }).click());
const act = (root: HTMLElement) => press(root, "Host");
const jogar = (root: HTMLElement) =>
  press(root, t("ui-admin-turn-controls.play"));

const missLetter: ActionInput = { type: "callLetter", letter: "B" };
const missGuess: ActionInput = { type: "judgeGuess", correct: false };
const openCard = (index: number): ActionInput => ({
  type: "openCardDetails",
  details: { kind: "hand", owner: "nina", index },
});
const close: ActionInput = { type: "closeCardDetails" };

/** Nina's panel in the stage's row. */
const ninaPanel = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-part="players"] > :nth-child(3)')!;
/** The number of wrong word guesses Nina has left. */
const guessesLeft = (root: HTMLElement) =>
  [...ninaPanel(root).querySelectorAll('[role="img"]')]
    .find((el) =>
      el
        .getAttribute("aria-label")
        ?.startsWith(
          t("ui-player-panel.guesses", { left: 0, max: 0 }).split(":")[0]!,
        ),
    )!
    .querySelector("span")!;
/** The number a counter shows: one a scene holds, or its own. */
const shownNumber = (number: HTMLElement) =>
  number.dataset.held ?? number.textContent;
/** Where the name's text is, not its whole row. */
const nameText = (root: HTMLElement) => {
  const range = document.createRange();
  range.selectNodeContents(
    ninaPanel(root).querySelector(
      ":scope > :first-child > :first-child > :last-child",
    )!,
  );
  const { x, y, width, height } = range.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2 };
};
const big = (root: HTMLElement) => part(root, "details-card");

/** Every place the played card can show in: the prompt, its copy, the flight, the details, the hand. */
const cardsShown = (root: HTMLElement, card: CardId) =>
  [
    ...root.querySelectorAll(
      '[data-part="after-miss-card"], [data-part="self-card"], [data-part="flying-details"], [data-part="details-card"]',
    ),
    // Second Chance's place in the hand is under the prompt's veil.
    card === "extra-life" ? heldCard(root, card) : null,
  ].filter(shown).length;

/** How far down Nina's panel is: it dips. */
const dipped = (root: HTMLElement) =>
  parseFloat(getComputedStyle(ninaPanel(root)).translate.split(" ")[1] ?? "") ||
  0;

/** The scene has ended, and nothing it moved or hid is left so. */
const ended = async (root: HTMLElement) => {
  await eventually(() => expect(part(root, "self-play")).toBeNull());
  await eventually(() => expect(part(root, "details-motion")).toBeNull());
  await settled(root);
  await expect(getComputedStyle(ninaPanel(root)).translate).toBe("none");
  await expect(guessesLeft(root).getAnimations()).toHaveLength(0);
  await expect(root.querySelector("[data-held]")).toBeNull();
};

// ---------- Segunda chance

/**
 * One card in every frame, from the prompt to the name's text, where it is
 * gone; then the plate dips.
 */
const keepsTurn =
  (from: "prompt" | "details"): Story["play"] =>
  async ({ canvasElement: root }) => {
    if (from === "details") {
      act(root);
      await eventually(() => expect(part(root, "details-motion")).toBeNull());
    }
    const cards = record(() => cardsShown(root, "second-chance"));
    const start =
      from === "details" ? big(root)! : part(root, "after-miss-card")!;
    const box = centre(start);
    const was = start.getBoundingClientRect();
    if (from === "details") {
      // As Jogar does: two actions
      act(root);
      act(root);
    } else act(root);
    await expect(part(root, "self-play")).not.toBeNull();
    const flying =
      from === "details"
        ? part(root, "flying-details")!
        : part(root, "after-miss-card")!;
    seek(root, 0);
    if (from === "prompt") await expect(near(centre(flying), box)).toBe(true);
    else {
      const { left, top, width } = flying.getBoundingClientRect();
      await expect(
        Math.hypot(left - was.left, top - was.top, width - was.width),
      ).toBeLessThan(2);
      // The prompt under the details doesn't show again.
      for (const prompt of root.querySelectorAll('[data-part="after-miss"]'))
        await expect(shown(prompt)).toBe(false);
    }
    await expect(dipped(root)).toBe(0);
    seek(root, SG.fly - 0.0001);
    const end = centre(flying);
    const name = nameText(root);
    await expect(Math.hypot(end.x - name.x, end.y - name.y)).toBeLessThan(1.5);
    await expect(end.width).toBeLessThan(box.width / 2);
    seek(root, SG.fly + SLIDE.hit.down);
    await expect(dipped(root)).toBeCloseTo(SLIDE.hit.y);
    seek(root, 0);
    await ended(root);
    await expect(cards.stop()).toEqual([1, 0]);
  };

const missed = (
  miss: ActionInput,
  hand: CardId[] = ["x-ray", "second-chance", "block"],
): Story["args"] => ({
  setup: { hand },
  opened: [miss],
  then: [playCard("second-chance")],
});

export const SecondChance: Story = {
  args: missed(missLetter),
  play: keepsTurn("prompt"),
};
export const SecondChanceSingle = single(SecondChance);

export const SecondChanceAfterGuess: Story = {
  args: missed(missGuess),
  play: keepsTurn("prompt"),
};

/** The pause has no Jogar today (`useCardPlay`): the host closes and plays in two actions. */
export const SecondChanceFromDetails: Story = {
  args: {
    ...missed(missLetter),
    then: [openCard(1), close, playCard("second-chance")],
    single: true,
  },
  play: keepsTurn("details"),
};

/** The hand keeps its three places, so the lifted Double stays put. */
export const SecondChanceBesideDouble: Story = {
  args: {
    ...missed(missLetter, ["second-chance", "x-ray"]),
    setup: { hand: ["second-chance", "x-ray"], doubles: 1 },
  },
  play: async (context) => {
    const root = context.canvasElement;
    const tops = record(() =>
      Math.round(realPile(root)!.getBoundingClientRect().top),
    );
    await keepsTurn("prompt")!(context);
    await expect(new Set(tops.stop()).size).toBe(1);
  },
};

// ---------- Vida extra

/**
 * One card in every frame, from its well to the guesses left, where it is gone.
 * The number holds `from` until it lands, then shows `to` and swells.
 */
const addsGuess =
  (from: number, to: number, details = false): Story["play"] =>
  async ({ canvasElement: root }) => {
    if (details) {
      act(root);
      await eventually(() => expect(part(root, "details-motion")).toBeNull());
    }
    // Its well: the card floats in it.
    const start = details
      ? big(root)!
      : [...realHand(root)!.children].find((well) =>
          well.contains(heldCard(root, "extra-life")!),
        )!;
    const box = centre(start);
    await expect(shownNumber(guessesLeft(root))).toBe(String(from));
    const cards = record(() => cardsShown(root, "extra-life"));
    let changed = 0;
    const clicked = performance.now();
    const numbers = record(() => {
      const number = guessesLeft(root);
      if (!changed && shownNumber(number) !== String(from))
        changed = performance.now();
      const swells = parseFloat(getComputedStyle(number).scale) > 1;
      return `${shownNumber(number)}${swells ? " big" : ""}`;
    });
    if (details) jogar(root);
    else act(root);
    await expect(part(root, "self-play")).not.toBeNull();
    const flying = details
      ? part(root, "flying-details")!
      : part(root, "self-card")!;
    seek(root, 0);
    const first = centre(flying);
    await expect(Math.hypot(first.x - box.x, first.y - box.y)).toBeLessThan(2);
    seek(root, VD.fly - 0.0001);
    const end = centre(flying);
    const counter = centre(guessesLeft(root).parentElement!);
    await expect(Math.hypot(end.x - counter.x, end.y - counter.y)).toBeLessThan(
      1.5,
    );
    seek(root, 0);
    await ended(root);
    await expect(shownNumber(guessesLeft(root))).toBe(String(to));
    await expect(cards.stop()).toEqual([1, 0]);
    const seen = numbers.stop();
    await expect([...new Set(seen.map((n) => parseInt(n)))]).toEqual([
      from,
      to,
    ]);
    await expect(seen).toContain(`${to} big`);
    await expect(seen).not.toContain(`${from} big`);
    // A timer, not a move: a slow frame may come late, never early.
    await expect(changed - clicked).toBeGreaterThan(VD.fly * 1000 - 20);
  };

export const ExtraLife: Story = {
  args: {
    setup: { hand: ["x-ray", "extra-life", "block"] },
    opened: [],
    then: [playCard("extra-life")],
  },
  play: addsGuess(2, 3),
};
export const ExtraLifeSingle = single(ExtraLife);

/** Desfazer mid-flight: the card is back at once, and the number is its own. */
export const ExtraLifeUndoneMidFlight: Story = {
  args: ExtraLife.args,
  play: async ({ canvasElement: root }) => {
    act(root);
    await expect(shownNumber(guessesLeft(root))).toBe("2");
    await new Promise((done) => setTimeout(done, (VD.fly * 1000) / 2));
    press(root, "Back");
    await ended(root);
    await expect(shownNumber(guessesLeft(root))).toBe("2");
    await expect(guessesLeft(root).textContent).toBe("2");
    await expect(shown(heldCard(root, "extra-life"))).toBe(true);
  },
};

export const ExtraLifeFromDetails: Story = {
  args: {
    setup: { hand: ["x-ray", "extra-life", "block"] },
    opened: [],
    then: [openCard(1)],
    single: true,
  },
  play: addsGuess(2, 3, true),
};

/** Another one, earned after the first: from 3 to 4. */
export const SecondExtraLife: Story = {
  args: {
    setup: { hand: ["extra-life", "x-ray"] },
    opened: [playCard("extra-life")],
    late: { nina: [up("x-ray"), up("extra-life")] },
    then: [playCard("extra-life")],
  },
  play: addsGuess(3, 4),
};

/** The Double stays lifted in its well, and the hand closes around it. */
export const ExtraLifeBesideDouble: Story = {
  args: {
    setup: { hand: ["extra-life", "x-ray"], doubles: 1 },
    opened: [],
    then: [playCard("extra-life")],
  },
  play: async (context) => {
    const root = context.canvasElement;
    const tops = record(() =>
      Math.round(realPile(root)!.getBoundingClientRect().top),
    );
    await addsGuess(2, 3)!(context);
    await expect(new Set(tops.stop()).size).toBe(1);
  },
};
