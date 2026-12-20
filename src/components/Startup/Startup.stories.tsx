import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { fn } from "storybook/test";

import { Startup } from "./Startup";

function box(width: number, height: number) {
  return (Story: () => ReactNode) => (
    <div style={{ width, height }}>
      <Story />
    </div>
  );
}

const meta = {
  title: "Components/Startup",
  component: Startup,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Startup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Notebook: Story = {
  args: { mode: "notebook", onPlay: fn() },
  decorators: [box(1440, 900)],
};

export const Tv: Story = {
  args: { mode: "tv" },
  decorators: [box(1920, 1080)],
};

/** The frame scales down and the button stays on screen. */
export const SmallNotebook: Story = {
  args: { mode: "notebook", onPlay: fn() },
  decorators: [box(1280, 720)],
};

/** The frame widens to fill the window; past 2.4:1, stone bands. */
export const WideWindow: Story = {
  args: { mode: "tv" },
  decorators: [box(2560, 1080)],
};
