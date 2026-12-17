import type { Meta, StoryObj } from "@storybook/react-vite";

import { RoundInfo } from "./RoundInfo";

const meta = {
  title: "Components/RoundInfo",
  component: RoundInfo,
  decorators: [
    (Story) => (
      <div className="w-[1720px] py-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RoundInfo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Points: Story = {
  args: {
    hint: "Lugar",
    round: 3,
    gameEnd: { kind: "points", target: 50 },
    worth: 8,
  },
};

export const Rounds: Story = {
  args: {
    hint: "Comida",
    round: 3,
    gameEnd: { kind: "rounds", rounds: 10 },
    worth: 12,
  },
};

export const Endless: Story = {
  args: { hint: "Animal", round: 14, gameEnd: { kind: "endless" }, worth: 6 },
};

export const HintOff: Story = {
  args: { ...Points.args, hint: null },
};

export const LongHint: Story = {
  args: {
    hint: "Expressão brasileira",
    round: 10,
    gameEnd: { kind: "rounds", rounds: 10 },
    worth: 22,
  },
};

export const BigNumbers: Story = {
  args: {
    hint: "Lugar",
    round: 27,
    gameEnd: { kind: "points", target: 200 },
    worth: 40,
  },
};
