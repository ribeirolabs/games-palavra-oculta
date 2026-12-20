import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import { defenses } from "../../../engine/deck";
import { reduce } from "../../../engine/reduce";
import {
  davi,
  daviDefense,
  heldCards,
  seven,
  three,
} from "../../../fixtures/fix-last-place-card-wait";
import { TvScreen } from "../TvScreen";

const meta = {
  title: "Screens/TV/LastPlaceCards",
  component: TvScreen,
  parameters: { layout: "fullscreen" },
  args: { state: heldCards([davi], "split") },
} satisfies Meta<typeof TvScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Over the results, as after a reload: no reveal, and nothing to click. */
export const Held: Story = {
  play: async ({ canvas }) => {
    const region = canvas.getByRole("region", {
      name: "Davi ganhou uma carta",
    });
    await expect(region).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

export const Tie: Story = { args: { state: heldCards(three, "split") } };
export const SevenTied: Story = { args: { state: heldCards(seven, "split") } };

/** After an undo of Continuar: no events, so nothing plays. */
export const AfterUndo: Story = {
  args: { state: heldCards(three, "split", { events: [] }) },
};

export const PausedByHost: Story = {
  args: { state: heldCards([davi], "split", { pauseReasons: ["manual"] }) },
};

/** A defense's details, over the cards, name no defense. */
export const FaceDownDetails: Story = {
  args: {
    state: reduce(heldCards([daviDefense], "split"), {
      type: "openCardDetails",
      details: { kind: "hand", owner: "davi", index: 0 },
      now: 0,
      seed: 0,
    }),
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText("Carta de Davi")).toBeVisible();
    for (const id of defenses)
      await expect(canvasElement.innerHTML).not.toContain(`"${id}"`);
  },
};
export const Wide2560: Story = {
  ...Tie,
  globals: { viewport: { value: "2560x1080", isRotated: false } },
};
export const Tall1024x768: Story = {
  ...SevenTied,
  globals: { viewport: { value: "1024x768", isRotated: false } },
};
