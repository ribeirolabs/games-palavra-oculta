import type { Meta, StoryObj } from "@storybook/react-vite";

import { StreakTray } from "./StreakTray";

const meta = {
  title: "Components/StreakTray",
  component: StreakTray,
  args: { streak: 0, length: 3, size: "tv" },
  decorators: [
    (Story, { args }) => (
      <div
        className={
          args.size === "compact"
            ? "texture-panel p-6"
            : "flex gap-6 texture-wood p-8"
        }
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StreakTray>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ZeroOfThree: Story = {};

export const OneOfThree: Story = { args: { streak: 1 } };

export const TwoOfThree: Story = { args: { streak: 2 } };

export const FourOfFive: Story = { args: { streak: 4, length: 5 } };

export const Lengths: Story = {
  render: () => (
    <>
      <StreakTray streak={0} length={3} />
      <StreakTray streak={0} length={4} />
      <StreakTray streak={0} length={5} />
    </>
  ),
};

export const Compact: Story = {
  args: { size: "compact" },
  render: () => (
    <div className="flex flex-col gap-4">
      <StreakTray streak={0} length={3} size="compact" />
      <StreakTray streak={1} length={3} size="compact" />
      <StreakTray streak={4} length={5} size="compact" />
      <div className="flex w-[43px]">
        <StreakTray streak={4} length={5} size="compact" />
      </div>
    </div>
  ),
};
