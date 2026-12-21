import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { StartupScreen } from "./StartupScreen";

const meta = {
  title: "Screens/Startup",
  component: StartupScreen,
  parameters: { layout: "fullscreen" },
  args: { dispatch: fn() },
} satisfies Meta<typeof StartupScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

const press = () =>
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));

/** A key during the intro jumps to its end; the next one opens the lobby. */
export const SkipIntro: Story = {
  play: async ({ args, canvasElement }) => {
    // The intro's: the idle loops never end
    const running = () =>
      canvasElement
        .getAnimations({ subtree: true })
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity);
    const action = canvasElement.querySelector<HTMLElement>(
      '[data-part="action"]',
    );
    // Needs motion: under prefers-reduced-motion there is no intro to skip
    await expect(running().length).toBeGreaterThan(0);
    await expect(action?.inert).toBe(true);

    press();
    await expect(running()).toHaveLength(0);
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expect(action?.inert).toBe(false);

    press();
    await expect(args.dispatch).toHaveBeenCalledWith({ type: "openLobby" });
  },
};
