import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode } from "react";
import { expect } from "storybook/test";

import type { ActionInput, CardId } from "../engine/types";
import {
  aim,
  cardsShown,
  centre,
  fakeReducedMotion,
  heldCard,
  near,
  pause,
  playCard,
  seek,
  wordsShown,
} from "../fixtures/anim-attack-open";
import {
  act,
  eventually,
  handCards,
  moves,
  part,
  realPile,
  record,
  settled,
  shown,
  undo,
} from "../fixtures/anim-double";
import { UndoGame } from "../fixtures/UndoGame";
import { down, up } from "../fixtures/wire-reaction";
import { t } from "../i18n";
import {
  CARD_AT,
  CLOSED_AT,
  openingSeconds,
  ROW_STEP,
  ROWS_AT,
  SHAKE_AT,
  WORD_AT,
} from "./anim-attack-open.timing";
import { FLY_UP } from "./anim-card-play.timing";
import { boardParts, wordIn } from "./attack-board";
import { SHAKE } from "./motion";

// Developer text, not game text. "Host" plays the story's next action, "Back"
// is the real undo.

const meta = {
  title: "Animations/AttackOpen",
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
const at = (size: string, story: Story): Story => ({
  ...story,
  globals: { viewport: { value: size, isRotated: false } },
});

const picker = (root: HTMLElement) => part(root, "picker-card");
const partsOf = (root: HTMLElement) => boardParts(picker(root)!);
/** The opening moves the pick's own card. */
const opening = (root: HTMLElement) =>
  (picker(root)?.getAnimations().length ?? 0) > 0;
const wait = (seconds: number) =>
  new Promise((resolve) => setTimeout(resolve, seconds * 1000));
/** How far the opening is, in seconds; -1 with none. A finished move's time stops. */
const clock = (root: HTMLElement) =>
  Math.max(
    -1,
    ...(picker(root)?.getAnimations() ?? []).map(
      (move) => Number(move.currentTime) / 1000,
    ),
  );
const opened = (root: HTMLElement, seconds = 0) =>
  eventually(() => expect(clock(root)).toBeGreaterThanOrEqual(seconds));
/** What `read` finds with the opening at `seconds`, which then goes on. */
const frameAt = <T,>(root: HTMLElement, seconds: number, read: () => T): T => {
  const now = clock(root);
  seek(root, seconds);
  const value = read();
  seek(root, now);
  return value;
};

/** Nothing moves, and nothing the opening wrote is left. */
const complete = async (root: HTMLElement) => {
  await settled(root);
  const { board, card, ...parts } = partsOf(root);
  for (const el of [board, board.parentElement!, card])
    await expect(el.getAttribute("style") ?? "").toBe("");
  for (const el of [
    card,
    parts.headline,
    parts.who,
    parts.caption,
    parts.band,
    parts.bandWord,
    ...parts.rows,
    ...parts.extras,
  ])
    await expect(shown(el)).toBe(true);
};

/**
 * One card and one word in every frame: the card from its well and the word
 * from the stage's, to the picker's own places. The rest of the hand closes
 * the gap.
 */
const opens =
  (card: CardId): Story["play"] =>
  async ({ canvasElement: root }) => {
    const name = t(`i18n-cards.${card}.name`);
    const before = new Map(
      [...handCards(root)].map(([n, el]) => [n, centre(el)]),
    );
    const stage = centre(wordIn(root)!);
    const tiles = wordIn(root)!.textContent;
    const cards = record(() => cardsShown(root, card));
    const words = record(() => (opening(root) ? wordsShown(root) : 1));
    const stone = record(
      () =>
        !opening(root) ||
        getComputedStyle(partsOf(root).board).backgroundImage !== "none",
    );

    await act(root);
    await opened(root);
    const { board, bandWord, attackHalf, playersHalf, band } = partsOf(root);
    const word = wordIn(bandWord)!;
    const start = frameAt(root, 0, () => ({
      card: centre(picker(root)!),
      word: centre(word),
      hand: [...handCards(root)].map(([n, el]) => [n, centre(el)] as const),
      cut:
        picker(root)!.getBoundingClientRect().bottom -
        board.getBoundingClientRect().bottom,
      band: shown(band),
      halves: [attackHalf, playersHalf].map(
        (el) => getComputedStyle(el!).clipPath,
      ),
    }));
    const top = frameAt(root, FLY_UP, () => centre(picker(root)!));
    const held = frameAt(root, WORD_AT, () => centre(word));
    // Both have arrived, and the shake is over
    const end = frameAt(root, SHAKE_AT + SHAKE, () => ({
      card: centre(picker(root)!),
      word: centre(word),
    }));

    await expect(near(start.card, before.get(name)!)).toBe(true);
    await expect(start.cut).toBeLessThan(1);
    await expect(near(start.word, stage)).toBe(true);
    await expect(near(held, stage)).toBe(true);
    await expect(word.textContent).toBe(tiles);
    await expect(start.band).toBe(false);
    await expect(start.halves[0]).toContain("-260px 0px");
    await expect(start.halves[1]).toContain("2180px 0px");
    await expect(start.hand.length).toBe(before.size - 1);
    for (const [n, box] of start.hand)
      await expect(near(box, before.get(n)!)).toBe(true);
    // In the middle, and larger than it ends
    const middle = centre(board);
    await expect(Math.abs(top.x - middle.x)).toBeLessThan(middle.width * 0.01);
    await expect(top.width).toBeGreaterThan(end.card.width);

    // The rows come one by one from the right, all the same way and distance,
    // the dimmed and the shrunk ones too.
    const rows = partsOf(root).rows as HTMLElement[];
    const lefts = () => rows.map((el) => el.getBoundingClientRect().x);
    const apart = frameAt(root, ROWS_AT, lefts);
    const coming = frameAt(root, ROWS_AT + ROW_STEP * 1.5, () =>
      rows.map((el) => Number(getComputedStyle(el).opacity)),
    );
    const last = openingSeconds(rows.length) - 0.001;
    const there = frameAt(root, last, lefts);
    const k = middle.width / 1920;
    apart.forEach((x, i) =>
      expect(Math.abs(x - there[i]! - 160 * k)).toBeLessThan(1),
    );
    await expect(coming.map((o) => o > 0)).toEqual(rows.map((_, i) => i < 2));

    await complete(root);
    await expect(near(centre(picker(root)!), end.card)).toBe(true);
    await expect(near(centre(word), end.word)).toBe(true);
    await expect(cards.stop()).toEqual([1]);
    await expect(words.stop()).toEqual([1]);
    await expect(stone.stop()).toEqual([true, false, true]);
  };

// ---------- Each card

/** The first of three: the two to its right close the gap. */
export const Block: Story = {
  args: {
    setup: { hand: ["block", "x-ray", "toll"] },
    opened: [],
    then: [playCard("block")],
  },
  play: opens("block"),
};
/** With its number chips, turn time and Cancelar. */
export const BlockSingle = single(Block);

export const CardSteal: Story = {
  args: {
    setup: { hand: ["x-ray", "card-steal"] },
    opened: [],
    then: [playCard("card-steal")],
  },
  play: opens("card-steal"),
};
export const CardStealSingle = single(CardSteal);

/** Rui is out: his row is dimmed. His Shield stays face down. */
export const Toll: Story = {
  args: {
    setup: { hand: ["x-ray", "toll", "block"] },
    out: ["rui"],
    opened: [],
    then: [playCard("toll")],
  },
  play: async (context) => {
    const root = context.canvasElement;
    const named = record(
      () =>
        !!root.querySelector(`[aria-label="${t("i18n-cards.shield.name")}"]`),
    );
    await opens("toll")!(context);
    await expect(named.stop()).toEqual([false]);
  },
};
export const TollSingle = single(Toll);

// ---------- The hand

export const LastCard: Story = {
  args: { ...Block.args!, setup: { hand: ["x-ray", "toll", "block"] } },
  play: opens("block"),
};
/** Double waits in the middle well, and X-Ray passes behind it. */
export const PassesDouble: Story = {
  args: {
    setup: { hand: ["block", "double", "x-ray"] },
    opened: [playCard("double")],
    then: [playCard("block")],
  },
  play: async (context) => {
    const root = context.canvasElement;
    const pile = centre(realPile(root)!);
    const still = record(() => near(centre(realPile(root)!), pile));
    await opens("block")!(context);
    await expect(still.stop()).toEqual([true]);
  },
};
export const PassesDoubleSingle = single(PassesDouble);

// ---------- After a letter

const letter: ActionInput = { type: "callLetter", letter: "E" };

export const AfterALetter: Story = {
  args: { ...Block.args!, opened: [letter] },
  play: opens("block"),
};
export const AfterALetterSingle = single(AfterALetter);

/** Its scene ends at once, and the opening starts from its result. */
export const DuringALetter: Story = {
  args: { ...Block.args!, then: [letter, playCard("block")] },
  play: async (context) => {
    const root = context.canvasElement;
    await act(root);
    await eventually(() => expect(part(root, "before")).not.toBeNull());
    await wait(0.3);
    await act(root);
    await eventually(() => expect(opening(root)).toBe(true));
    await expect(part(root, "before")).toBeNull();
    const cards = record(() => cardsShown(root, "block"));
    const words = record(() => (opening(root) ? wordsShown(root) : 1));
    await expect(wordIn(partsOf(root).bandWord)!.textContent).toContain("E");
    await complete(root);
    await expect(cards.stop()).toEqual([1]);
    await expect(words.stop()).toEqual([1]);
  },
};
export const DuringALetterSingle = single(DuringALetter);

// ---------- Shapes

export const TallStage = at("1440x1080", Block);
export const TallStageSingle = at("1280x1024", BlockSingle);
export const WideStage = at("2560x1080", Block);
export const WideStageSingle = at("2560x1080", BlockSingle);
export const LongPhrase: Story = {
  args: {
    ...Block.args!,
    setup: {
      hand: ["block", "x-ray"],
      word: "água mole em pedra dura",
      called: "as",
    },
  },
  play: opens("block"),
};
export const LongPhraseSingle = single(LongPhrase);
/** Eight players, and Nina with a long name. */
export const Crowd: Story = {
  args: { ...Block.args!, setup: { hand: ["block"], crowd: true } },
  play: opens("block"),
};
export const CrowdSingle = single(Crowd);
export const TwoPlayers: Story = {
  args: { ...Block.args!, only: ["nina", "davi"] },
  play: opens("block"),
};

// ---------- The host acts mid-scene

/** The scene ends at once, with the list complete under what opened. */
const interrupted =
  (seconds: number): Story["play"] =>
  async ({ canvasElement: root }) => {
    await act(root);
    await opened(root, seconds);
    await act(root);
    await eventually(() => expect(opening(root)).toBe(false));
    await complete(root);
    await expect(cardsShown(root, "block")).toBe(1);
  };
const then = (action: ActionInput): Story => ({
  args: {
    ...Block.args!,
    then: [playCard("block"), action],
    single: true,
  },
});
export const MenuMidScene: Story = {
  ...then(pause("menu")),
  play: interrupted(0.2),
};
export const CardDetailsMidScene: Story = {
  ...then({ type: "openCardDetails", details: { kind: "attack" } }),
  play: interrupted(0.9),
};
export const PeekMidScene: Story = {
  ...then({ type: "setPause", reason: "peek", paused: true }),
  play: interrupted(0.9),
};
export const PauseMidScene: Story = {
  ...then(pause("manual")),
  play: interrupted(1.1),
};

/** The clock runs under the scene, which doesn't hold it. */
export const TurnTime: Story = {
  ...BlockSingle,
  play: async ({ canvasElement: root }) => {
    await act(root);
    await opened(root);
    const seconds = () => parseInt(partsOf(root).extras[0]!.textContent);
    const first = seconds();
    await expect(first).toBeGreaterThan(38);
    await opened(root, CLOSED_AT);
    await expect(first - seconds()).toBeGreaterThanOrEqual(1);
    await complete(root);
  },
};

// ---------- Nothing opens

/** A picker, if any, that never moves. */
const snaps =
  (
    done: (root: HTMLElement) => boolean,
    change: (root: HTMLElement) => Promise<unknown> = act,
  ): Story["play"] =>
  async ({ canvasElement: root }) => {
    const opens = record(() => opening(root));
    await change(root);
    await eventually(() => expect(done(root)).toBe(true));
    await wait(0.1);
    await expect(opens.stop()).toEqual([false]);
  };
const listed = (root: HTMLElement) => !!picker(root);

export const ReducedMotion: Story = {
  ...Block,
  beforeEach: fakeReducedMotion,
  play: async (context) => {
    await snaps(listed)!(context);
    await expect(moves(context.canvasElement)).toHaveLength(0);
  },
};
/** Sent back to Nina, with no pick. */
export const Reverse: Story = {
  args: {
    ...Block.args!,
    hands: { davi: [down("reverse")] },
    opened: [playCard("block"), aim("davi")],
    then: [{ type: "playDefense", card: "reverse" }],
  },
  play: snaps((root) => moves(root).length > 0),
};
export const DeflectPick: Story = {
  args: {
    ...Block.args!,
    hands: { davi: [down("deflect")] },
    opened: [playCard("block"), aim("davi")],
    then: [{ type: "playDefense", card: "deflect" }],
  },
  play: snaps(listed),
};
/** Card Steal's second pick, once its attack got through. */
export const StealChoice: Story = {
  args: {
    ...CardSteal.args!,
    hands: { davi: [up("toll"), down("shield")] },
    opened: [playCard("card-steal"), aim("davi")],
    then: [{ type: "letAttackThrough" }],
  },
  play: snaps(listed),
};
/** Rui leaves during the pick, and Desfazer brings the list back. */
export const ListReopened: Story = {
  args: {
    ...Block.args!,
    opened: [playCard("block")],
    then: [{ type: "playerLeaves", player: "rui" }],
  },
  play: snaps(
    (root) => partsOf(root).rows.length === 4,
    async (root) => {
      await act(root);
      await eventually(() => expect(partsOf(root).rows.length).toBe(3));
      await undo(root);
    },
  ),
};

/** Undone and played again while the card flies home: it leaves its well again. */
export const ReplayedMidScene: Story = {
  args: {
    ...Block.args!,
    opened: [playCard("block")],
    then: [playCard("block")],
  },
  play: async ({ canvasElement: root }) => {
    await undo(root);
    await eventually(() => expect(part(root, "cancel-play")).not.toBeNull());
    const well = centre(heldCard(root, "block")!);
    await act(root);
    await opened(root);
    await expect(part(root, "cancel-play")).toBeNull();
    await expect(
      near(
        frameAt(root, 0, () => centre(picker(root)!)),
        well,
      ),
    ).toBe(true);
    await expect(frameAt(root, CARD_AT, () => cardsShown(root, "block"))).toBe(
      1,
    );
    await complete(root);
  },
};
