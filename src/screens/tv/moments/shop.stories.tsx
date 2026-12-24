import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import type { GameState } from "../../../engine/types";
import {
  boughtBy,
  clockAtZero,
  down,
  notice,
  shopping,
  up,
  useShopClock,
} from "../../../fixtures/wire-shop";
import { t } from "../../../i18n";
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

/** The clock ran out: the room still sees Nina's options, and the clock's 0. */
export const AtZero: Story = {
  args: { state: shopping({}, { countdown: clockAtZero }) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/quer comprar uma carta/)).toBeVisible();
    await expect(canvas.getByRole("timer")).toHaveTextContent("0");
  },
};

/** Nina bought a defense: it waits in her hand, face down, with nothing to click. */
export const Bought: Story = {
  args: {
    state: boughtBy("defense", { hand: [up("block"), down("shield")] }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Nina comprou uma Defesa")).toBeVisible();
    await expect(
      canvas.getByText(t("shop-leave-rules.continue")),
    ).toBeVisible();
    await expect(canvas.getByText(/pontos suficientes/)).not.toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
    await expect(document.body.innerHTML).not.toMatch(/shield|escudo/i);
  },
};

/** Nobody can pay: the resting notice, drawn from the view alone, once, and nothing to click. */
export const Notice: Story = {
  args: { state: notice() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText(/quer comprar uma carta/)).toBeNull();
    await expect(
      canvas.getAllByText(t("shop-leave-rules.nobodyCanBuy")),
    ).toHaveLength(1);
    await expect(
      canvas.getByText(t("shop-leave-rules.roundStarts")),
    ).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};
