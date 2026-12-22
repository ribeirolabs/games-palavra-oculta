import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import type { GameState } from "../../../engine/types";
import { shopping, useShopClock } from "../../../fixtures/wire-shop";
import { TvScreen } from "../TvScreen";

function Show({ state }: { state: GameState }) {
  return <TvScreen state={useShopClock(state)} />;
}

const meta = {
  title: "Screens/TV/Shop",
  component: Show,
  parameters: { layout: "fullscreen" },
  args: { state: shopping() },
} satisfies Meta<typeof Show>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nina's options, hand and ring, for the room to read. Her face-down Shield never says what it is. */
export const Main: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/quer comprar uma carta/)).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
    await expect(document.body.innerHTML).not.toMatch(/shield|escudo/i);
  },
};
