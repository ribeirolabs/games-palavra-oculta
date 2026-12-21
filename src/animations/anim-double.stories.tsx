import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import type { ActionInput } from "../engine/types";
import {
  act,
  atStart,
  clearlyThere,
  doubleLeaves,
  eventually,
  handCards,
  moves,
  near,
  offers,
  offersAtOnce,
  oldPile,
  playedCounts,
  pointBadges,
  pointsArrive,
  realHand,
  realPile,
  record,
  results,
  scoreSwells,
  settled,
  showsPoints,
  shown,
  stageScore,
  stageWord,
  stageWorth,
  tilePoints,
  undo,
  undoneCounts,
} from "../fixtures/anim-double";
import { DoubleGame } from "../fixtures/DoubleGame";
import { settles } from "../fixtures/idle";
import { t } from "../i18n";

// Developer text, not game text. "Host" plays the story's action, "Back" undoes it.

const playDouble: ActionInput = {
  type: "playCard",
  player: "nina",
  card: "double",
};
const right: ActionInput = { type: "judgeGuess", correct: true };
const wrong: ActionInput = { type: "judgeGuess", correct: false };
const guess = (word: string): ActionInput => ({
  type: "guessWord",
  guess: word,
});
const pass: ActionInput = { type: "passTurn" };

const meta = {
  title: "Animations/Double",
  component: DoubleGame,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DoubleGame>;

export default meta;
type Story = StoryObj<typeof meta>;

const single = (story: Story): Story => ({
  ...story,
  args: { ...story.args!, single: true } as Story["args"],
});

const badge = (root: HTMLElement) =>
  realPile(root)?.querySelector('[data-part="double-badge"]');

/** The card lifts, then "×2" pops. */
export const Played: Story = {
  args: {
    setup: { doubles: 0, hand: ["double", "x-ray"] },
    actions: [playDouble],
  },
  play: async ({ canvasElement }) => {
    const badges = record(() => shown(badge(canvasElement)));
    await act(canvasElement);
    await eventually(() => expect(shown(realPile(canvasElement))).toBe(true));
    await expect(shown(badge(canvasElement))).toBe(false);
    await eventually(() => expect(shown(badge(canvasElement))).toBe(true));
    await expect(badges.stop()).toEqual([false, true]);
  },
};
export const PlayedSingle = single(Played);

/** "+2" on the four closed tiles, one after the other, as the icon lands. */
export const PlayedPoints: Story = {
  args: Played.args!,
  play: pointsArrive("+2", 4),
};
export const PlayedPointsSingle = single(PlayedPoints);

/** The whole wave still takes 0.4 s, across both rows. */
export const PlayedLongPhrase: Story = {
  args: {
    setup: {
      doubles: 0,
      hand: ["double", "x-ray"],
      word: "quem não tem cão caça com gato",
      called: "m",
    },
    actions: [playDouble],
  },
  play: pointsArrive("+2", 21),
};

/** A cursed player's next letter earns nothing: the icon lands and no points come. */
export const PlayedCursed: Story = {
  args: {
    setup: { doubles: 0, hand: ["double", "x-ray"], cursed: true },
    actions: [playDouble],
  },
  play: showsPoints([""], playedCounts("waiting", 8, 16)),
};

/** A letter called mid-wave: its scene has them all at once, and none waits hidden after it. */
export const PlayedInterrupted: Story = {
  args: {
    ...Played.args!,
    actions: [playDouble, { type: "callLetter", letter: "P" }],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(tilePoints(root)).toBe("+2"));
    await act(root);
    await eventually(() => expect(shown(oldPile(root))).toBe(true));
    await expect(pointBadges(root)).toHaveLength(4);
    await eventually(() => expect(oldPile(root)).toBeNull());
    await settled(root);
    await expect(pointBadges(root)).toHaveLength(3);
  },
};

/** The icon lands beside the number, which counts up. */
export const PlayedCounts: Story = {
  args: Played.args!,
  play: playedCounts("waiting", 8, 16),
};
/** Beside a bet: its icon goes to the second place, and the line opens to the longer number. */
export const PlayedGainsDigit: Story = {
  args: {
    setup: { doubles: 0, betSlot: 1, called: "", hand: ["double"] },
    actions: [playDouble],
  },
  play: playedCounts("waiting", 54, 108),
};
export const PlayedGainsDigitSingle = single(PlayedGainsDigit);

/** Another slides in behind it, and the badge pops again as "×4". Its icon goes into the first one's, which reads "×2" until then. */
export const SecondPlayed: Story = {
  args: { setup: { hand: ["double", "x-ray"] }, actions: [playDouble] },
  play: async ({ canvasElement }) => {
    const labels = record(() =>
      [...canvasElement.querySelectorAll('[data-part="icon-waiting"]')]
        .filter(shown)
        .map((icon) => icon.getAttribute("aria-label"))
        .join(),
    );
    const values = record(() => stageWorth(canvasElement));
    const points = record(() => tilePoints(canvasElement));
    await act(canvasElement);
    await eventually(() =>
      expect(badge(canvasElement)).toHaveTextContent("×4"),
    );
    await expect(
      realPile(canvasElement)!.getAnimations({ subtree: true }),
    ).not.toHaveLength(0);
    await eventually(() => expect(stageWorth(canvasElement)).toBe("32"));
    await settled(canvasElement);
    await expect(labels.stop()).toEqual(
      [2, 4].map((times) => t("ui-value-icons.double", { times })),
    );
    await expect(points.stop()).toEqual(["+2", "+4"]);
    const seen = values.stop().map(Number);
    await expect(seen[0]).toBe(16);
    await expect(seen).toEqual([...seen].sort((a, b) => a - b));
  },
};
export const SecondPlayedSingle = single(SecondPlayed);

/** Played from a hand of four: the others close the gap and grow. */
export const SecondPlayedFromFour: Story = {
  args: {
    setup: { hand: ["double", "second-chance", "x-ray"] },
    actions: [playDouble],
  },
  play: async ({ canvasElement }) => {
    const card = () => handCards(canvasElement).get("Segunda chance")!;
    const old = card().getBoundingClientRect();
    await act(canvasElement);
    await eventually(() =>
      expect(realHand(canvasElement)!.children).toHaveLength(3),
    );
    await expect(near(atStart(card()), old)).toBe(true);
    await settled(canvasElement);
    await expect(card().getBoundingClientRect().width).toBeGreaterThan(
      old.width,
    );
  },
};
export const SecondPlayedFromFourSingle = single(SecondPlayedFromFour);

/** Behind the first one, from a hand of five: with the bet there, four stay. */
export const SecondPlayedFromFive: Story = {
  args: {
    setup: {
      called: "at",
      betSlot: 1,
      hand: ["double", "second-chance", "x-ray"],
    },
    actions: [playDouble],
  },
  play: async ({ canvasElement }) => {
    const names = ["Segunda chance", "Raio-X", "Tudo ou nada"];
    const cards = () =>
      names.map((name) => handCards(canvasElement).get(name)!);
    const old = cards().map((card) => card.getBoundingClientRect());
    await expect(realHand(canvasElement)!.children).toHaveLength(5);
    await act(canvasElement);
    await eventually(() =>
      expect(realHand(canvasElement)!.children).toHaveLength(4),
    );
    for (const [i, card] of cards().entries())
      await expect(near(atStart(card), old[i]!)).toBe(true);
    await settled(canvasElement);
  },
};

/** Undone: as the bet, and the line closes to the shorter number. */
export const UndoPlay: Story = {
  args: Played.args!,
  play: showsPoints(["", "+2", ""], undoneCounts("waiting", 16, 8)),
};
export const UndoPlaySingle = single(UndoPlay);

/** Before the icon lands: no tile ever shows points. */
export const UndoMidScene: Story = {
  args: Played.args!,
  play: showsPoints([""], async ({ canvasElement: root }) => {
    const flying = () => root.querySelector('[data-part="flying-icon"]');
    await act(root);
    await eventually(() => expect(flying()).not.toBeNull());
    await undo(root);
    await eventually(() => expect(flying()).toBeNull());
    await settled(root);
  }),
};

/** The undone card's scene settles the stage's idle motion, as every scene does, and it grows back after. */
export const UndoSettles: Story = {
  args: Played.args!,
  play: async ({ canvasElement: root }) => {
    const scene = () => root.querySelector('[data-part="undo-play"]');
    await act(root);
    await settled(root);
    await settles(1, 1, 1);
    await undo(root);
    await eventually(() => expect(scene()).not.toBeNull());
    await settles(0, 0, 0);
    await eventually(() => expect(scene()).toBeNull());
    await settles(1, 1, 1);
  },
};

/** One icon leaves, and the badge and the other icon read "×2" at once. The other cards make room. */
export const UndoSecond: Story = {
  args: SecondPlayedFromFour.args!,
  play: async (context) => {
    const { canvasElement } = context;
    await showsPoints(
      ["+2", "+4", "+2"],
      undoneCounts("waiting", 32, 16),
    )(context);
    await expect(badge(canvasElement)).toHaveTextContent("×2");
    await expect(
      shown(canvasElement.querySelector('[data-part="icon-waiting"]')),
    ).toBe(true);
    await expect(realHand(canvasElement)!.children).toHaveLength(4);
  },
};
export const UndoSecondSingle = single(UndoSecond);

/** After a bet in the third place, into the fourth: it lifts there, and nothing else moves. */
export const PlayedIntoFourthPlace: Story = {
  args: {
    setup: {
      doubles: 0,
      called: "at",
      betSlot: 2,
      hand: ["x-ray", "block", "double"],
    },
    actions: [playDouble],
  },
  play: async ({ canvasElement }) => {
    const others = () =>
      ["Raio-X", "Bloqueio", "Tudo ou nada"].map((name) =>
        JSON.stringify(
          handCards(canvasElement).get(name)!.getBoundingClientRect(),
        ),
      );
    const places = record(() => realHand(canvasElement)!.children.length);
    const boxes = record(() => others().join());
    await act(canvasElement);
    await eventually(() => expect(moves(canvasElement)).not.toHaveLength(0));
    const moving = moves(canvasElement).map(
      (move) =>
        (move.effect as KeyframeEffect).target as HTMLElement | undefined,
    );
    await expect(
      moving
        .filter((el) => realHand(canvasElement)!.contains(el!))
        .map((el) => el?.dataset.part)
        .sort(),
    ).toEqual(["double-badge", "waiting-double"]);
    await eventually(() => expect(shown(badge(canvasElement))).toBe(true));
    await settled(canvasElement);
    await expect(realPile(canvasElement)!.parentElement).toBe(
      realHand(canvasElement)!.children[3],
    );
    await expect(places.stop()).toEqual([4]);
    await expect(boxes.stop()).toHaveLength(1);
  },
};

/** Nina's pedestal in the round end's scene. */
const pedestal = (root: HTMLElement) => {
  const scene = root
    .querySelector('[aria-hidden="true"] h2')
    ?.closest('[aria-hidden="true"]');
  const name = [...(scene?.querySelectorAll("*") ?? [])].find(
    (el) => !el.children.length && el.textContent === "Nina",
  );
  return (
    name?.parentElement?.parentElement?.children[2]?.lastElementChild
      ?.textContent ?? ""
  );
};

const wordHit: Story["play"] = async ({ canvasElement }) => {
  const before = stageWord(canvasElement);
  // While the Double is on the stage
  const scores = record(() =>
    oldPile(canvasElement) ? stageScore(canvasElement) : "17",
  );
  const words = record(() =>
    oldPile(canvasElement) ? stageWord(canvasElement) : before,
  );
  const early = record(
    () => !!oldPile(canvasElement) && shown(results(canvasElement)),
  );
  const swells = record(
    () => clearlyThere(oldPile(canvasElement)) && scoreSwells(canvasElement),
  );
  const pedestals = record(() => pedestal(canvasElement));
  await act(canvasElement);
  await doubleLeaves(canvasElement);
  await eventually(() => expect(shown(results(canvasElement))).toBe(true));
  // The round end counts up from 17, which already has the letter points
  await eventually(() => expect(pedestals.seen.length).toBeGreaterThan(4));
  await expect(scores.stop()).toEqual(["17"]);
  await expect(words.stop()).toEqual([before]);
  await expect(early.stop()).toEqual([false]);
  // The score bumps only when the card lands
  await expect(swells.stop()).toEqual([false]);
  await eventually(() =>
    expect(canvasElement.querySelector('[aria-hidden="true"] h2')).toBeNull(),
  );
  const counted = pedestals.stop().filter(Boolean).map(parseFloat);
  await expect(counted[0]).toBe(17);
  await expect(counted).toEqual([...counted].sort((a, b) => a - b));
};

/** The icon goes to the score while the card drops. The score keeps its number: the round end counts it once. */
export const WordHit: Story = {
  args: { setup: { hand: ["x-ray", "shield"] }, actions: [right] },
  play: showsPoints(["+2", ""], wordHit, true),
};
export const WordHitSingle = single(WordHit);

/** Typed on the single screen, which had already hidden the points: its scene has none. */
export const WordHitTyped: Story = {
  args: { setup: {}, actions: [guess("aeroporto")], single: true },
  play: showsPoints(["+2", ""], wordHit, false),
};
/** The TV never hid them. */
export const WordHitTypedTv: Story = {
  args: { ...WordHitTyped.args!, single: false },
  play: showsPoints(["+2", ""], wordHit, true),
};

export const WordHitTwo: Story = {
  args: { setup: { doubles: 2 }, actions: [right] },
  play: wordHit,
};

/** The next hand, and Cut In's offer on the single screen, wait for the drop. */
const dropsFirst: Story["play"] = async ({ canvasElement }) => {
  const early = record(
    () =>
      shown(oldPile(canvasElement)) &&
      (shown(realHand(canvasElement)) || shown(offers(canvasElement))),
  );
  await act(canvasElement);
  await doubleLeaves(canvasElement);
  await eventually(() => expect(shown(realHand(canvasElement))).toBe(true));
  await expect(early.stop()).toEqual([false]);
  await expect(realPile(canvasElement)).toBeNull();
  await expect(realHand(canvasElement)!.textContent).toContain(
    t("i18n-cards.toll.name"),
  );
};

export const WordMiss: Story = {
  args: { actions: [wrong] },
  play: showsPoints(["+2", ""], dropsFirst, true),
};
export const WordMissSingle = single(WordMiss);
export const WordMissTyped: Story = {
  args: { actions: [guess("aeroportas")], single: true },
  play: showsPoints(["+2", ""], dropsFirst, false),
};
export const WordMissTypedTv: Story = {
  args: { ...WordMissTyped.args!, single: false },
  play: WordMiss.play!,
};

/** Nina was the last one in: the old word stays until the round end turns it over. */
export const WordMissEndsRound: Story = {
  args: { setup: { alone: true }, actions: [wrong] },
  play: async ({ canvasElement }) => {
    const before = stageWord(canvasElement);
    const words = record(() =>
      oldPile(canvasElement) ? stageWord(canvasElement) : before,
    );
    const early = record(
      () => !!oldPile(canvasElement) && shown(results(canvasElement)),
    );
    await act(canvasElement);
    await doubleLeaves(canvasElement);
    await eventually(() => expect(shown(results(canvasElement))).toBe(true));
    await expect(words.stop()).toEqual([before]);
    await expect(early.stop()).toEqual([false]);
  },
};
export const WordMissEndsRoundSingle = single(WordMissEndsRound);

/** Second Chance can still keep the turn, so nothing drops and "Nina errou" comes at once. */
export const WordMissWithOffer: Story = {
  args: { setup: { hand: ["second-chance"] }, actions: [wrong] },
  play: showsPoints(["+2"], async ({ canvasElement }) => {
    const drops = record(() => !!oldPile(canvasElement));
    await act(canvasElement);
    await eventually(() => expect(shown(offers(canvasElement))).toBe(true));
    await expect(shown(realPile(canvasElement))).toBe(true);
    await expect(drops.stop()).toEqual([false]);
  }),
};
/** And so does "Usar", in the host's line. */
export const WordMissWithOfferSingle: Story = {
  args: { ...WordMissWithOffer.args!, single: true },
  play: ({ canvasElement }) => offersAtOnce(canvasElement),
};

/** Second Chance is declined: the turn ends, and the card drops. */
export const OfferDeclined: Story = {
  args: {
    setup: { hand: ["second-chance"] },
    actions: [wrong, { type: "declineAfterMiss" }],
  },
  play: async (context) => {
    const { canvasElement } = context;
    await act(canvasElement);
    await eventually(() => expect(shown(offers(canvasElement))).toBe(true));
    await dropsFirst!(context);
  },
};
export const OfferDeclinedSingle = single(OfferDeclined);

/** The old hand keeps its four places until the card is gone. */
export const FourPlacesDrop: Story = {
  args: {
    setup: { timeUp: true, hand: ["x-ray", "second-chance", "block"] },
    actions: [pass],
  },
  play: async (context) => {
    const root = context.canvasElement;
    const places = record(
      () => oldPile(root)?.closest('[class*="flex"]')?.children.length ?? 4,
    );
    await dropsFirst!(context);
    await expect(places.stop()).toEqual([4]);
  },
};

/** Passed at zero, before any letter. */
export const UnusedTurnEnd: Story = {
  args: { setup: { timeUp: true }, actions: [pass] },
  play: showsPoints(["+2", ""], dropsFirst, true),
};
export const UnusedTurnEndSingle = single(UnusedTurnEnd);

export const UnusedTurnEndTwo: Story = {
  args: { setup: { timeUp: true, doubles: 2 }, actions: [pass] },
  play: dropsFirst,
};

/** After the drop, the lifted card comes back with no movement. */
export const Undo: Story = {
  args: { setup: { timeUp: true }, actions: [pass] },
  play: async ({ canvasElement }) => {
    await act(canvasElement);
    await doubleLeaves(canvasElement);
    await undo(canvasElement);
    await eventually(() => expect(shown(realPile(canvasElement))).toBe(true));
    await expect(oldPile(canvasElement)).toBeNull();
    await expect(
      realPile(canvasElement)!.getAnimations({ subtree: true }),
    ).toHaveLength(0);
  },
};

/** Davi reverses her Curse: the points go under the attack's scene, and an undo brings them back, both at once. */
export const CurseReversed: Story = {
  args: {
    setup: { hand: ["curse"], defense: "reverse" },
    actions: [
      { type: "playCard", player: "nina", card: "curse" },
      { type: "chooseTarget", target: "davi" },
      { type: "playDefense", card: "reverse" },
    ],
  },
  play: async (context) => {
    const { canvasElement: root } = context;
    for (let i = 0; i < 2; i++) {
      await act(root);
      await settled(root);
    }
    // The word is still under the attack's board.
    await showsPoints(["+2", "", "+2"], async () => {
      await act(root);
      await settled(root);
      await expect(tilePoints(root)).toBe("");
      await undo(root);
      await eventually(() => expect(pointBadges(root)).toHaveLength(4));
    })(context);
  },
};

/** Nina leaves the game: her points go at once, and the next player has none. */
export const LeavesOnTurn: Story = {
  args: { actions: [{ type: "playerLeaves", player: "nina" }] },
  play: showsPoints(
    ["+2", ""],
    async ({ canvasElement: root }) => {
      await act(root);
      await settled(root);
    },
    false,
  ),
};

/** The next hand is there at once. Only this query is faked, and only while the story runs. */
export const ReducedMotion: Story = {
  args: { setup: { timeUp: true }, actions: [pass] },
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
  play: showsPoints(
    ["+2", ""],
    async ({ canvasElement }) => {
      const piles = record(() => !!oldPile(canvasElement));
      await act(canvasElement);
      await eventually(() =>
        expect(realHand(canvasElement)!.textContent).toContain(
          t("i18n-cards.toll.name"),
        ),
      );
      await expect(shown(realHand(canvasElement))).toBe(true);
      await expect(piles.stop()).toEqual([false]);
    },
    false,
  ),
};

/** All at once with the card. */
export const PlayedReducedMotion: Story = {
  args: Played.args!,
  beforeEach: ReducedMotion.beforeEach!,
  play: async ({ canvasElement: root }) => {
    const counts = record(() => pointBadges(root).length);
    await act(root);
    await eventually(() => expect(counts.seen.at(-1)).toBe(4));
    await expect(counts.stop()).toEqual([0, 4]);
  },
};
