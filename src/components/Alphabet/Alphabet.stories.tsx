import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";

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
