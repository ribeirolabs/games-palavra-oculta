import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import type {
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  Letter,
  PlayerId,
  ScreenMode,
} from "../engine/types";
import {
  act,
  doubleGame,
  eventually,
  undo,
  type DoubleSetup,
} from "../fixtures/anim-double";
import { DoubleGame } from "../fixtures/DoubleGame";
import { t } from "../i18n";

// Developer text, not game text. "Host" plays the story's action, "Back" undoes it.

type Mark = "curse" | "block" | "toll" | "pressure";

/** Nina's game from `doubleGame`, with these marks: `[card, on, spent]`. */
const withMarks =
  (setup: DoubleSetup, marks: [Mark, PlayerId, boolean?][]) =>
  (mode: ScreenMode, now: number): GameState => {
    const game = doubleGame({ doubles: 0, ...setup }, mode, now);
    const effects = marks.map(([card, on, spent = false], i): ActiveEffect => ({
      id: 50 + i,
      card,
      from: on === "leo" ? "bia" : "leo",
      on,
      sinceRound: 3,
      spent,
    }));
    return { ...game, effects: [...game.effects, ...effects] };
  };

const call = (letter: Letter): ActionInput => ({ type: "callLetter", letter });

/**
 * The marks of `card` drawn now, in every row on the page (the real one and a
 * scene's copy), that still take room and show.
 */
const showing = (root: HTMLElement, card: Mark) =>
  [
    ...root.querySelectorAll<HTMLElement>(
      `[role="img"][aria-label="${t(`i18n-cards.${card}.name`)}"], [data-leaving="${card}"]`,
    ),
  ].filter(
    (slot) =>
      slot.getBoundingClientRect().width > 0.5 &&
      getComputedStyle(slot.firstElementChild!).opacity !== "0" &&
      slot.checkVisibility({ visibilityProperty: true }),
  ).length;

const leaving = (root: HTMLElement, card: Mark) =>
  root.querySelectorAll(`[data-leaving="${card}"]`).length;

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** From the "Host" click: the mark stays at 1.2 s, and is gone well after it starts at 1.45 s. */
const curseLeavesOnLetter: Story["play"] = async ({ canvasElement: root }) => {
  await eventually(() => expect(showing(root, "curse")).toBeGreaterThan(0));
  await act(root);
  const clicked = performance.now();
  await sleep(1200);
  await expect(showing(root, "curse")).toBeGreaterThan(0);
  await eventually(() => expect(showing(root, "curse")).toBe(0));
  await expect(performance.now() - clicked).toBeGreaterThan(1450);
  await eventually(() => expect(leaving(root, "curse")).toBe(0));
};

const meta = {
  title: "Animations/MarkExit",
  component: DoubleGame,
  parameters: { layout: "fullscreen" },
  args: { actions: [] },
} satisfies Meta<typeof DoubleGame>;

export default meta;
type Story = StoryObj<typeof meta>;

/** mk_maldicao: Nina's Curse leaves where the first tile's "+1" would have shown. */
export const CurseOnRightLetter: Story = {
  args: {
    start: withMarks({ cursed: true }, []),
    actions: [call("R")],
  },
  play: curseLeavesOnLetter,
};

export const CurseOnRightLetterSingle: Story = {
  args: { ...CurseOnRightLetter.args, single: true },
  play: curseLeavesOnLetter,
};

/** A second letter right after: the Curse still waits for its exit, in the next scene's old row too. */
export const CurseThenAnotherLetter: Story = {
  args: {
    start: withMarks({ cursed: true }, []),
    actions: [call("R"), call("Z")],
  },
  play: async (context) => {
    const root = context.canvasElement;
    await eventually(() => expect(showing(root, "curse")).toBeGreaterThan(0));
    await act(root);
    const clicked = performance.now();
    await act(root);
    await sleep(1200 - (performance.now() - clicked));
    await expect(showing(root, "curse")).toBeGreaterThan(0);
    await eventually(() => expect(showing(root, "curse")).toBe(0));
    await expect(performance.now() - clicked).toBeGreaterThan(1450);
  },
};

/** mk_vez: Nina's time is up and the host passes; her Pressure and Davi's Block leave together, as the turn goes to Rui. */
export const PressureAndBlockOnTurnChange: Story = {
  args: {
    start: withMarks({ timeUp: true }, [
      ["pressure", "nina", true],
      ["block", "davi"],
    ]),
    actions: [{ type: "passTurn" }],
  },
  play: async ({ canvasElement: root }) => {
    await expect(showing(root, "pressure")).toBe(1);
    await expect(showing(root, "block")).toBe(1);
    await act(root);
    await eventually(() => expect(leaving(root, "pressure")).toBe(1));
    await expect(leaving(root, "block")).toBe(1);
    await eventually(() => {
      expect(showing(root, "pressure")).toBe(0);
      expect(showing(root, "block")).toBe(0);
    });
    await eventually(() =>
      expect(leaving(root, "pressure") + leaving(root, "block")).toBe(0),
    );
  },
};

/** The letter that ends the round lifts the Curse in the old row; the Toll stays for the results. */
export const CurseEndsRoundTollHeld: Story = {
  args: {
    start: withMarks({ cursed: true, called: "aotmsep" }, [["toll", "nina"]]),
    actions: [call("R")],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(leaving(root, "curse")).toBeGreaterThan(0));
    await eventually(() => expect(showing(root, "curse")).toBe(0));
    await expect(showing(root, "toll")).toBeGreaterThan(0);
  },
};

/** With a Double waiting, the old row stays longer: its Curse leaves and never comes back. */
export const CurseEndsRoundWithDouble: Story = {
  args: {
    start: withMarks({ doubles: 1, cursed: true, called: "aotmsep" }, []),
    actions: [call("R")],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(leaving(root, "curse")).toBeGreaterThan(0));
    await eventually(() => expect(showing(root, "curse")).toBe(0));
    await sleep(1000);
    await expect(showing(root, "curse")).toBe(0);
  },
};

const hand: CardId[] = ["block", "x-ray"];

/** Nina blocks Davi, then the host undoes it: the mark leaves at once, back on the target pick. */
export const UndoBlockSingle: Story = {
  args: {
    single: true,
    start: withMarks({ hand }, []),
    actions: [
      { type: "playCard", player: "nina", card: "block" },
      { type: "chooseTarget", target: "davi" },
    ],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await act(root);
    await eventually(() => expect(showing(root, "block")).toBe(1));
    await sleep(500);
    await undo(root);
    const undone = performance.now();
    await eventually(() => expect(leaving(root, "block")).toBe(1));
    await eventually(() => expect(showing(root, "block")).toBe(0));
    // At once: its whole exit, not a wait first.
    await expect(performance.now() - undone).toBeLessThan(1500);
  },
};

/** Only this query is faked, and only while the story runs: the mark is gone at once. */
export const ReducedMotion: Story = {
  ...CurseOnRightLetter,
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
  play: async ({ canvasElement: root }) => {
    await eventually(() => expect(showing(root, "curse")).toBeGreaterThan(0));
    await act(root);
    await eventually(() => expect(showing(root, "curse")).toBe(0));
    await expect(leaving(root, "curse")).toBe(0);
  },
};
