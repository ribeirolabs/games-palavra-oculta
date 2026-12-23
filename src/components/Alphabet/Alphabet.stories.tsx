import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import type { Letter, LetterState } from "../../engine/types";
import { Alphabet } from "./Alphabet";

function letters(states: Partial<Record<Letter, LetterState>> = {}) {
  return Object.fromEntries(
    [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((l) => [
      l,
      states[l as Letter] ?? "unused",
    ]),
  ) as Record<Letter, LetterState>;
}

// The tv-round sample: A, O, T in the word, M, N, S not.
const round = {
  A: "correct",
  O: "correct",
  T: "correct",
  M: "wrong",
  N: "wrong",
  S: "wrong",
} as const;

const meta = {
  title: "Components/Alphabet",
  component: Alphabet,
  decorators: [
    (Story) => (
      <div className="bg-linear-to-b from-iron-805 to-iron-885 p-10">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Alphabet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unused: Story = { args: { letters: letters() } };

export const TvRound: Story = { args: { letters: letters(round) } };

export const Clickable: Story = {
  args: { letters: letters(round), onLetter: fn() },
};

export const Banned: Story = {
  args: { letters: letters({ ...round, U: "banned" }), onLetter: fn() },
};

export const EveryState: Story = {
  args: {
    letters: letters({
      A: "correct",
      B: "wrong",
      C: "banned",
      D: "removed",
    }),
    onLetter: fn(),
  },
};

export const AllUsed: Story = {
  args: {
    letters: Object.fromEntries(
      Object.entries(letters()).map(([l], i) => [
        l,
        i % 2 ? "wrong" : "correct",
      ]),
    ) as Record<Letter, LetterState>,
    onLetter: fn(),
  },
};

export const Admin: Story = {
  args: {
    letters: letters({ ...round, G: "banned" }),
    size: "admin",
    onLetter: fn(),
  },
};

const look = (el: Element) => {
  const { color, backgroundColor, borderTopColor } = getComputedStyle(el);
  return { color, backgroundColor, borderTopColor };
};

/** C, K and V were just removed: bright red, then they settle as any wrong letter. */
export const AdminHighlighted: Story = {
  args: {
    letters: letters({
      ...round,
      G: "banned",
      C: "removed",
      K: "removed",
      V: "removed",
    }),
    size: "admin",
    highlight: ["V", "C", "K"],
    onLetter: fn(),
  },
  play: async ({ canvas }) => {
    const wrong = canvas.getByRole("img", { name: "M: errada" });
    const keys = canvas.getAllByRole("img", { name: /: eliminada$/ });
    await expect(keys).toHaveLength(3);
    await expect(wrong.getAnimations()).toHaveLength(0);
    for (const key of keys) {
      const [fade] = key.getAnimations();
      await expect(fade!.effect!.getComputedTiming()).toMatchObject({
        delay: 2500,
        duration: 300,
      });
      await expect(look(key)).not.toEqual(look(wrong));
    }
    await waitFor(
      () => {
        for (const key of keys) expect(look(key)).toEqual(look(wrong));
      },
      { timeout: 8000 },
    );
  },
};

/** A word guess: the banned U can go in too, the used letters can't. */
export const Guess: Story = {
  args: {
    letters: letters({ ...round, K: "removed", U: "banned" }),
    onLetter: fn(),
    guess: true,
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getAllByRole("button").map((b) => b.getAttribute("aria-label")),
    ).toEqual(
      [..."BCDEFGHIJLPQRUVWXYZ"].map((l) => `Colocar a letra ${l} no chute`),
    );
    await userEvent.click(
      canvas.getByRole("button", { name: "Colocar a letra U no chute" }),
    );
    await expect(args.onLetter).toHaveBeenCalledExactlyOnceWith("U");
  },
};

const pickArgs = {
  letters: letters({ ...round, K: "removed", U: "banned" }),
  pick: "open",
  buttonLabel: (letter: Letter) => `Proibir a letra ${letter}`,
} as const;

/** Only the free letters are buttons, with the caller's name for them. */
const onlyFree: Story["play"] = async ({ canvasElement }) => {
  await expect(
    within(canvasElement)
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label")),
  ).toEqual([..."BCDEFGHIJLPQRVWXYZ"].map((l) => `Proibir a letra ${l}`));
};

/** Only the uncalled letters are grey, and none is a button. */
const uncalledGrey: Story["play"] = async ({ canvasElement }) => {
  const group = within(canvasElement).getByRole("group");
  await expect(group).toHaveAttribute("aria-disabled", "true");
  await expect(within(group).queryAllByRole("button")).toHaveLength(0);
  await expect(
    within(group)
      .getAllByRole("img")
      .filter((key) => getComputedStyle(key).opacity === "0.6")
      .map((key) => key.textContent),
  ).toEqual([..."BCDEFGHIJLPQRVWXYZ"]);
};

/** The wrong-letter limit or a pause, on the single screen: no wells, unlike the TV. */
export const OffStage: Story = {
  args: { letters: pickArgs.letters, off: true, onLetter: fn() },
  play: uncalledGrey,
};

export const OffAdmin: Story = {
  args: { ...OffStage.args!, letters: pickArgs.letters, size: "admin" },
  play: uncalledGrey,
};

/** `single-screen-banned-letter`: used letters dark, every key in its well. */
export const PickStage: Story = {
  args: { ...pickArgs, onLetter: fn() },
  play: onlyFree,
};

/** `host-panel-banned-letter`. */
export const PickAdmin: Story = {
  args: { ...pickArgs, size: "admin", onLetter: fn() },
  play: onlyFree,
};

/** `single-screen-banned-letter-paused`: every letter grey, nothing to pick. */
export const PickPaused: Story = {
  args: { ...pickArgs, pick: "paused" },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("button")).toBeNull();
  },
};
