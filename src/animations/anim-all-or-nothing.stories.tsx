import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import type { ActionInput } from "../engine/types";
import {
  act,
  eventually,
  handCards,
  moves,
  offers,
  part,
  playedCounts,
  realBet,
  realHand,
  realPile,
  record,
  results,
  scoreSwells,
  settled,
  shown,
  showsPoints,
  stageScore,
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
  play: showsPoints(["+2"], counts(28, 84)),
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
  play: showsPoints(["+2"], async (context) => {
    const { canvasElement: root } = context;
    const double = record(
      () =>
        shown(part(root, "icon-waiting")) &&
        realPile(root)!.getBoundingClientRect().top,
    );
    await undoneCounts("bet", 84, 28)(context);
    await expect(double.stop()).toHaveLength(1);
  }),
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

const right: ActionInput = { type: "judgeGuess", correct: true };
const wrong: ActionInput = { type: "judgeGuess", correct: false };
const pass: ActionInput = { type: "passTurn" };

/** The old screen's copies, until the scene ends. */
const old = (root: HTMLElement) => part(root, "before");
const oldBet = (root: HTMLElement) =>
  root.querySelector('[data-part="before"] [data-part="waiting-bet"]');

/**
 * The bet ends: its card leaves the old hand, and nothing new shows until the
 * scene is over. "Palavra vale" goes to `worth`, or stays when the round ends.
 */
const ends =
  (from: number, worth: number | null): NonNullable<Story["play"]> =>
  async ({ canvasElement: root }) => {
    const before = stageWord(root);
    const during = <T,>(read: () => T) =>
      record(() => (old(root) ? read() : null));
    const words = during(() => stageWord(root));
    const early = during(
      () =>
        shown(realHand(root)) || shown(results(root)) || shown(offers(root)),
    );
    const values = during(() => stageWorth(root));
    await act(root);
    await eventually(() => expect(shown(oldBet(root))).toBe(true));
    await eventually(() => expect(shown(oldBet(root))).toBe(false));
    await eventually(() => expect(old(root)).toBeNull());
    await expect(new Set(words.stop())).toEqual(new Set([null, before]));
    await expect(early.stop()).not.toContain(true);
    const seen = values.stop().filter((value) => value !== null);
    await expect(seen[0]).toBe(String(from));
    if (worth === null) {
      await expect(new Set(seen)).toEqual(new Set([String(from)]));
      await eventually(() => expect(shown(results(root))).toBe(true));
    } else await eventually(() => expect(stageWorth(root)).toBe(String(worth)));
  };

/** The icons go to the score, which bumps `bumps` times and keeps its number: the round end counts it. */
const pays =
  (from: number, bumps: number): NonNullable<Story["play"]> =>
  async (context) => {
    const { canvasElement: root } = context;
    const swells = record(() => !!old(root) && scoreSwells(root));
    const scores = record(() => (old(root) ? stageScore(root) : "17"));
    await ends(from, null)(context);
    await expect(scores.stop()).toEqual(["17"]);
    await expect(swells.stop().filter(Boolean)).toHaveLength(bumps);
  };

/** The chip goes to the score, and the card drops. */
export const Paid: Story = {
  args: {
    setup: { doubles: 0, betSlot: 0, called: "at" },
    actions: [right],
  },
  play: pays(42, 1),
};
export const PaidSingle = single(Paid);

/** The bet pays first, then the Double. */
export const PaidBesideDouble: Story = {
  args: { setup: { betSlot: 1, called: "at" }, actions: [right] },
  play: showsPoints(["+2", ""], pays(84, 2), true),
};
export const PaidBesideDoubleSingle = single(PaidBesideDouble);

export const PaidBesideTwoDoubles: Story = {
  args: { setup: { doubles: 2, betSlot: 1, called: "at" }, actions: [right] },
  play: showsPoints(["+4", ""], pays(168, 2), true),
};
export const PaidBesideTwoDoublesSingle = single(PaidBesideTwoDoubles);

/** The guess completes a streak, and the hand is full: the choice waits for both icons. */
export const PaidFullHandChoice: Story = {
  args: {
    setup: {
      betSlot: 1,
      called: "at",
      hand: ["x-ray", "shield", "block"],
      streak: 2,
    },
    actions: [right],
  },
  play: async ({ canvasElement: root }) => {
    const choice = () => root.textContent!.includes("Qual carta sai?");
    const early = record(() => !!old(root) && choice());
    await act(root);
    await eventually(() => expect(shown(oldBet(root))).toBe(true));
    await eventually(() => expect(choice()).toBe(true));
    await expect(early.stop()).toEqual([false]);
  },
};

/** Half of the word is open: the grey icon drops with its card. */
export const RightClosed: Story = {
  args: { setup: { doubles: 0, betSlot: 0 }, actions: [right] },
  play: pays(8, 0),
};
export const RightClosedSingle = single(RightClosed);

/** The Double beside it still pays. */
export const RightClosedBesideDouble: Story = {
  args: { setup: { betSlot: 1 }, actions: [right] },
  play: showsPoints(["+2", ""], pays(16, 1), true),
};
export const RightClosedBesideDoubleSingle = single(RightClosedBesideDouble);

export const MissClosed: Story = {
  args: { setup: { doubles: 0, betSlot: 0 }, actions: [wrong] },
  play: ends(8, 8),
};
export const MissClosedSingle = single(MissClosed);

/** The Double stays for Segunda chance, and its icon takes the bet's place. */
export const MissClosedWithOffer: Story = {
  args: {
    setup: { betSlot: 1, hand: ["second-chance"] },
    actions: [wrong],
  },
  play: showsPoints(["+2"], async (context) => {
    await ends(16, 16)(context);
    await expect(shown(realPile(context.canvasElement))).toBe(true);
    await expect(shown(offers(context.canvasElement))).toBe(true);
  }),
};
export const MissClosedWithOfferSingle = single(MissClosedWithOffer);

/** The chip knocks Nina's 4 points of the round off, and only then does the score fall, from 17. */
const wipes =
  (
    from: number,
    worth: number | null,
    { held, score = 13 }: { held?: number; score?: number } = {},
  ): NonNullable<Story["play"]> =>
  async (context) => {
    const { canvasElement: root } = context;
    const start = performance.now();
    const scores = record(() => (old(root) ? stageScore(root) : null));
    const fell = record(() => {
      const score = old(root) && stageScore(root);
      return !!score && score !== "17" ? performance.now() - start : 0;
    });
    const values = record(() => (old(root) ? stageWorth(root) : null));
    await ends(from, worth)(context);
    const seen = scores.stop().filter((score) => score !== null);
    await expect(seen).toEqual(
      Array.from({ length: 18 - score }, (_, i) => String(17 - i)),
    );
    await expect(fell.stop()[1]).toBeGreaterThan(900);
    if (held !== undefined) await expect(values.stop()).toContain(String(held));
  };

/** The word says no, and the bet takes the round's points. */
export const Wiped: Story = {
  args: { ...Paid.args!, actions: [wrong] },
  play: wipes(42, 14),
};
export const WipedSingle = single(Wiped);

/** The points of doubled letters go too: 8 of her 17. */
export const WipedDoubledLetters: Story = {
  args: {
    setup: { doubles: 0, betSlot: 0, called: "at", roundPoints: 8 },
    actions: [wrong],
  },
  play: wipes(42, 14, { score: 9 }),
};

/** Her last wrong guess: she shows as out only after the wipe. */
export const WipedOut: Story = {
  args: {
    setup: { doubles: 0, betSlot: 0, called: "at", lastGuess: true },
    actions: [wrong],
  },
  play: wipes(42, 14),
};

/** Segunda chance is offered after the wipe. */
export const WipedWithOffer: Story = {
  args: {
    setup: {
      doubles: 0,
      betSlot: 0,
      called: "at",
      hand: ["second-chance"],
    },
    actions: [wrong],
  },
  play: async (context) => {
    await wipes(42, 14)(context);
    await expect(shown(offers(context.canvasElement))).toBe(true);
  },
};

/** The next hand and Rui's Cut In wait for the wipe and then the Double's drop. */
export const WipedBesideDouble: Story = {
  args: { ...PaidBesideDouble.args!, actions: [wrong] },
  play: showsPoints(["+2", ""], wipes(84, 14, { held: 28 }), true),
};
export const WipedBesideDoubleSingle = single(WipedBesideDouble);

export const WipedBesideTwoDoubles: Story = {
  args: { ...PaidBesideTwoDoubles.args!, actions: [wrong] },
  play: showsPoints(["+4", ""], wipes(168, 14, { held: 56 }), true),
};

/** The Double stays, and Segunda chance is offered after the wipe. */
export const WipedBesideDoubleWithOffer: Story = {
  args: {
    setup: { betSlot: 1, called: "at", hand: ["second-chance"] },
    actions: [wrong],
  },
  play: showsPoints(["+2"], async (context) => {
    await wipes(84, 28)(context);
    await expect(shown(realPile(context.canvasElement))).toBe(true);
    await expect(shown(offers(context.canvasElement))).toBe(true);
  }),
};
export const WipedBesideDoubleWithOfferSingle = single(
  WipedBesideDoubleWithOffer,
);

/** Nina was the last one in: the word never shows early, and the number doesn't count. */
export const WipedEndsRound: Story = {
  args: {
    setup: { doubles: 0, betSlot: 0, called: "at", alone: true },
    actions: [wrong],
  },
  play: wipes(42, null),
};
export const WipedEndsRoundSingle = single(WipedEndsRound);

/** Eight players and a long name: the row is zoomed. */
export const WipedCrowd: Story = {
  args: {
    setup: { doubles: 0, betSlot: 0, called: "at", crowd: true },
    actions: [wrong],
  },
  play: wipes(42, 14),
};
export const WipedCrowdSingle = single(WipedCrowd);

/** The turn ends without a guess: card and icon drop, and the number counts down. */
export const UnusedOpen: Story = {
  args: {
    setup: { doubles: 0, betSlot: 0, called: "at", timeUp: true },
    actions: [pass],
  },
  play: ends(42, 14),
};
export const UnusedOpenSingle = single(UnusedOpen);

export const UnusedClosed: Story = {
  args: {
    setup: { doubles: 0, betSlot: 0, timeUp: true },
    actions: [pass],
  },
  play: ends(8, 8),
};
export const UnusedClosedSingle = single(UnusedClosed);

export const UnusedBesideDouble: Story = {
  args: {
    setup: { betSlot: 1, called: "at", timeUp: true },
    actions: [pass],
  },
  play: showsPoints(["+2", ""], ends(84, 14), true),
};
export const UnusedBesideDoubleSingle = single(UnusedBesideDouble);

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

/** A paid bet goes straight to the round end. */
export const PaidReducedMotion: Story = {
  args: Paid.args!,
  beforeEach: ReducedMotion.beforeEach!,
  play: async ({ canvasElement: root }) => {
    const copies = record(() => !!old(root));
    await act(root);
    await eventually(() => expect(shown(results(root))).toBe(true));
    await expect(copies.stop()).toEqual([false]);
  },
};

/** A wipe shows its result at once. */
export const WipedReducedMotion: Story = {
  args: Wiped.args!,
  beforeEach: ReducedMotion.beforeEach!,
  play: async ({ canvasElement: root }) => {
    const copies = record(() => !!old(root));
    await act(root);
    await eventually(() => expect(stageWorth(root)).toBe("14"));
    await expect(stageScore(root)).toBe("13");
    await expect(copies.stop()).toEqual([false]);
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
