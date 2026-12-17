import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type ComponentProps } from "react";
import { fn } from "storybook/test";

import { StartupIntro } from "./anim-startup";

// Developer text, not game text.

function Replay({
  width,
  height,
  ...props
}: ComponentProps<typeof StartupIntro> & { width: number; height: number }) {
  const [run, setRun] = useState(0);
  return (
    <div>
      <button type="button" onClick={() => setRun(run + 1)}>
        Replay
      </button>
      <div style={{ width, height }}>
        <StartupIntro key={run} {...props} />
      </div>
    </div>
  );
}

const meta = {
  title: "Animations/Startup",
  component: Replay,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Replay>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Tv: Story = {
  args: { mode: "tv", width: 1920, height: 1080 },
};

export const Notebook: Story = {
  args: { mode: "notebook", onPlay: fn(), width: 1440, height: 900 },
};

/** The frame scales down with its moves. */
export const SmallNotebook: Story = {
  args: { mode: "notebook", onPlay: fn(), width: 1280, height: 720 },
};
