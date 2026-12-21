import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import type { ActionInput } from "../engine/types";
import {
  act,
  eventually,
  moves,
  near,
  part,
  realBet,
  realPile,
  record,
  settled,
  shown,
  stageWord,
  stageWorth,
  undo,
} from "../fixtures/anim-double";
import { DoubleGame } from "../fixtures/DoubleGame";

// Developer text, not game text. "Host" plays the story's action, "Back" undoes it.

const playBet: ActionInput = {
  type: "playCard",
  player: "nina",
  card: "all-or-nothing",
};

const meta = {
  title: "Animations/AllOrNothing",
  component: DoubleGame,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DoubleGame>;

export default meta;
type Story = StoryObj<typeof meta>;

const single = (story: Story): Story => ({
  ...story,
  args: { ...story.args!, single: true } as Story["args"],
});

const flying = (root: HTMLElement) => part(root, "flying-bet");

/** The card goes to "Palavra vale" and back, and the number counts up from `from` to `to`. */
const counts =
  (from: number, to: number): Story["play"] =>
  async ({ canvasElement: root }) => {
    await expect(stageWorth(root)).toBe(String(from));
    const values = record(() => stageWorth(root));
    const pile = realPile(root)?.getBoundingClientRect();
    await act(root);
    await eventually(() => expect(flying(root)).not.toBeNull());
    // The card is drawn once, and nothing else in the hand moves.
    await expect(shown(realBet(root))).toBe(false);
    if (pile)
      await expect(near(realPile(root)!.getBoundingClientRect(), pile)).toBe(
        true,
      );
    // The last frames: the copy is over the card it stands for.
    await eventually(() => {
      expect(stageWorth(root)).toBe(String(to));
      expect(
        near(
          flying(root)!.getBoundingClientRect(),
          realBet(root)!.getBoundingClientRect(),
        ),
      ).toBe(true);
    });
    await settled(root);
    await expect(shown(realBet(root))).toBe(true);
    const seen = values.stop().map(Number);
    await expect(seen[0]).toBe(from);
    await expect(seen.at(-1)).toBe(to);
    await expect(seen.length).toBeGreaterThan(4);
    await expect(seen).toEqual([...seen].sort((a, b) => a - b));
  };

export const Played: Story = {
  args: {
    setup: { doubles: 0, called: "at", hand: ["all-or-nothing", "x-ray"] },
    actions: [playBet],
  },
  play: counts(14, 42),
};
export const PlayedSingle = single(Played);

/** The Double stays lifted and still, and its ×2 is counted already. */
export const PlayedBesideDouble: Story = {
  args: {
    setup: { called: "at", hand: ["all-or-nothing", "x-ray"] },
    actions: [playBet],
  },
  play: counts(28, 84),
};
export const PlayedBesideDoubleSingle = single(PlayedBesideDouble);

export const PlayedBesideTwoDoubles: Story = {
  args: {
    setup: { doubles: 2, called: "at", hand: ["x-ray", "all-or-nothing"] },
    actions: [playBet],
  },
  play: counts(56, 168),
};
export const PlayedBesideTwoDoublesSingle = single(PlayedBesideTwoDoubles);

/** The line opens to the longer number. */
export const PlayedGainsDigit: Story = {
  args: {
    setup: {
      doubles: 0,
      word: "cinema",
      called: "ci",
      hand: ["all-or-nothing"],
    },
    actions: [playBet],
  },
  play: counts(8, 24),
};
export const PlayedGainsDigitSingle = single(PlayedGainsDigit);

/** The Double kept the fifth place after a bet that is gone. */
export const PlayedFivePlaces: Story = {
  args: {
    setup: {
      doubleSlot: 4,
      called: "at",
      hand: ["x-ray", "block", "all-or-nothing"],
    },
    actions: [playBet],
  },
  play: async (context) => {
    const root = context.canvasElement;
    const wells = () => realBet(root)?.parentElement?.parentElement?.children;
    await counts(28, 84)!(context);
    await expect(wells()).toHaveLength(5);
  },
};
export const PlayedFivePlacesSingle = single(PlayedFivePlaces);

export const PlayedCrowd: Story = {
  args: {
    setup: {
      doubles: 0,
      crowd: true,
      called: "at",
      hand: ["x-ray", "block", "all-or-nothing"],
    },
    actions: [playBet],
  },
  play: counts(14, 42),
};
export const PlayedCrowdSingle = single(PlayedCrowd);

/** A letter called mid-scene: its own scene takes over, with the right number. */
export const PlayedInterrupted: Story = {
  args: {
    ...Played.args!,
    actions: [playBet, { type: "callLetter", letter: "E" }],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(flying(root)).not.toBeNull());
    await act(root);
    await eventually(() => expect(flying(root)).toBeNull());
    await expect(stageWorth(root)).toBe("42");
    await eventually(() => expect(stageWord(root)).toContain("E"));
    await settled(root);
    await expect(shown(realBet(root))).toBe(true);
    await expect(stageWorth(root)).toBe("36");
  },
};
export const PlayedInterruptedSingle = single(PlayedInterrupted);

/** Undone mid-scene, the card is back in the hand with no movement. */
export const Undo: Story = {
  args: Played.args!,
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(flying(root)).not.toBeNull());
    await undo(root);
    await eventually(() => expect(flying(root)).toBeNull());
    await expect(realBet(root)).toBeNull();
    await expect(stageWorth(root)).toBe("14");
    await expect(moves(root)).toHaveLength(0);
  },
};

/** The lifted card and the triple at once. Only this query is faked, and only while the story runs. */
export const ReducedMotion: Story = {
  args: Played.args!,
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
    const values = record(() => stageWorth(root));
    const cards = record(() => !!flying(root));
    await act(root);
    await eventually(() => expect(shown(realBet(root))).toBe(true));
    await expect(values.stop()).toEqual(["14", "42"]);
    await expect(cards.stop()).toEqual([false]);
  },
};
