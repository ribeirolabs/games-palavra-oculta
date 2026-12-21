import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode } from "react";
import { expect, userEvent, within } from "storybook/test";

import type { ActionInput, CardId } from "../engine/types";
import {
  aim,
  boardNow,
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
  wordText,
} from "../fixtures/anim-double";
import { UndoGame } from "../fixtures/UndoGame";
import { down, up } from "../fixtures/wire-reaction";
import { t } from "../i18n";
import {
  CARD_AT,
  CLOSED_AT,
  FINISH,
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
/** How far the opening is, in seconds; -1 with none. A finished move's time stops, so the last one tells. */
const clock = (root: HTMLElement) =>
  Math.max(
    -1,
    ...(picker(root)?.parentElement?.getAnimations({ subtree: true }) ?? [])
      .filter(
        (move) =>
          !(move instanceof CSSTransition || move instanceof CSSAnimation),
      )
      .map((move) => Number(move.currentTime) / 1000),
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
    const tiles = wordText(wordIn(root)!);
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
/** Played from four places beside an active Double: the others close the gap and grow. */
export const BlockFromFour: Story = {
  args: {
    setup: { doubles: 1, hand: ["x-ray", "block", "second-chance"] },
    opened: [],
    then: [playCard("block")],
  },
  play: opens("block"),
};
export const BlockFromFourSingle = single(BlockFromFour);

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

/** On your own turn, as Block. */
export const Pressure: Story = {
  args: {
    setup: { hand: ["pressure", "x-ray"] },
    opened: [],
    then: [playCard("pressure"), aim("davi")],
  },
  play: opens("pressure"),
};
export const PressureSingle = single(Pressure);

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
/** The card is in its details, so its place is empty until they close. */
export const CardDetailsMidScene: Story = {
  args: {
    ...Block.args!,
    then: [
      playCard("block"),
      { type: "openCardDetails", details: { kind: "attack" } },
      { type: "closeCardDetails" },
    ],
    single: true,
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await opened(root, 0.9);
    await act(root);
    await eventually(() => expect(opening(root)).toBe(false));
    await expect(shown(picker(root))).toBe(false);
    await settled(root);
    await act(root);
    await complete(root);
    await expect(cardsShown(root, "block")).toBe(1);
  },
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

// ---------- The target picked while the board still closes

/** The scene of what comes next: the hit, or the defense countdown. */
const nextScene = (root: HTMLElement) =>
  !!root.querySelector('[role="timer"]') || !picker(root);
const button = (root: HTMLElement, name: string | RegExp) =>
  within(root).getByRole("button", { name });
const host = (root: HTMLElement) => button(root, "Host").click();
/** The marks and cards in the stage's panels: the next view already has the target's new mark. */
const marks = (root: HTMLElement) =>
  part(root, "players")!.querySelectorAll('[role="img"], [role="group"]')
    .length;

/**
 * Picked `seconds` into the opening: every part goes on from where it is to its
 * own place, with no text or row that wasn't in yet, and only then does the next
 * scene show.
 */
const finishes =
  (
    seconds: number,
    pick: (root: HTMLElement) => unknown = host,
    after: (root: HTMLElement, picked: number) => Promise<unknown> = settled,
  ): Story["play"] =>
  async ({ canvasElement: root, args }) => {
    const [played] = args.then!;
    const id = (played as { card: CardId }).card;
    await act(root);
    await opened(root, seconds);
    const card = picker(root)!;
    const rowsIn = partsOf(root).rows.map((el) =>
      Number(getComputedStyle(el).opacity),
    );
    const before = marks(root);
    const drawn = record(() =>
      picker(root) === card
        ? [
            cardsShown(root, id),
            wordsShown(root),
            marks(root) - before,
            !!root.querySelector('[role="timer"]'),
          ].join()
        : "next",
    );
    const last = { ...boardNow(root), card: centre(card) };
    const picked = performance.now();
    const pickedAt = Date.now();
    await pick(root);
    // The finish is the only thing that moves the card for this long
    await eventually(() =>
      expect(
        Math.max(
          ...card
            .getAnimations()
            .map((move) => Number(move.effect!.getTiming().duration)),
        ),
      ).toBe(FINISH * 1000),
    );
    await expect(nextScene(root)).toBe(false);
    const start = frameAt(root, 0, () => ({
      ...boardNow(root),
      card: centre(card),
    }));
    const end = frameAt(root, FINISH - 0.0001, () => ({
      ...boardNow(root),
      card: centre(card),
      rows: partsOf(root).rows.map((el) =>
        Number(getComputedStyle(el).opacity),
      ),
    }));
    const rowsThen = frameAt(root, 0, () =>
      partsOf(root).rows.map((el) => Number(getComputedStyle(el).opacity)),
    );

    await eventually(() => expect(picker(root)).not.toBe(card));
    const held = performance.now() - picked;
    await expect(held).toBeGreaterThan(FINISH * 1000 - 20);
    await after(root, pickedAt);

    // Only a frame or two on from where the pick found them
    for (const key of Object.keys(last) as (keyof typeof last)[]) {
      if (key === "card") continue;
      await expect([key, Math.abs(start[key] - last[key]) < 0.25]).toEqual([
        key,
        true,
      ]);
    }
    const width = root.getBoundingClientRect().width;
    await expect(
      Math.hypot(start.card.x - last.card.x, start.card.y - last.card.y),
    ).toBeLessThan(width * 0.08);
    // All in their places
    await expect(end.attack).toBeCloseTo(1040 / 1920, 2);
    await expect(end.players).toBeCloseTo(1040 / 1920, 2);
    await expect(end.band).toBeCloseTo(1, 2);
    await expect(
      [end.headline, end.who, end.caption].every((o) => o < 0.01),
    ).toBe(true);
    await expect(end.rows.every((o) => o < 0.01)).toBe(true);
    // One that wasn't in never shows
    rowsIn.forEach((o, i) => {
      if (o === 0 && i > rowsIn.filter((r) => r > 0).length)
        expect(rowsThen[i]).toBe(0);
    });
    await eventually(() => expect(drawn.seen.at(-1)).toBe("next"));
    await expect(drawn.stop()).toEqual(["1,1,0,false", "next"]);
  };

/** Davi has no defense. */
const hit: Story = {
  args: { ...Block.args!, then: [playCard("block"), aim("davi")] },
};
const marked = async (root: HTMLElement) => {
  await settled(root);
  await expect(wordsShown(root)).toBe(1);
  await expect(
    part(root, "players")!.querySelector(
      `[role="img"][aria-label="${t("i18n-cards.block.name")}"]`,
    ),
  ).not.toBeNull();
};
export const EarlyHit: Story = { ...hit, play: finishes(0.9, host, marked) };
export const EarlyHitTall = at("1440x1080", EarlyHit);
/** While the card still rises. */
export const FirstMomentHit: Story = {
  ...hit,
  play: finishes(0.1, host, marked),
};
/** "Nina ataca" and the first row are coming in, in the middle of the shake. */
export const RowsHit: Story = { ...hit, play: finishes(1.22, host, marked) };
export const EarlyHitClick: Story = {
  ...single(hit),
  play: finishes(0.9, (root) => button(root, "Atacar Davi").click(), marked),
};
export const EarlyHitKey: Story = {
  ...single(hit),
  play: finishes(0.9, () => userEvent.keyboard("3"), marked),
};

/** Davi holds a Shield. The ring appears after the finish, on the engine's time. */
const defended: Story = {
  args: { ...hit.args!, hands: { davi: [down("shield"), up("toll")] } },
};
const onTime = async (root: HTMLElement, pickedAt: number) => {
  const ring = root.querySelector('[role="timer"]')!;
  await expect(ring).not.toBeNull();
  const arc = ring.querySelectorAll("circle")[2]!;
  const [dash, whole] = arc
    .getAttribute("stroke-dasharray")!
    .split(" ")
    .map(Number);
  // What the first drawn arc has left of its 5 s
  const left = (dash! / whole!) * 5000;
  const gone = Date.now() - pickedAt;
  await expect(left).toBeLessThanOrEqual(5000 - FINISH * 1000 + 30);
  await expect(Math.abs(5000 - left - gone)).toBeLessThan(300);
};
export const EarlyCountdown: Story = {
  ...defended,
  play: finishes(0.9, host, onTime),
};
export const EarlyCountdownClick: Story = {
  ...single(defended),
  play: finishes(0.9, (root) => button(root, "Atacar Davi").click(), onTime),
};
export const EarlyCountdownKey: Story = {
  ...single(defended),
  play: finishes(1.1, () => userEvent.keyboard("3"), onTime),
};

const stolen: Story = {
  args: { ...CardSteal.args!, then: [playCard("card-steal"), aim("davi")] },
};
const choosing = async (root: HTMLElement) => {
  await settled(root);
  await expect(within(root).getByRole("region")).toHaveAccessibleName(
    t("ui-steal-picker.region"),
  );
  await expect(shown(picker(root))).toBe(true);
};
export const EarlySteal: Story = {
  ...stolen,
  play: finishes(0.9, host, choosing),
};
export const EarlyStealClick: Story = {
  ...single(stolen),
  play: finishes(0.9, (root) => button(root, "Atacar Davi").click(), choosing),
};
/** Bia and Leo have nothing to take, so Davi is the first. */
export const EarlyStealKey: Story = {
  ...single(stolen),
  play: finishes(0.5, () => userEvent.keyboard("1"), choosing),
};

/** The same game read again, as the TV can: the finish goes on. */
export const SameStateAgain: Story = {
  ...hit,
  play: finishes(
    0.9,
    async (root) => {
      host(root);
      await new Promise(requestAnimationFrame);
      button(root, "Again").click();
    },
    marked,
  ),
};

/** The next scene at once. */
const unheld =
  (seconds: number): Story["play"] =>
  async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(picker(root)).not.toBeNull());
    if (seconds > 0) await opened(root, seconds);
    host(root);
    await new Promise(requestAnimationFrame);
    await expect(picker(root)).toBeNull();
    await marked(root);
  };
export const LateHit: Story = { ...hit, play: unheld(1.35) };
export const ReducedMotionHit: Story = {
  ...hit,
  beforeEach: fakeReducedMotion,
  play: unheld(0),
};

/** Something else while the finish plays: it ends at once, and nothing stays hidden. */
const cutShort =
  (
    interrupt: (root: HTMLElement) => unknown,
    check: (root: HTMLElement) => Promise<unknown>,
  ): Story["play"] =>
  async ({ canvasElement: root }) => {
    await act(root);
    await opened(root, 0.9);
    const card = picker(root);
    button(root, "Atacar Davi").click();
    await wait(0.05);
    await expect(picker(root)).toBe(card);
    const picked = performance.now();
    await interrupt(root);
    await new Promise(requestAnimationFrame);
    await expect(card!.isConnected).toBe(false);
    await expect(performance.now() - picked).toBeLessThan(FINISH * 1000 - 50);
    await check(root);
    await settled(root);
    await expect(getComputedStyle(wordIn(root)!.parentElement!).opacity).toBe(
      "1",
    );
    for (const el of handCards(root).values())
      await expect(shown(el)).toBe(true);
  };
/** The card goes home, as from a Cancelar. */
const goesHome = async (root: HTMLElement) => {
  await expect(part(root, "cancel-play")).not.toBeNull();
  const words = record(() =>
    part(root, "cancel-play") ? wordsShown(root) : 1,
  );
  const cards = record(() => cardsShown(root, "block"));
  await eventually(() => expect(part(root, "cancel-play")).toBeNull());
  await expect(handCards(root).size).toBe(3);
  await expect(words.stop()).toEqual([1]);
  await expect(cards.stop()).toEqual([1]);
};
export const MenuMidFinish: Story = {
  ...single(hit),
  play: cutShort(
    (root) => button(root, t("ui-host-controls.menu")).click(),
    async (root) => {
      await expect(within(root).getByRole("dialog")).toBeVisible();
    },
  ),
};
export const UndoMidFinish: Story = {
  ...single(hit),
  play: cutShort((root) => button(root, /^Desfazer/).click(), goesHome),
};
export const UndoKeyMidFinish: Story = {
  ...single(defended),
  play: cutShort(() => userEvent.keyboard("{Meta>}z{/Meta}"), goesHome),
};
/** Still Cancelar, as on the list that shows. */
export const EscMidFinish: Story = {
  ...single(defended),
  play: cutShort(() => userEvent.keyboard("{Escape}"), goesHome),
};

/** Her Block already hit, so undoing Toll brings back a game whose last action is that pick. */
export const CancelAfterAnAttack: Story = {
  args: {
    ...Block.args!,
    opened: [playCard("block"), aim("davi")],
    then: [playCard("toll")],
  },
  play: async ({ canvasElement: root }) => {
    await act(root);
    await opened(root, 0.4);
    button(root, "Back").click();
    await new Promise(requestAnimationFrame);
    await expect(part(root, "cancel-play")).not.toBeNull();
    await settled(root);
    await expect(handCards(root).size).toBe(2);
  },
};

// ---------- Pressure

export const EarlyPressure: Story = {
  ...Pressure,
  play: finishes(0.9),
};

/** Davi's, on Nina's turn: his card isn't in the footer, so the list is just there. */
const davis: Story = {
  args: {
    ...Block.args!,
    hands: { davi: [up("pressure")] },
    then: [{ type: "playCard", player: "davi", card: "pressure" }, aim("bia")],
  },
};
export const PressureOutOfTurn: Story = { ...davis, play: snaps(listed) };
export const PressureOutOfTurnSingle = single(PressureOutOfTurn);
/** A quick pick has nothing to finish: the hit comes at once. */
export const PressureOutOfTurnPicked: Story = {
  ...davis,
  play: async ({ canvasElement: root }) => {
    await act(root);
    await eventually(() => expect(listed(root)).toBe(true));
    await expect(opening(root)).toBe(false);
    host(root);
    await new Promise(requestAnimationFrame);
    await expect(picker(root)).toBeNull();
    await settled(root);
    await expect(wordsShown(root)).toBe(1);
  },
};
export const PressureOutOfTurnPickedSingle = single(PressureOutOfTurnPicked);
/** A quick Cancelar takes the list away as it came. */
export const PressureOutOfTurnCancelled: Story = {
  ...davis,
  play: async ({ canvasElement: root }) => {
    const scenes = record(() => opening(root) || !!part(root, "cancel-play"));
    await act(root);
    await eventually(() => expect(listed(root)).toBe(true));
    await undo(root);
    await eventually(() => expect(listed(root)).toBe(false));
    await wait(0.1);
    await expect(scenes.stop()).toEqual([false]);
    await expect(wordsShown(root)).toBe(1);
    await expect(handCards(root).size).toBe(3);
  },
};
export const PressureOutOfTurnCancelledSingle = single(
  PressureOutOfTurnCancelled,
);
