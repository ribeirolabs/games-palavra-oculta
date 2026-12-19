import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import type { Letter } from "../../engine/types";
import { mask, positionsOf } from "../../engine/word";
import { WordBoard } from "./WordBoard";

const meta = {
  title: "Components/WordBoard",
  component: WordBoard,
} satisfies Meta<typeof WordBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

const range = (n: number) => [...Array(n).keys()];

// Positions are indexes into the word, spaces and hyphens included.
export const TvRound: Story = {
  args: {
    look: "stage",
    tiles: mask("aeroporto", [0, 3, 5, 7, 8]),
    prizePosition: 7,
  },
};

export const ShortWord: Story = {
  args: { look: "stage", tiles: mask("gato", []), prizePosition: 2 },
};

export const HiddenStar: Story = {
  args: {
    look: "stage",
    tiles: mask("aeroporto", [0, 3, 5, 8]),
    prizePosition: 7,
  },
};

export const FullyRevealed: Story = {
  args: {
    look: "stage",
    tiles: mask("aeroporto", range(9)),
    prizePosition: 7,
  },
};

export const Phrase: Story = {
  args: {
    look: "stage",
    tiles: mask("pão de queijo", [1, 7]),
    prizePosition: 4,
  },
};

export const Hyphen: Story = {
  args: {
    look: "stage",
    tiles: mask("guarda-chuva", [1, 2, 5, 9, 11]),
    prizePosition: 8,
  },
};

/** 3800 px on one row, so it wraps: "cada macaco" / "no seu galho". */
export const LongPhrase: Story = {
  args: {
    look: "stage",
    tiles: mask("cada macaco no seu galho", [1, 3, 6, 8, 10, 13, 20, 23]),
    prizePosition: 17,
  },
};

export const SmallStrip: Story = {
  args: {
    look: "stage",
    tiles: mask("aeroporto", [0, 3, 5, 7, 8]),
    prizePosition: 7,
    maxWidth: 730,
  },
};

export const Host: Story = {
  args: {
    look: "host",
    word: "aeroporto",
    tiles: mask("aeroporto", [0, 3, 5, 7, 8]),
    prizePosition: 7,
  },
};

export const HostHiddenStar: Story = {
  args: {
    look: "host",
    word: "aeroporto",
    tiles: mask("aeroporto", [0, 3, 5, 8]),
    prizePosition: 7,
  },
};

export const HostLongPhrase: Story = {
  args: {
    look: "host",
    word: "cada macaco no seu galho",
    tiles: mask("cada macaco no seu galho", [1, 3, 6, 8, 10, 13, 20, 23]),
    prizePosition: 17,
  },
  decorators: [
    (Story) => (
      <div className="w-[870px]">
        <Story />
      </div>
    ),
  ],
};

export const HostHyphen: Story = {
  args: {
    look: "host",
    word: "guarda-chuva",
    tiles: mask("guarda-chuva", [1, 2, 5, 9, 11]),
    prizePosition: 8,
  },
};

// The word after these letters were called.
const called = (word: string, letters: Letter[]) =>
  mask(
    word,
    letters.flatMap((letter) => positionsOf(word, letter)),
  );

/** X-Ray on the single screen: the six hidden tiles are buttons. */
export const PickStage: Story = {
  args: {
    look: "stage",
    tiles: called("pão de queijo", ["A", "O", "E"]),
    prizePosition: null,
    onPick: fn(),
  },
};

/** The star's tile can be picked too. */
export const PickPrize: Story = {
  args: {
    look: "stage",
    tiles: mask("aeroporto", [0, 3, 5, 8]),
    prizePosition: 7,
    onPick: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("button", {
        name: "Escolher a posição 8. Posição premiada",
      }),
    ).toBeInTheDocument();
  },
};

export const PickHost: Story = {
  args: {
    look: "host",
    word: "pão de queijo",
    tiles: called("pão de queijo", ["A", "O", "E"]),
    prizePosition: 11,
    onPick: fn(),
  },
};

/** Two rows: "quem não tem cão" / "caça com gato". */
export const PickLongPhrase: Story = {
  args: {
    look: "stage",
    tiles: called("quem não tem cão caça com gato", ["A", "M"]),
    prizePosition: 19,
    onPick: fn(),
  },
};

/** The hidden Q is index 7 (spaces count) but shows number 6. */
export const PickClicks: Story = {
  args: PickStage.args,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole("button")).toHaveLength(6);
    await userEvent.click(
      canvas.getByRole("button", { name: "Escolher a posição 6" }),
    );
    await expect(args.onPick).toHaveBeenCalledWith(7);
  },
};

/** While a guess is typed, `onPick` is ignored: no tile is a button. */
export const PickWhileGuessing: Story = {
  args: {
    look: "stage",
    tiles: called("pão de queijo", ["A", "O", "E"]),
    prizePosition: null,
    onPick: fn(),
    guess: "pd",
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
  },
};

// Wrapping: the stage's word slot, and checks on the tiles' boxes.
const slot: Decorator = (Story) => (
  <div className="flex h-[390px] w-[1720px] flex-col items-center justify-center">
    <Story />
  </div>
);

/** The tiles in order: tile n (numbers count letters only) is item n - 1. */
const tilesIn = (canvasElement: HTMLElement) => [
  ...within(canvasElement)
    .getByRole("group")
    .querySelectorAll<HTMLElement>('[role="img"], button'),
];
const box = (el: HTMLElement | undefined) => {
  if (!el) throw new Error("No such tile");
  return el.getBoundingClientRect();
};
const near = (a: number, b: number) => Math.abs(a - b) <= 1;
const twoRowHeight = 336 * (390 / 712);

const expectOneRow = async (canvasElement: HTMLElement, height: number) => {
  const tiles = tilesIn(canvasElement);
  const top = box(tiles[0]).top;
  await expect(tiles.every((tile) => near(box(tile).top, top))).toBe(true);
  await expect(near(box(tiles[0]).height, height)).toBe(true);
};

/** Tied for the widest phrase: 158 px tiles on one row, 184 on two. */
export const WrapLongest: Story = {
  args: {
    look: "stage",
    tiles: called("custar os olhos da cara", ["A", "S"]),
    prizePosition: 19,
  },
  decorators: [slot],
  play: async ({ canvasElement }) => {
    const tiles = tilesIn(canvasElement);
    const top = box(tiles[0]).top;
    // "custar os" is tiles 1 to 8; "olhos" starts at tile 9.
    await expect(
      tiles.slice(0, 8).every((tile) => near(box(tile).top, top)),
    ).toBe(true);
    await expect(box(tiles[8]).top - top).toBeGreaterThanOrEqual(
      twoRowHeight - 1,
    );
    await expect(near(box(tiles[0]).height, 184)).toBe(true);
    const board = box(within(canvasElement).getByRole("group"));
    await expect(board.height).toBeLessThanOrEqual(391);
    await expect(board.width).toBeLessThanOrEqual(1721);
  },
};

export const WrapNoStar: Story = {
  args: {
    look: "stage",
    tiles: called("água mole em pedra dura", ["E", "R"]),
    prizePosition: null,
  },
  decorators: [slot],
};

/** A second-row tile picks its index in `tiles`: C of "caça" is 17, number 14. */
export const PickSecondRow: Story = {
  args: {
    look: "stage",
    tiles: called("quem não tem cão caça com gato", ["A", "M"]),
    prizePosition: 19,
    onPick: fn(),
  },
  decorators: [slot],
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const buttons = canvas.getAllByRole("button");
    await expect(buttons).toHaveLength(
      args.tiles.filter((letter) => letter === null).length,
    );
    const second = canvas.getByRole("button", {
      name: "Escolher a posição 14",
    });
    await expect(box(second).top - box(buttons[0]).top).toBeGreaterThan(
      twoRowHeight - 1,
    );
    await userEvent.click(second);
    await expect(args.onPick).toHaveBeenCalledWith(17);
  },
};

/** The guess fills the first row's six hidden tiles and the L of "olhos". */
export const GuessAcrossRows: Story = {
  args: {
    look: "stage",
    tiles: called("custar os olhos da cara", ["A", "O"]),
    prizePosition: null,
    guess: "custrsl",
  },
  decorators: [slot],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const top = box(tilesIn(canvasElement)[0]).top;
    const secondRow = (name: string) =>
      box(canvas.getByRole("img", { name })).top - top >= twoRowHeight - 1;
    await expect(
      near(
        box(canvas.getByRole("img", { name: "Posição 1: C, no chute" })).top,
        top,
      ),
    ).toBe(true);
    await expect(secondRow("Posição 10: L, no chute")).toBe(true);
    await expect(secondRow("Posição 11, próxima letra")).toBe(true);
  },
};

/** 3104 px, just under the 3140 cut-off: one shrunken row beats two. */
export const NearlyWraps: Story = {
  args: {
    look: "stage",
    tiles: called("meu malvado favorito", ["A", "O"]),
    prizePosition: 8,
  },
  decorators: [slot],
  play: ({ canvasElement }) => expectOneRow(canvasElement, (336 * 1720) / 3104),
};

/** A hyphen never breaks a row. */
export const HyphenNoBreak: Story = {
  args: {
    look: "stage",
    tiles: called("mico-leão-dourado", ["O"]),
    prizePosition: 2,
  },
  decorators: [slot],
  play: ({ canvasElement }) => expectOneRow(canvasElement, (336 * 1720) / 2678),
};

/** 3260 px with no space: nothing to wrap, so it shrinks. */
export const SingleLongWord: Story = {
  args: {
    look: "stage",
    tiles: called("otorrinolaringologista", ["O", "R"]),
    prizePosition: 10,
  },
  decorators: [slot],
  play: ({ canvasElement }) => expectOneRow(canvasElement, (336 * 1720) / 3260),
};

/** The round end after a guess: E, R, P, R lifted, glowing, "+2" under each. */
export const Raised: Story = {
  args: {
    look: "stage",
    tiles: mask("aeroporto", range(9)),
    prizePosition: 7,
    raised: [1, 2, 4, 6],
    points: 2,
  },
  decorators: [slot],
};

/** "Ninguém acertou": lifted, no glow, no points. */
export const RaisedNoPoints: Story = {
  args: {
    look: "stage",
    tiles: mask("aeroporto", range(9)),
    prizePosition: 7,
    raised: [1, 2, 4, 6],
  },
  decorators: [slot],
};

/** Two rows: the "+2" is a badge inside each lifted tile. */
export const RaisedWrapped: Story = {
  args: {
    look: "stage",
    tiles: mask("custar os olhos da cara", range(23)),
    prizePosition: null,
    raised: [1, 3, 8, 10, 14, 17, 20, 22],
    points: 2,
  },
  decorators: [slot],
};
