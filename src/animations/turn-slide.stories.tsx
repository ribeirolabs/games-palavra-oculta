import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import type {
  ActionInput,
  ActiveEffect,
  GameState,
  PlayerId,
  ScreenMode,
} from "../engine/types";
import { fakeReducedMotion } from "../fixtures/anim-attack-open";
import {
  act,
  doubleGame,
  eventually,
  undo,
  type DoubleSetup,
} from "../fixtures/anim-double";
import { davisPressure } from "../fixtures/card-pressure-anytime";
import { DoubleGame } from "../fixtures/DoubleGame";
import { davi, heldCards } from "../fixtures/fix-last-place-card-wait";
import { t } from "../i18n";
import { WRONG_SHOWS_AT } from "./anim-letter.timing";
import { DROP } from "./anim-played-card.timing";
import { SLIDE } from "./turn-slide.timing";

// Developer text, not game text. "Host" plays the story's next action, "Back" undoes the last.
// Row: Bia, Leo, Nina, Davi, Rui; Nina to play.

const NARROW = 320;

/** Nina's game from `doubleGame`, with `turn` to play, and these players blocked. */
const game =
  (
    setup: DoubleSetup = {},
    {
      turn = "nina",
      blocked = [],
    }: { turn?: PlayerId; blocked?: PlayerId[] } = {},
  ) =>
  (mode: ScreenMode, now: number): GameState => {
    const g = doubleGame({ doubles: 0, ...setup }, mode, now);
    const blocks = blocked.map((on, i): ActiveEffect => ({
      id: 60 + i,
      card: "block",
      from: "leo",
      on,
      sinceRound: 3,
      spent: false,
    }));
    return {
      ...g,
      turn: { player: turn },
      turnTimer: g.turnTimer && { ...g.turnTimer, owner: turn },
      effects: [...g.effects, ...blocks],
    };
  };

const timeUp = game({ timeUp: true });
const pass: ActionInput = { type: "passTurn" };
const miss: ActionInput = { type: "callLetter", letter: "Z" };
const wrongGuess: ActionInput = { type: "guessWord", guess: "avião" };

/** The real stage's row: the first on the page, before any scene's copy. */
const row = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-part="players"]')!;
const plate = (root: HTMLElement) =>
  row(root).querySelector<HTMLElement>(':scope > [data-part="plate"]');
const plateMotion = (root: HTMLElement) =>
  plate(root)
    ?.getAnimations()
    .find((a) => a.effect!.getTiming().delay === 0);
/** The plate's place: its slot, in panels from the row's start. */
const slotOf = (root: HTMLElement) =>
  Math.round(parseFloat(plate(root)!.style.left) / NARROW);
/** Where the plate set off from, in the same panels. */
const startSlot = (root: HTMLElement) => {
  const motion = plateMotion(root)!;
  const [first] = (motion.effect as KeyframeEffect).getKeyframes();
  const [x, y] = String(first!.translate)
    .split(" ")
    .map((v) => parseFloat(v) || 0);
  return { x: slotOf(root) + Math.round(x! / NARROW), y: y ?? 0 };
};
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));
const sliding = (root: HTMLElement) => !!root.querySelector("[data-sliding]");

/** From a click, how long until the plate sets off, in ms. */
async function setsOffAfter(root: HTMLElement) {
  await act(root);
  const clicked = document.timeline.currentTime as number;
  await eventually(() => expect(plateMotion(root)?.startTime).not.toBeNull());
  return Number(plateMotion(root)!.startTime) - clicked;
}

/** The plate goes from `from` to `to` (slots), set off by `act`, and the row is at rest again once it has dipped. */
const slides =
  (from: number, to: number, { single = false } = {}): Story["play"] =>
  async ({ canvasElement: root }) => {
    await expect(plate(root)).toBeNull();
    await act(root);
    await eventually(() => expect(plate(root)).not.toBeNull());
    await expect(slotOf(root)).toBe(to);
    await expect(startSlot(root)).toEqual({ x: from, y: 0 });
    await expect(plateMotion(root)!.effect!.getTiming().duration).toBe(
      SLIDE.go * 1000,
    );
    if (!single) await expect(sliding(root)).toBe(true);
    await eventually(() => expect(plate(root)).toBeNull());
    await expect(sliding(root)).toBe(false);
  };

const meta = {
  title: "Animations/TurnSlide",
  component: DoubleGame,
  parameters: { layout: "fullscreen" },
  args: { actions: [] },
} satisfies Meta<typeof DoubleGame>;

export default meta;
type Story = StoryObj<typeof meta>;

/** vz_passa: Nina's time is up and the host passes: the plate goes to Davi, beside her. */
export const Passa: Story = {
  args: { start: timeUp, actions: [pass] },
  play: slides(2, 3),
};

/** vz_longe: from Rui, at the end, across the row to Bia. */
export const Longe: Story = {
  args: { start: game({ timeUp: true }, { turn: "rui" }), actions: [pass] },
  play: slides(4, 0),
};

/** vz_desfaz: the pass undone: the plate goes back to Nina, with her bar's time. */
export const Desfaz: Story = {
  args: { start: timeUp, actions: [pass] },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(plate(root)).toBeNull());
    await undo(root);
    await eventually(() => expect(plate(root)).not.toBeNull());
    await expect(slotOf(root)).toBe(2);
    await expect(startSlot(root).x).toBe(3);
    // Davi's full bar goes back to Nina's empty one.
    const fill = plate(root)!.querySelector('[role="progressbar"] > div')!;
    const [glide] = fill.getAnimations();
    await expect(
      (glide!.effect as KeyframeEffect).getKeyframes().map((k) => k.width),
    ).toEqual([expect.stringMatching(/^(100|9\d(\.\d+)?)%$/), "0%"]);
  },
};

/** vz_rodada: every score equal, so no last-place card: the next round's plate falls onto its starter. */
export const Rodada: Story = {
  args: {
    start: (mode, now) => {
      const g = game()(mode, now);
      return {
        ...g,
        phase: { kind: "roundEnd", end: { kind: "nobody" } },
        turn: null,
        turnTimer: null,
        players: g.players.map((p) => ({ ...p, score: 10 })),
      } as GameState;
    },
    actions: [{ type: "nextRound" }],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(plate(root)).not.toBeNull());
    await expect(startSlot(root).y).toBe(-SLIDE.fallFrom);
    await expect(plateMotion(root)!.effect!.getTiming().duration).toBe(
      SLIDE.fall * 1000,
    );
    await eventually(() => expect(plate(root)).toBeNull());
  },
};

/** The last-place card is up: the plate waits until Continuar closes it and its scene ends. */
export const AfterLastPlaceCards: Story = {
  args: {
    start: (mode) => heldCards([davi], mode),
    actions: [{ type: "closeLastPlaceCards" }],
  },
  play: async ({ canvasElement: root }) => {
    await sleep(500);
    await expect(plate(root)).toBeNull();
    await act(root);
    await eventually(() => expect(plate(root)).not.toBeNull());
    await expect(plateMotion(root)!.startTime).toBeNull();
    await eventually(() => expect(plateMotion(root)?.startTime).not.toBeNull());
    await expect(root.querySelector("[data-playing]")).toBeNull();
    await expect(startSlot(root).y).toBe(-SLIDE.fallFrom);
  },
};

/** Davi guesses the word on his turn, then the host undoes it: the plate comes back to Davi from Davi, so nothing moves. */
export const UndoOutOfRoundEnd: Story = {
  args: {
    start: game({}, { turn: "davi" }),
    actions: [{ type: "guessWord", guess: "aeroporto" }],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() =>
      expect(root.querySelector('[data-part="round-end"]')).not.toBeNull(),
    );
    await undo(root);
    await sleep(300);
    await expect(plate(root)).toBeNull();
  },
};

/** A missed letter: the plate sets off when the scene shows the miss, at 1.2 s. */
export const WrongLetter: Story = {
  args: { start: game(), actions: [miss] },
  play: async ({ canvasElement: root }) => {
    const after = await setsOffAfter(root);
    await expect(after).toBeGreaterThanOrEqual(WRONG_SHOWS_AT * 1000 - 50);
    await expect(after).toBeLessThan(WRONG_SHOWS_AT * 1000 + 300);
  },
};

/** The miss loses Nina's waiting Double: the plate sets off once the card has dropped. */
export const WrongLetterWithDouble: Story = {
  args: { start: game({ doubles: 1 }), actions: [miss] },
  play: async ({ canvasElement: root }) => {
    const after = await setsOffAfter(root);
    await expect(after).toBeGreaterThanOrEqual(
      (WRONG_SHOWS_AT + DROP) * 1000 - 50,
    );
  },
};

/** vz_erra: a wrong word guess. Nina's guesses left change at once and the plate waits 0.6 s; undone before that, nothing slides. */
export const WrongGuess: Story = {
  args: { start: game(), actions: [wrongGuess] },
  play: async ({ canvasElement: root }) => {
    const guesses = () =>
      row(root).children[2]!.querySelector(
        `[aria-label="${t("ui-player-panel.guesses", { left: 1, max: 2 })}"]`,
      );
    await expect(guesses()).toBeNull();
    await act(root);
    await expect(guesses()).not.toBeNull();
    await undo(root);
    await sleep(SLIDE.guess * 1000 + 200);
    await expect(plate(root)).toBeNull();
    await expect(sliding(root)).toBe(false);

    const after = await setsOffAfter(root);
    await expect(after).toBeGreaterThanOrEqual(SLIDE.guess * 1000 - 50);
    await expect(after).toBeLessThan(SLIDE.guess * 1000 + 300);
  },
};

/** Davi is blocked: one slide, straight from Nina to Rui. */
export const BlockSkip: Story = {
  args: {
    start: game({ timeUp: true }, { blocked: ["davi"] }),
    actions: [pass],
  },
  play: slides(2, 4),
};

/** Undone before the plate lands: it goes back to Nina from where it is. */
export const Chained: Story = {
  args: { start: timeUp, actions: [pass] },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(plateMotion(root)?.startTime).not.toBeNull());
    await sleep(200);
    await undo(root);
    await eventually(() => expect(slotOf(root)).toBe(2));
    const { x } = startSlot(root);
    // Between Nina's and Davi's slots, not at Davi's.
    const [first] = (
      plateMotion(root)!.effect as KeyframeEffect
    ).getKeyframes();
    const px = parseFloat(String(first!.translate));
    await expect(px).toBeGreaterThan(0);
    await expect(px).toBeLessThan(NARROW);
    await expect(x).toBeLessThanOrEqual(3);
  },
};

/** Everyone else is out: the miss gives Nina her turn again. The bar refills at 1.2 s; the plate stays. */
export const SameAgain: Story = {
  args: { start: game({ alone: true, lastGuess: false }), actions: [miss] },
  play: async ({ canvasElement: root }) => {
    await act(root);
    const fill = () => row(root).querySelector('[role="progressbar"] > div')!;
    await eventually(() => expect(fill().getAnimations()).toHaveLength(1));
    const [refill] = fill().getAnimations();
    await expect(refill!.effect!.getTiming().duration).toBe(
      SLIDE.refill * 1000,
    );
    await expect(plate(root)).toBeNull();
    await expect(sliding(root)).toBe(false);
  },
};

/** Nina leaves on her turn: the row changes at once, and the plate falls onto Davi. */
export const PlayerLeaves: Story = {
  args: {
    start: game(),
    actions: [{ type: "playerLeaves", player: "nina" }],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(plate(root)).not.toBeNull());
    await expect(startSlot(root).y).toBe(-SLIDE.fallFrom);
    // Davi is now third.
    await expect(slotOf(root)).toBe(2);
  },
};

/** Play again from the podium: the game opens with no motion. */
export const PlayAgain: Story = {
  args: {
    start: (mode, now) => {
      const g = game()(mode, now);
      return {
        ...g,
        phase: { kind: "podium", winners: ["nina"] },
        turn: null,
        turnTimer: null,
      } as GameState;
    },
    actions: [{ type: "playAgain" }],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await sleep(800);
    await expect(plate(root)).toBeNull();
  },
};

/** Paused right after the pass: the same slide, in the paused grey. */
export const Paused: Story = {
  args: {
    start: timeUp,
    actions: [pass, { type: "setPause", reason: "manual", paused: true }],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await act(root);
    await eventually(() => expect(plate(root)).not.toBeNull());
    const fill = plate(root)!.querySelector('[role="progressbar"] > div')!;
    await expect(fill.className).toContain("from-brass-425");
    await eventually(() => expect(plate(root)).toBeNull());
  },
};

/** Davi plays Pressure on Bia, then Rui's time is up and the host passes: her 5 s start in the warning. The countdown shows as the plate lands. */
export const PressureWarning: Story = {
  args: {
    start: (mode, now) =>
      davisPressure(
        game({ timeUp: true }, { turn: "rui" })(mode, now),
        now,
        "bia",
      ),
    actions: [pass],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(plate(root)).not.toBeNull());
    // After Rui's old 0, which shrinks away.
    const disc = [...plate(root)!.querySelectorAll('[role="timer"]')].at(-1);
    await expect(disc).not.toBeNull();
    const [wait] = disc!.parentElement!.getAnimations();
    await expect(wait!.effect!.getTiming().duration).toBe(SLIDE.go * 1000);
  },
};

/** Eight players, the plate zoomed with the row. */
export const EightPlayers: Story = {
  args: { start: game({ timeUp: true, crowd: true }), actions: [pass] },
  play: slides(2, 3),
};

/** mk_vez: Davi's Block leaves as the plate lands on Rui, not before. */
export const MarksLand: Story = {
  args: {
    start: game({ timeUp: true }, { blocked: ["davi"] }),
    actions: [pass],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(plateMotion(root)?.startTime).not.toBeNull());
    const start = Number(plateMotion(root)!.startTime);
    const block = row(root).querySelector('[data-leaving="block"]');
    await expect(block).not.toBeNull();
    const [exit] = block!.firstElementChild!.getAnimations();
    await expect(Number(exit!.startTime) - start).toBeCloseTo(
      SLIDE.go * 1000,
      -1,
    );
  },
};

/** Davi guesses the word mid-slide: the slide ends, and the results come up. */
export const RoundEndsMidSlide: Story = {
  args: {
    start: timeUp,
    actions: [pass, { type: "guessWord", guess: "aeroporto" }],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(plateMotion(root)?.startTime).not.toBeNull());
    await act(root);
    await eventually(() => expect(plate(root)).toBeNull());
    await expect(sliding(root)).toBe(false);
  },
};

/** The turn passes in one frame. */
export const ReducedMotion: Story = {
  args: { start: timeUp, actions: [pass] },
  beforeEach: fakeReducedMotion,
  play: async ({ canvasElement: root }) => {
    await act(root);
    await sleep(300);
    await expect(plate(root)).toBeNull();
    await expect(sliding(root)).toBe(false);
  },
};

/** The single screen draws each moment anew: a pause mid-slide picks the plate up where it is. */
export const PassaSingle: Story = {
  args: {
    single: true,
    start: timeUp,
    actions: [pass, { type: "setPause", reason: "manual", paused: true }],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(plateMotion(root)?.startTime).not.toBeNull());
    const start = plateMotion(root)!.startTime;
    await sleep(150);
    await act(root);
    await eventually(() =>
      expect(
        root.querySelector(`[aria-label="${t("ui-turn-timer.bar")}"]`),
      ).not.toBeNull(),
    );
    await expect(plateMotion(root)?.startTime).toBe(start);
    await eventually(() => expect(plate(root)).toBeNull());
  },
};
