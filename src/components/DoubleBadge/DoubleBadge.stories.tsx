import type { Meta, StoryObj } from "@storybook/react-vite";

import { DoubleBadge } from "./DoubleBadge";

const meta = {
  title: "Components/DoubleBadge",
  component: DoubleBadge,
  args: { times: 2, size: "stage" },
  render: (args) => (
    <div className="flex gap-6 texture-stone p-8">
      {[2, 4, 8].map((times) => (
        <DoubleBadge key={times} {...args} times={times} />
      ))}
    </div>
  ),
} satisfies Meta<typeof DoubleBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

/** ×2, ×4 and ×8 on the TV. */
export const Stage: Story = {};

/** The same on the host panel. */
export const Panel: Story = { args: { size: "panel" } };
