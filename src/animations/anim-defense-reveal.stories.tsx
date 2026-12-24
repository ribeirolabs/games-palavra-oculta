import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { defenses } from "../engine/deck";
import type { ActionInput, DefenseCardId } from "../engine/types";
import { revealWait } from "../fixtures";
import {
  aim,
  fakeReducedMotion,
  pause,
  playCard,
} from "../fixtures/anim-attack-open";
import { UndoGame } from "../fixtures/UndoGame";
import { down, up } from "../fixtures/wire-reaction";
import { t } from "../i18n";

// Developer text, not game text. "Host" plays the story's next action, "Back"
// is the real undo.

const meta = {
  title: "Animations/DefenseReveal",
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
/** Nina's Block, aimed at Davi, who holds `hand`. */
const attack = (
  hand: ReturnType<typeof up>[],
  then: ActionInput[] = [],
  nina = [up("block")],
): Story["args"] => ({
  hands: { nina, davi: hand },
  opened: [playCard("block")],
  then: [aim("davi"), ...then],
});

const press = (root: HTMLElement, name: "Host" | "Back") =>
  userEvent.click(within(root).getByRole("button", { name }));
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const board = (root: HTMLElement) =>
  root.querySelector<HTMLElement>(
    `main [role="region"][aria-label="${t("ui-attack-countdown.region")}"]`,
  );
const cards = (root: HTMLElement) =>
  [...board(root)!.querySelectorAll('[data-part="defense-card"]')].map((el) =>
    el.firstElementChild!.getAttribute("aria-label"),
  );
const nameOf = (id: DefenseCardId) => t(`i18n-cards.${id}.name`);
const back = t("i18n-cards.faceDown.label");
/** No defense's name or art is anywhere in the page. */
const untold = (root: HTMLElement) => {
  const html = root.innerHTML;
  return defenses.every(
    (id) => !html.includes(nameOf(id)) && !html.includes(`"${id}"`),
  );
};
const ring = (root: HTMLElement) =>
  board(root)!.querySelector('[role="timer"]');

/** Nothing moves on the board, and nothing the scene wrote is left. */
const clean = async (root: HTMLElement) => {
  await waitFor(
    () => expect(root.querySelector('[data-part="defense-glow"]')).toBeNull(),
    { timeout: 3000 },
  );
  await expect(root.querySelector('[data-part="picker-card"]')).toBeNull();
  const running = board(root)
    ?.getAnimations({ subtree: true })
    .filter((a) => !(a instanceof CSSTransition || a instanceof CSSAnimation))
    // The ring's own drain
    .filter((a) => !(a.effect as KeyframeEffect).target?.closest("svg"));
  await expect(running ?? []).toHaveLength(0);
};
const allUp = (root: HTMLElement, ...ids: DefenseCardId[]) =>
  waitFor(() => expect(cards(root)).toEqual(ids.map(nameOf)), {
    timeout: 5000,
  });

/** One Shield: untold until its turn, then the ring comes in with all 5 seconds. */
export const One: Story = {
  args: attack([down("shield")]),
  play: async ({ canvasElement: root }) => {
    await press(root, "Host");
    await expect(cards(root)).toEqual([back]);
    await expect(untold(root)).toBe(true);
    await expect(ring(root)).toBeNull();
    await wait(1000);
    await expect(untold(root)).toBe(true);
    await expect(
      root.querySelector('[data-part="defense-glow"]'),
    ).not.toBeNull();
    await allUp(root, "shield");
    await waitFor(() => expect(ring(root)).toHaveTextContent("5"));
    await clean(root);
  },
};

/** Three share one suspense and turn in hand order. */
export const Three: Story = {
  args: attack([down("shield"), down("reverse"), down("capture")]),
  play: async ({ canvasElement: root }) => {
    const seen = new Set<string>();
    const look = setInterval(
      () => board(root) && seen.add(cards(root).join()),
      10,
    );
    try {
      await press(root, "Host");
      await expect(untold(root)).toBe(true);
      await allUp(root, "shield", "reverse", "capture");
    } finally {
      clearInterval(look);
    }
    const [a, b, c] = (["shield", "reverse", "capture"] as const).map(nameOf);
    await expect([...seen]).toEqual(
      expect.arrayContaining([
        [back, back, back].join(),
        [a, back, back].join(),
        [a, b, back].join(),
      ]),
    );
    await expect([...seen]).not.toContain([back, b, c].join());
    await clean(root);
  },
};

/** The Deflect was already open: it arrives as it is. */
export const Mix: Story = {
  args: attack([up("deflect"), down("shield")]),
  play: async ({ canvasElement: root }) => {
    await press(root, "Host");
    await expect(cards(root)).toEqual([nameOf("deflect"), back]);
    await allUp(root, "deflect", "shield");
    await clean(root);
  },
};

export const OneInSingle: Story = single(One);
export const ThreeInSingle: Story = single(Three);

/** Eight players: the tray is drawn smaller. */
export const Crowd: Story = {
  args: { ...attack([down("shield")])!, setup: { crowd: true } },
  play: One.play!,
};

/** Davi's Reverse plays first, over Nina's Shield, still face down. */
export const AfterReverse: Story = {
  args: attack(
    [down("reverse")],
    [{ type: "playDefense", card: "reverse" }],
    [up("block"), down("shield")],
  ),
  play: async ({ canvasElement: root }) => {
    await press(root, "Host");
    await waitFor(() => expect(ring(root)).not.toBeNull(), { timeout: 4000 });
    await clean(root);
    await press(root, "Host");
    await expect(cards(root)).toEqual([back]);
    await wait(2200);
    await expect(cards(root)).toEqual([back]);
    await expect(root.innerHTML).not.toContain(nameOf("shield"));
    await allUp(root, "shield");
    await clean(root);
  },
};

/** Davi deflects to Rui: another pick, onto the mirrored board. */
export const AfterDeflect: Story = {
  args: attack(
    [down("deflect")],
    [
      { type: "playDefense", card: "deflect" },
      { type: "chooseRedirectTarget", target: "rui" },
    ],
  ),
  play: async ({ canvasElement: root }) => {
    await press(root, "Host");
    await waitFor(() => expect(ring(root)).not.toBeNull(), { timeout: 4000 });
    await clean(root);
    await press(root, "Host");
    await wait(2700);
    await press(root, "Host");
    await expect(cards(root)).toEqual([back]);
    await allUp(root, "shield");
    await clean(root);
  },
};

/** A pause cuts the scene, and the card still turns. */
export const PausedInTheMiddle: Story = {
  args: attack([down("shield")], [pause("manual")]),
  play: async ({ canvasElement: root }) => {
    await press(root, "Host");
    await wait(700);
    await press(root, "Host");
    await clean(root);
    await expect(cards(root)).toEqual([back]);
    await expect(ring(root)).toHaveTextContent("5");
    await allUp(root, "shield");
  },
};

/** An undo in the middle: the board is gone, and Davi's card is face down. */
export const UndoneInTheMiddle: Story = {
  args: attack([down("shield")]),
  play: async ({ canvasElement: root }) => {
    await press(root, "Host");
    await wait(1000);
    await press(root, "Back");
    await expect(board(root)).toBeNull();
    await clean(root);
    await wait(1000);
    await expect(untold(root)).toBe(true);
  },
};

/** No shake, light or turn: the card shows after the same wait. */
export const ReducedMotion: Story = {
  beforeEach: fakeReducedMotion,
  args: attack([down("shield")]),
  play: async ({ canvasElement: root }) => {
    await press(root, "Host");
    await clean(root);
    await wait(900);
    await expect(cards(root)).toEqual([back]);
    await expect(ring(root)).toBeNull();
    await wait(revealWait() - 900);
    await allUp(root, "shield");
    await waitFor(() => expect(ring(root)).toHaveTextContent("5"));
  },
};
