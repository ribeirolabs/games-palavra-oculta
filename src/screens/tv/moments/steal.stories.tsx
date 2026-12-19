import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { defenses } from "../../../engine/deck";
import { stealing } from "../../../fixtures/wire-card-steal";
import { t } from "../../../i18n";
import { TvScreen } from "../TvScreen";

const meta = {
  title: "Screens/TV/Steal",
  component: TvScreen,
  parameters: { layout: "fullscreen" },
  args: { state: stealing({ path: "take" }, "split", Date.now()) },
} satisfies Meta<typeof TvScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Davi's hand is only for viewing, and nobody's face-down defense is named. */
export const ViewOnly: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("region", { name: "Escolha da carta roubada" }),
    ).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
    await expect(canvas.queryByText("Cancelar")).toBeNull();
    await expect(canvas.queryByText(/já tem/)).toBeNull();
    for (const id of defenses) {
      const name = t(`i18n-cards.${id}.name`);
      await expect(canvasElement.innerHTML).not.toContain(`"${id}"`);
      await expect(canvas.queryByText(name)).toBeNull();
      await expect(canvas.queryByLabelText(name)).toBeNull();
    }
  },
};
