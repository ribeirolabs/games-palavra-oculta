import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { AdminHeader } from "./AdminHeader";

const meta = {
  title: "Components/AdminHeader",
  component: AdminHeader,
  decorators: [
    (Story, { parameters }) => (
      <div
        style={{ width: (parameters.boxWidth as number | undefined) ?? 1440 }}
      >
        <Story />
      </div>
    ),
  ],
  args: {
    roundNumber: 3,
    gameEnd: { kind: "points", target: 50 },
    tvConnected: true,
    onOpenTv: fn(),
    onOpenMenu: fn(),
  },
} satisfies Meta<typeof AdminHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Connected: Story = {};

export const NotConnected: Story = { args: { tvConnected: false } };

export const Rounds: Story = {
  args: { gameEnd: { kind: "rounds", rounds: 10 } },
};

export const Endless: Story = {
  args: { roundNumber: 12, gameEnd: { kind: "endless" } },
};

export const Narrow: Story = {
  args: NotConnected.args,
  parameters: { boxWidth: 1024 },
};

/** Too narrow for one line: it wraps. */
export const Wraps: Story = {
  args: NotConnected.args,
  parameters: { boxWidth: 360 },
};

/** Before round 1, on the words page: the game's length, and no Partida. */
export const BeforeRoundOne: Story = {
  args: {
    roundNumber: 0,
    gameEnd: { kind: "rounds", rounds: 10 },
    onOpenMenu: undefined,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("10 rodadas")).toBeInTheDocument();
    await expect(
      canvas.getByRole("button", { name: /Partida/ }),
    ).toBeDisabled();
  },
};

export const BeforeOneRound: Story = {
  args: { ...BeforeRoundOne.args, gameEnd: { kind: "rounds", rounds: 1 } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("1 rodada")).toBeInTheDocument();
  },
};

export const BeforeRoundOnePoints: Story = {
  args: { ...BeforeRoundOne.args, gameEnd: { kind: "points", target: 50 } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Meta: 50 pontos")).toBeInTheDocument();
    await expect(canvas.queryByText(/Rodada/)).toBeNull();
  },
};

export const BeforeRoundOneEndless: Story = {
  args: { ...BeforeRoundOne.args, gameEnd: { kind: "endless" } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/Rodada|rodada|Meta/)).toBeNull();
  },
};

/** Past 1440 px the content stays centered, over the page under it. */
export const Wide: Story = { parameters: { boxWidth: 2560 } };
