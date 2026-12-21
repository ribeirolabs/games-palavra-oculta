import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import type { ActionInput } from "../engine/types";
import {
  act,
  eventually,
  handCards,
  moves,
  part,
  playedCounts,
  realBet,
  realHand,
  realPile,
  record,
  settled,
  shown,
  stageWord,
  stageWorth,
  undo,
  undoneCounts,
} from "../fixtures/anim-double";
import { DoubleGame } from "../fixtures/DoubleGame";

// Developer text, not game text. "Host" plays the story's action, "Back" undoes it.

const playBet: ActionInput = {
  type: "playCard",
  player: "nina",
  card: "all-or-nothing",
};

const counts = (from: number, to: number) => playedCounts("bet", from, to);
const flying = (root: HTMLElement) => part(root, "flying-icon");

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

export const Played: Story = {
  args: {
    setup: { doubles: 0, called: "at", hand: ["all-or-nothing", "x-ray"] },
    actions: [playBet],
  },
  play: counts(14, 42),
};
export const PlayedSingle = single(Played);

/** The Double stays lifted and still, and the bet's icon goes to the right of its own. */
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
    await counts(28, 84)!(context);
    await expect(realHand(context.canvasElement)!.children).toHaveLength(5);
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

/** Played while the Double's count still runs: the number goes on from the one on screen. */
export const PlayedRightAfterDouble: Story = {
  args: {
    setup: { doubles: 0, called: "at", hand: ["double", "all-or-nothing"] },
    actions: [{ type: "playCard", player: "nina", card: "double" }, playBet],
  },
  play: async ({ canvasElement: root }) => {
    const values = record(() => stageWorth(root));
    await act(root);
    await eventually(() =>
      expect(Number(stageWorth(root))).toBeGreaterThan(14),
    );
    await act(root);
    await eventually(() => expect(stageWorth(root)).toBe("84"));
    const seen = values.stop().map(Number);
    await expect(seen).toEqual([...seen].sort((a, b) => a - b));
    await settled(root);
  },
};

/** A letter called mid-scene: its own scene takes over, with the right number. */
export const PlayedInterrupted: Story = {
  args: {
    ...Played.args!,
    actions: [playBet, { type: "callLetter", letter: "E" }],
  },
  play: async ({ canvasElement: root }) => {
    const values = record(() => stageWorth(root));
    await act(root);
    await eventually(() => expect(flying(root)).not.toBeNull());
    await act(root);
    await eventually(() => expect(flying(root)).toBeNull());
    // From the number on screen, which had no time to rise, to the letter's.
    await eventually(() => expect(stageWord(root)).toContain("E"));
    await settled(root);
    await expect(shown(realBet(root))).toBe(true);
    await expect(stageWorth(root)).toBe("36");
    await expect(values.stop()).not.toContain("42");
  },
};
export const PlayedInterruptedSingle = single(PlayedInterrupted);

/** The icon goes back into the card, which settles and can be clicked again. */
export const Undo: Story = {
  args: Played.args!,
  play: async (context) => {
    await undoneCounts("bet", 42, 14)(context);
    await expect(realBet(context.canvasElement)).toBeNull();
    await expect(
      shown(handCards(context.canvasElement).get("Tudo ou nada")),
    ).toBe(true);
  },
};
export const UndoSingle = single(Undo);

/** The Double and its icon stay as they are. */
export const UndoBesideDouble: Story = {
  args: PlayedBesideDouble.args!,
  play: async (context) => {
    const { canvasElement: root } = context;
    const double = record(
      () =>
        shown(part(root, "icon-waiting")) &&
        realPile(root)!.getBoundingClientRect().top,
    );
    await undoneCounts("bet", 84, 28)(context);
    await expect(double.stop()).toHaveLength(1);
  },
};
export const UndoBesideDoubleSingle = single(UndoBesideDouble);

/** Before the icon lands: it goes back from beside the number, which never changed. */
export const UndoMidScene: Story = {
  args: Played.args!,
  play: async ({ canvasElement: root }) => {
    const values = record(() => stageWorth(root));
    await act(root);
    await eventually(() => expect(flying(root)).not.toBeNull());
    await undo(root);
    await eventually(() => expect(part(root, "undo-play")).not.toBeNull());
    await eventually(() => expect(flying(root)).toBeNull());
    await expect(realBet(root)).toBeNull();
    await settled(root);
    await expect(values.stop()).toEqual(["14"]);
  },
};

/** Rui cuts in: the number falls to his at once, without the icons. */
export const CutInFalls: Story = {
  args: {
    setup: { doubles: 2, betSlot: 1, called: "at" },
    actions: [{ type: "playCard", player: "rui", card: "cut-in" }],
  },
  play: async ({ canvasElement: root }) => {
    const values = record(() => stageWorth(root));
    await act(root);
    await eventually(() => expect(stageWorth(root)).toBe("14"));
    const seen = values.stop().map(Number);
    await expect(seen[0]).toBe(168);
    await expect(seen.length).toBeGreaterThan(4);
    await expect(seen).toEqual([...seen].sort((a, b) => b - a));
    await expect(
      root.querySelector('[data-part^="icon-"][aria-label]'),
    ).toBeNull();
    // Undone, it goes back up at once.
    await undo(root);
    await eventually(() => expect(stageWorth(root)).toBe("168"));
    await expect(shown(part(root, "icon-bet"))).toBe(true);
  },
};
export const CutInFallsSingle = single(CutInFalls);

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
    await eventually(() => expect(values.seen).toEqual(["14", "42"]));
    values.stop();
    await expect(shown(realBet(root))).toBe(true);
    await expect(cards.stop()).toEqual([false]);
  },
};

/** Opened with the bet on: nothing plays, and the number is there. */
export const Reload: Story = {
  args: { setup: { doubles: 0, betSlot: 0, called: "at" }, actions: [] },
  play: async ({ canvasElement: root }) => {
    await expect(stageWorth(root)).toBe("42");
    await expect(shown(part(root, "icon-bet"))).toBe(true);
    await expect(flying(root)).toBeNull();
    await expect(moves(root)).toHaveLength(0);
  },
};
