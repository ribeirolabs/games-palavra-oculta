import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import type { ActionInput, Letter } from "../engine/types";
import {
  act,
  atStart,
  type DoubleSetup,
  eventually,
  handCards,
  moves,
  near,
  part,
  record,
  settled,
  shown,
  undo,
} from "../fixtures/anim-double";
import { DoubleGame } from "../fixtures/DoubleGame";
import { t } from "../i18n";
import { cardFlight } from "./motion";

// Developer text, not game text. "Host" plays the story's actions, "Back" undoes them.

const ban = (letter: Letter): ActionInput[] => [
  { type: "playCard", player: "nina", card: "banned-letter" },
  { type: "chooseLetter", letter },
];

const meta = {
  title: "Animations/BanLetter",
  component: DoubleGame,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof DoubleGame>;

export default meta;
type Story = StoryObj<typeof meta>;

const single = (story: Story): Story => ({
  ...story,
  args: { ...story.args!, single: true } as Story["args"],
});

const copyOf = (root: HTMLElement) => part(root, "ban-copy");
/** The stage's own alphabet: it comes before the scene's. */
const alphabet = (root: HTMLElement) =>
  root.querySelector<HTMLElement>(
    `[role="group"][aria-label="${t("ui-alphabet.group")}"]`,
  )!;
const tile = (root: HTMLElement, letter: string) =>
  alphabet(root).children[letter.charCodeAt(0) - 65]!;
/** The circle-and-slash is the only picture on a tile. */
const isBanned = (el: Element) => !!el.querySelector("svg");

/** Plays the card and waits until it rests at the top. */
const picks = async (root: HTMLElement) => {
  await act(root);
  await eventually(() => expect(part(root, "pick-card")).not.toBeNull());
  await settled(root);
};

/** The copy sits over the stage, the card lands centered on the banned tile, and all of it leaves. */
const lands = async (root: HTMLElement, letter: Letter) => {
  await eventually(() => expect(copyOf(root)).not.toBeNull());
  const copy = copyOf(root)!;
  for (const label of ["ui-alphabet.group", "ui-word.board"] as const) {
    const at = (el: HTMLElement) =>
      el
        .querySelector(`[role="group"][aria-label="${t(label)}"]`)!
        .getBoundingClientRect();
    await expect(near(at(copy), at(root))).toBe(true);
  }
  // Never an unbanned tile once the card starts to go
  const bare = record(
    () =>
      copy.isConnected &&
      Number(getComputedStyle(part(copy, "pick-card")!).opacity) < 1 &&
      !isBanned(tile(copy, letter)),
  );
  // Nor the real tile's sign, which would show under the copy
  const early = record(
    () =>
      !isBanned(tile(copy, letter)) &&
      shown(tile(root, letter).querySelector("svg")),
  );
  await eventually(() => expect(isBanned(tile(copy, letter))).toBe(true));
  await expect(early.stop()).toEqual([false]);
  const on = tile(root, letter).getBoundingClientRect();
  // A slow first frame lands the card a few px late.
  await eventually(() => {
    const card = part(copy, "pick-card")!.getBoundingClientRect();
    expect(card.height / on.height).toBeCloseTo(1, 1);
    expect(
      Math.abs(card.x + card.width / 2 - on.x - on.width / 2),
    ).toBeLessThan(2);
    expect(Math.abs(card.y - on.y)).toBeLessThan(2);
  });
  await gone(root, letter);
  await expect(bare.stop()).toEqual([false]);
};

const gone = async (root: HTMLElement, letter: Letter) => {
  await eventually(() => expect(copyOf(root)).toBeNull());
  await settled(root);
  await expect(shown(tile(root, letter).querySelector("svg"))).toBe(true);
};

const bans = (letter: Letter, setup?: DoubleSetup): Story => ({
  args: {
    setup: { doubles: 0, hand: ["banned-letter", "x-ray"], ...setup },
    actions: ban(letter),
  },
  play: async ({ canvasElement }) => {
    await picks(canvasElement);
    const top = part(canvasElement, "pick-card")!.getBoundingClientRect();
    await act(canvasElement);
    await eventually(() => expect(copyOf(canvasElement)).not.toBeNull());
    const card = part(copyOf(canvasElement)!, "pick-card")!;
    await expect(near(atStart(card), top)).toBe(true);
    await lands(canvasElement, letter);
  },
});

export const FirstRow = bans("C");
export const FirstRowSingle = single(FirstRow);
/** The last letter of a row. */
export const SecondRow = bans("Z");
export const SecondRowSingle = single(SecondRow);

const phrase: DoubleSetup = { word: "água mole em pedra dura", called: "as" };
export const LongPhrase = bans("M", phrase);
export const LongPhraseSingle = single(LongPhrase);

export const WithDouble = bans("B", { doubles: 1 });
export const WithDoubleSingle = single(WithDouble);
/** Played from four places. */
export const FromFour = bans("B", {
  doubles: 1,
  hand: ["x-ray", "banned-letter", "second-chance"],
});
export const FromFourSingle = single(FromFour);

const at = (story: Story, value: string): Story => ({
  ...story,
  globals: { viewport: { value, isRotated: false } },
});
export const Wide = at(FirstRow, "2560x1080");
export const WideSingle = at(FirstRowSingle, "2560x1080");
export const Tall = at(SecondRow, "1440x1080");
export const TallSingle = at(SecondRowSingle, "1440x1080");

type Read = (el: HTMLElement) => number;
const opacity: Read = (el) => Number(getComputedStyle(el).opacity);
/** What the flight up moves: the pick's parts under `from`, and the hand's first card. */
const look = (
  root: HTMLElement,
  from: HTMLElement,
  read: (el: HTMLElement, what: Read) => number,
) => ({
  card: read(part(from, "pick-card")!, (el) => el.getBoundingClientRect().y),
  veil: read(part(from, "pick-veil")!, opacity),
  text: read(part(from, "pick-text")!, opacity),
  hand: read(
    [...handCards(root).values()][0]!,
    (el) => el.getBoundingClientRect().x,
  ),
});

/** The letter is picked `seconds` into the flight up: nothing jumps. */
const early = (seconds: number): Story => ({
  args: {
    setup: { doubles: 0, hand: ["banned-letter", "x-ray"] },
    actions: ban("B"),
  },
  play: async ({ canvasElement }) => {
    const root = canvasElement;
    const host = within(root).getByRole("button", { name: "Host" });
    const away = [...handCards(root).values()].map((el) =>
      el.getBoundingClientRect(),
    );
    await act(root);
    await new Promise<void>((resolve) => {
      const wait = () =>
        (cardFlight()?.elapsed ?? 0) >= seconds
          ? resolve()
          : requestAnimationFrame(wait);
      wait();
    });
    const last = look(root, root, (el, read) => read(el));
    host.click();
    await eventually(() => expect(copyOf(root)).not.toBeNull());
    const next = look(root, copyOf(root)!, atStart);
    // A frame or two further on, never back
    const path = away[0]!.y;
    await expect(last.card - next.card).toBeGreaterThan(-1);
    await expect(last.card - next.card).toBeLessThan(path / 4);
    await expect(next.veil - last.veil).toBeGreaterThan(-0.01);
    await expect(next.veil - last.veil).toBeLessThan(0.3);
    await expect(next.text).toBeCloseTo(next.veil, 2);
    const well = away[1]!.x - away[0]!.x;
    await expect(last.hand - next.hand).toBeGreaterThan(-1);
    await expect(last.hand - next.hand).toBeLessThan(well / 2);
    await lands(root, "B");
  },
});

/** Picked while the backdrop and the hand still move. */
export const PickedEarly = early(0.1);
export const PickedEarlySingle = single(PickedEarly);
/** Picked when only the card still moves. */
export const PickedLate = early(0.35);
export const PickedLateSingle = single(PickedLate);

/** The ban's copy is gone, and anim-letter moves the called letter's own tile. */
const letterPlays = async (root: HTMLElement, letter: Letter) => {
  await eventually(() => {
    const token = part(root, "token");
    expect(token).toHaveTextContent(letter);
    expect(token!.getAnimations()).not.toHaveLength(0);
  });
  await expect(copyOf(root)).toBeNull();
};

/** A letter called during the scene cuts it short. The click goes through the copy. */
export const LetterDuring: Story = {
  args: {
    setup: { doubles: 0, hand: ["banned-letter"] },
    actions: [...ban("B"), { type: "callLetter", letter: "E" }],
  },
  play: async ({ canvasElement }) => {
    await picks(canvasElement);
    await act(canvasElement);
    await eventually(() => expect(copyOf(canvasElement)).not.toBeNull());
    await act(canvasElement);
    await letterPlays(canvasElement, "E");
  },
};
export const LetterDuringSingle: Story = {
  args: {
    setup: { doubles: 0, hand: ["banned-letter"] },
    actions: ban("B"),
    single: true,
  },
  play: async ({ canvasElement }) => {
    await picks(canvasElement);
    await act(canvasElement);
    await eventually(() => expect(copyOf(canvasElement)).not.toBeNull());
    const button = tile(canvasElement, "E");
    const { x, y, width, height } = button.getBoundingClientRect();
    await expect(
      button.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
    ).toBe(true);
    await userEvent.click(button);
    await letterPlays(canvasElement, "E");
  },
};

/** Undone in the scene: the pick is back at once, with its card at the top. */
export const Undone: Story = {
  args: {
    setup: { doubles: 0, hand: ["banned-letter"] },
    actions: ban("B"),
  },
  play: async ({ canvasElement }) => {
    await picks(canvasElement);
    await act(canvasElement);
    await eventually(() => expect(copyOf(canvasElement)).not.toBeNull());
    await undo(canvasElement);
    await eventually(() => expect(copyOf(canvasElement)).toBeNull());
    await expect(shown(part(canvasElement, "pick-card"))).toBe(true);
    await expect(moves(canvasElement)).toHaveLength(0);
    await expect(isBanned(tile(canvasElement, "B"))).toBe(false);
  },
};
export const UndoneSingle = single(Undone);

/** Paused before the card lands: the stage is back at once, with the ban in place. */
export const PausedDuringSingle: Story = {
  args: {
    setup: { doubles: 0, hand: ["banned-letter", "x-ray"] },
    actions: [
      ...ban("B"),
      { type: "setPause", reason: "manual", paused: true },
    ],
    single: true,
  },
  play: async ({ canvasElement }) => {
    const sign = () => tile(canvasElement, "B").querySelector("svg");
    await picks(canvasElement);
    await act(canvasElement);
    await eventually(() => expect(copyOf(canvasElement)).not.toBeNull());
    await expect(shown(sign())).toBe(false);
    await act(canvasElement);
    await expect(copyOf(canvasElement)).toBeNull();
    await expect(shown(sign())).toBe(true);
    await expect(moves(canvasElement)).toHaveLength(0);
    await expect(
      canvasElement.querySelector(
        '[style*="visibility"], [style*="opacity"], [style*="translate"], [style*="scale"]',
      ),
    ).toBeNull();
  },
};

/** The stage is back at once. Only this query is faked, and only while the story runs. */
export const ReducedMotion: Story = {
  args: { setup: { doubles: 0, hand: ["banned-letter"] }, actions: ban("B") },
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
  play: async ({ canvasElement }) => {
    const copies = record(() => !!copyOf(canvasElement));
    await act(canvasElement);
    await eventually(() =>
      expect(part(canvasElement, "pick-card")).not.toBeNull(),
    );
    await act(canvasElement);
    await eventually(() =>
      expect(isBanned(tile(canvasElement, "B"))).toBe(true),
    );
    await expect(part(canvasElement, "pick-card")).toBeNull();
    await expect(copies.stop()).toEqual([false]);
  },
};
