import type { Decorator, Meta, StoryObj } from "@storybook/react-vite";
import { useState, type CSSProperties } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import type { Letter } from "../../engine/types";
import { mask, positionsOf } from "../../engine/word";
import { still } from "../../fixtures/idle";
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

// Picking a position (X-Ray). Two rows need the stage's word slot.
const slot: Decorator = (Story) => (
  <div className="flex h-[390px] w-[1720px] flex-col items-center justify-center">
    <Story />
  </div>
);

const aeroporto = {
  tiles: called("aeroporto", ["A", "O", "T"]),
  prizePosition: 7,
};
const picks = { onPick: fn(), onPickHover: fn() };

/** `single-screen-x-ray-position`: E, R, P and R can be picked. */
export const PickStage: Story = {
  args: { look: "stage", ...aeroporto, ...picks },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getAllByRole("button")).toHaveLength(4);
    await userEvent.click(canvas.getByRole("button", { name: "Posição 3" }));
    await expect(args.onPick).toHaveBeenCalledWith(2);
  },
};

/** `single-screen-x-ray-position-wrapped`: "mais vale um" / "pássaro na mão". */
export const PickWrapped: Story = {
  args: {
    look: "stage",
    tiles: called("mais vale um pássaro na mão", ["A", "I", "O"]),
    prizePosition: 8,
    ...picks,
  },
  decorators: [slot],
};

/** The star's tile can be picked too, and the caller hears when it is hovered. */
export const PickHoverStar: Story = {
  args: {
    look: "stage",
    tiles: called("aeroporto", ["A", "O"]),
    prizePosition: 7,
    ...picks,
  },
  play: async ({ args, canvas, userEvent }) => {
    const star = canvas.getByRole("button", {
      name: "Posição 8. Posição premiada",
    });
    await userEvent.hover(star);
    await expect(args.onPickHover).toHaveBeenLastCalledWith(7);
    await userEvent.unhover(star);
    await expect(args.onPickHover).toHaveBeenLastCalledWith(null);
    star.focus();
    await expect(args.onPickHover).toHaveBeenLastCalledWith(7);
    star.blur();
    await expect(args.onPickHover).toHaveBeenLastCalledWith(null);
    await expect(args.onPickHover).toHaveBeenCalledTimes(4);
  },
};

/** `single-screen-x-ray-position-paused`: grey, and nothing to click. */
export const PickPaused: Story = {
  args: { look: "stage", ...aeroporto, ...picks, dimmed: true },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
  },
};

/** Pausing under the pointer: the tile stops being a button, so no leave fires. */
export const PickPausedWhileHovering: Story = {
  args: { look: "stage", ...aeroporto, ...picks },
  render: function Pausing(args) {
    const [dimmed, setDimmed] = useState(false);
    return (
      <div onKeyDown={() => setDimmed(true)}>
        <WordBoard {...args} dimmed={dimmed} />
      </div>
    );
  },
  play: async ({ args, canvas, userEvent }) => {
    canvas.getByRole("button", { name: "Posição 2" }).focus();
    await expect(args.onPickHover).toHaveBeenLastCalledWith(1);
    await userEvent.keyboard("p");
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
    await expect(args.onPickHover).toHaveBeenLastCalledWith(null);
    await expect(args.onPickHover).toHaveBeenCalledTimes(2);
  },
};

export const PickNoStar: Story = {
  args: { look: "stage", ...aeroporto, ...picks, prizePosition: null },
};

/** The top word of `host-panel-x-ray-position`. */
export const PickHost: Story = {
  args: { look: "host", word: "aeroporto", ...aeroporto, ...picks },
};

export const PickHostPaused: Story = {
  args: {
    look: "host",
    word: "aeroporto",
    ...aeroporto,
    ...picks,
    dimmed: true,
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
  },
};

/**
 * The star on tile 13, hidden, open and hidden but pickable, as the tiles
 * shrink: inside the tile from 48 px, on its corner under that, never under
 * the next tile.
 */
export const HostPrizeSizes: Story = {
  args: {
    look: "host",
    word: "liquidificador",
    tiles: called("liquidificador", ["D"]),
    prizePosition: 12,
  },
  decorators: [
    (Story) => (
      <div className="flex flex-col gap-5">
        {[75, 48, 47, 34].map((width) => (
          <div key={width} style={{ "--t": `${width}px` } as CSSProperties}>
            <Story />
          </div>
        ))}
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const stars = [...canvasElement.querySelectorAll("svg")];
    await expect(stars).toHaveLength(4);
    for (const [i, star] of stars.entries()) {
      const tile = star.parentElement!;
      const r = star.getBoundingClientRect();
      const box = tile.getBoundingClientRect();
      await expect(r.right > box.right && r.top < box.top).toBe(i >= 2);
      const at = (x: number) =>
        document.elementFromPoint(x, r.top + r.height / 2);
      await expect(star.contains(at(r.left + r.width / 2))).toBe(true);
      // A star on the corner isn't under the next tile either.
      await expect(tile.contains(at(r.right - 4))).toBe(true);
    }
  },
};

export const HostPrizeSizesOpen: Story = {
  ...HostPrizeSizes,
  args: {
    ...HostPrizeSizes.args,
    look: "host",
    word: "liquidificador",
    tiles: called("liquidificador", ["O"]),
    prizePosition: 12,
  },
};

export const HostPrizeSizesPickable: Story = {
  ...HostPrizeSizes,
  args: {
    ...HostPrizeSizes.args,
    look: "host",
    word: "liquidificador",
    tiles: called("liquidificador", ["D"]),
    prizePosition: 12,
    ...picks,
  },
};

/** The hidden Q is index 7 (spaces count) but shows number 6. */
export const PickClicks: Story = {
  args: {
    look: "stage",
    tiles: called("pão de queijo", ["A", "O", "E"]),
    prizePosition: null,
    onPick: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole("button")).toHaveLength(6);
    await userEvent.click(canvas.getByRole("button", { name: "Posição 6" }));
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

// Wrapping: checks on the tiles' boxes in the stage's word slot.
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
      name: "Posição 14",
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

/** The round end after a guess: E, R, P, R lifted, glowing, "+2" inside each. */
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

/** The same on two rows. */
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

const pointsIn = (root: Element) => [
  ...root.querySelectorAll<HTMLElement>('[data-part="tile-points"]'),
];

/** `double-tile-points`: only the closed tiles have what a letter earns there. */
export const Points: Story = {
  args: {
    look: "stage",
    tiles: called("guarda-chuva", ["A", "V"]),
    prizePosition: null,
    points: 2,
  },
  decorators: [slot],
  play: async ({ canvas, canvasElement }) => {
    const closed = canvas
      .getAllByRole("img", { name: /fechada|escondida|oculta/i })
      .map((tile) => pointsIn(tile).map((badge) => badge.textContent));
    await expect(closed).toEqual(Array(7).fill(["+2"]));
    await expect(pointsIn(canvasElement)).toHaveLength(7);
    // Where the round's end leaves the same badge: 16 and 244 px in a full tile.
    const [tile, badge] = [
      canvas.getAllByRole("img", { name: /fechada|escondida|oculta/i })[0],
      pointsIn(canvasElement)[0],
    ].map(box);
    const zoom = tile!.width / 278;
    await expect(near(badge!.left - tile!.left, 16 * zoom)).toBe(true);
    await expect(near(badge!.top - tile!.top, 244 * zoom)).toBe(true);
  },
  // The turning tiles would move the badge.
  beforeEach: still,
};
export const PointsFour: Story = {
  args: { look: "stage", ...aeroporto, points: 4 },
  decorators: [slot],
};
export const PointsEight: Story = {
  args: { look: "stage", ...aeroporto, points: 8 },
  decorators: [slot],
};
/** Clear of the star. */
export const PointsPrize: Story = {
  args: {
    look: "stage",
    tiles: called("aeroporto", ["A", "O"]),
    prizePosition: 7,
    points: 2,
  },
  decorators: [slot],
};
export const PointsWrapped: Story = {
  args: {
    look: "stage",
    tiles: called("custar os olhos da cara", ["A", "S"]),
    prizePosition: 19,
    points: 2,
  },
  decorators: [slot],
};

/** The points hang out of the bottom of 75, 48 and 34 px tiles, over the row below. Without them no tile has another size or place. */
export const HostPoints: Story = {
  args: {
    look: "host",
    word: "liquidificador",
    tiles: called("liquidificador", ["O"]),
    prizePosition: 3,
    points: 8,
  },
  render: (args) => (
    <div className="flex flex-col gap-5">
      {[75, 48, 34].map((width) => (
        <div
          key={width}
          className="flex flex-col gap-5"
          style={{ "--t": `${width}px` } as CSSProperties}
        >
          {[undefined, args.points].map((points, i) => (
            <div key={i} style={{ width: width * 10 }}>
              <WordBoard {...args} points={points} />
            </div>
          ))}
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const boards = canvas.getAllByRole("group");
    for (let i = 0; i < boards.length; i += 2) {
      const [plain, board] = [boards[i]!, boards[i + 1]!];
      const boxes = [plain, board].map((el) => {
        const { x, y } = el.getBoundingClientRect();
        return [...el.querySelectorAll('[role="img"]')].map((tile) => {
          const r = tile.getBoundingClientRect();
          return [r.x - x, r.y - y, r.width, r.height].map(Math.round);
        });
      });
      await expect(boxes[1]).toEqual(boxes[0]);
      await expect(new Set(boxes[1]!.map(([, y]) => y)).size).toBe(2);
      await expect(pointsIn(board)).toHaveLength(13);
      for (const el of [...pointsIn(board), board.querySelector("svg")!]) {
        el.scrollIntoView({ block: "nearest", inline: "nearest" });
        const r = el.getBoundingClientRect();
        for (const [x, y] of [
          [r.left + r.width / 2, r.top + r.height / 2],
          [r.left + r.width / 2, r.bottom - 2],
          [r.right - 4, r.top + r.height / 2],
        ])
          await expect(el.contains(document.elementFromPoint(x!, y!))).toBe(
            true,
          );
      }
    }
  },
};
