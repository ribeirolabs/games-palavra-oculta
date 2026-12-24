import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, within } from "storybook/test";

import type { DefenseCardId } from "../../../engine/types";
import { reacting, type ReactionSetup } from "../../../fixtures/wire-reaction";
import { t } from "../../../i18n";
import { TvScreen } from "../TvScreen";

/** Built at the first render, so the countdown runs from now. */
function Fresh({ setup }: { setup: ReactionSetup }) {
  const [state] = useState(() => reacting(setup, "split", Date.now()));
  return <TvScreen state={state} />;
}

const meta = {
  title: "Screens/TV/Reaction",
  component: Fresh,
  parameters: { layout: "fullscreen" },
  args: { setup: { path: "countdown" } },
} satisfies Meta<typeof Fresh>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nothing to click, and no trace of a defense that is still face down. */
async function readOnly(
  canvasElement: HTMLElement,
  ...faceDown: DefenseCardId[]
) {
  await expect(within(canvasElement).queryByRole("button")).toBeNull();
  for (const id of faceDown) {
    await expect(canvasElement.innerHTML).not.toContain(`"${id}"`);
    await expect(canvasElement.innerHTML).not.toContain(
      t(`i18n-cards.${id}.name`),
    );
  }
}

/** tv-attack, "vai se defender?": the attack turns Davi's two defenses up. Leo's Reverse stays down. */
export const Countdown: Story = {
  play: async ({ canvasElement }) => {
    const region = within(
      within(canvasElement).getByRole("region", { name: "Contagem da defesa" }),
    );
    await expect(region.getByText("ataca")).toBeVisible();
    await expect(region.getByText("vai se defender?")).toBeVisible();
    await expect(region.getByText("Desvio")).toBeVisible();
    await expect(region.getByText("Escudo")).toBeVisible();
    await expect(region.getByText("45")).toBeVisible();
    await readOnly(canvasElement, "reverse");
  },
};

/** Opened while Davi's two cards turn up: no trace of either before its turn. */
export const Revealing: Story = {
  args: { setup: { path: "countdown", sinceMs: 600 } },
  play: async ({ canvasElement }) => {
    await readOnly(canvasElement, "deflect", "shield", "reverse");
    const region = within(
      within(canvasElement).getByRole("region", { name: "Contagem da defesa" }),
    );
    await expect(region.queryByRole("timer")).toBeNull();
    await expect(region.queryByText("vai se defender?")).toBeNull();
    await expect(
      await region.findByRole("timer", undefined, { timeout: 4_000 }),
    ).toBeVisible();
    await expect(region.getByText("Desvio")).toBeVisible();
    await expect(region.getByText("Escudo")).toBeVisible();
  },
};

/** tv-attack, "Reverso: o ataque volta": the third countdown, with the Reverse beside the attack. */
export const Chained: Story = {
  args: { setup: { path: "reversed" } },
  play: async ({ canvasElement }) => {
    const region = within(
      within(canvasElement).getByRole("region", { name: "Contagem da defesa" }),
    );
    await expect(region.getByText("Leo")).toBeVisible();
    await expect(region.getByText("devolveu!")).toBeVisible();
    await expect(region.getByText("Davi")).toBeVisible();
    await expect(region.getByText("Reverso")).toBeVisible();
    await expect(region.getByText("Escudo")).toBeVisible();
    await readOnly(canvasElement);
  },
};

/** tv-attack, top frame, for a Deflect: the list is only for viewing. */
export const DeflectPick: Story = {
  args: { setup: { path: "pick" } },
  play: async ({ canvasElement }) => {
    const region = within(
      within(canvasElement).getByRole("region", { name: "Escolha do alvo" }),
    );
    await expect(region.getByText("desvia")).toBeVisible();
    await expect(region.getByText("Quem?")).toBeVisible();
    await expect(region.getByText("Nina")).toBeVisible();
    await expect(region.queryByText("Cancelar")).toBeNull();
    await readOnly(canvasElement, "reverse");
  },
};
