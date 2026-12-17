import type { Meta, StoryObj } from "@storybook/react-vite";

import { Podium, type PodiumPlayer } from "./Podium";

const players = (...entries: [name: string, score: number][]): PodiumPlayer[] =>
  entries.map(([name, score]) => ({ id: name, name, score }));

const meta = {
  title: "Components/Podium",
  component: Podium,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div style={{ width: 1920, height: 1080 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Podium>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The design's sample. */
export const OneWinner: Story = {
  args: {
    players: players(
      ["Nina", 52],
      ["Bia", 41],
      ["Rui", 33],
      ["Leo", 27],
      ["Davi", 19],
    ),
  },
};

/** Two gold place-1 pedestals in the middle; Rui is third, in bronze. */
export const TieForFirst: Story = {
  args: {
    players: players(
      ["Nina", 52],
      ["Bia", 52],
      ["Rui", 33],
      ["Leo", 27],
      ["Davi", 19],
    ),
  },
};

/** Two silver place-2 pedestals and no bronze. */
export const TieForSecond: Story = {
  args: {
    players: players(
      ["Nina", 52],
      ["Bia", 41],
      ["Rui", 41],
      ["Leo", 27],
      ["Davi", 19],
    ),
  },
};

export const TwoPlayers: Story = {
  args: { players: players(["Nina", 34], ["Bia", 21]) },
};

/** The game ended early: everyone is gold, in place 1. */
export const AllZero: Story = {
  args: {
    players: players(["Nina", 0], ["Bia", 0], ["Rui", 0], ["Leo", 0]),
  },
};

export const EightPlayers: Story = {
  args: {
    players: players(
      ["Nina", 52],
      ["Bia", 41],
      ["Maria Eduarda Albuquerque", 38],
      ["Rui", 33],
      ["Leo", 27],
      ["Davi", 19],
      ["Teca", 12],
      ["Gui", 0],
    ),
  },
};

/** The title wraps to two lines and the row still fits. */
export const EightWayTie: Story = {
  args: {
    players: players(
      ["Nina", 30],
      ["Bia", 30],
      ["Maria Eduarda Albuquerque", 30],
      ["Rui", 30],
      ["Leo", 30],
      ["Davi", 30],
      ["Teca", 30],
      ["Gui", 30],
    ),
  },
};
