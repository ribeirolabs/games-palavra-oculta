import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";

import type { CardId } from "../../../engine/types";
import type { DoubleSetup } from "../../../fixtures/anim-double";
import { realBet, realHand } from "../../../fixtures/anim-double";
import { DoubleGame } from "../../../fixtures/DoubleGame";
import { t } from "../../../i18n";

/** "aeroporto" with only A and T called: 7 of 9 hidden. */
const open: DoubleSetup = {
  doubles: 0,
  betSlot: 0,
  called: "at",
  hand: ["x-ray", "shield"],
};
/** With the O too: 4 of 9. */
const closed: DoubleSetup = { ...open, called: "ato" };
const full: CardId[] = ["remove-3-letters", "shield", "second-chance"];

const meta = {
  title: "Screens/Single/BetWaiting",
  component: DoubleGame,
  parameters: { layout: "fullscreen" },
  args: { setup: open, actions: [], single: true },
} satisfies Meta<typeof DoubleGame>;

export default meta;
type Story = StoryObj<typeof meta>;

/** "Palavra vale". */
const worth = (root: HTMLElement) =>
  within(root).getByText(new RegExp(`^${t("ui-round-info.worth")}`));

/** Tudo ou nada stays lifted, and the word is worth three times. */
export const Waiting: Story = {
  play: async ({ canvasElement }) => {
    await expect(realBet(canvasElement)).toBeVisible();
    await expect(worth(canvasElement)).toHaveTextContent(/ 42$/);
  },
};

/** Half of the word is open: almost in its place, grey, and the normal value. */
export const Closed: Story = {
  args: { setup: closed },
  play: async ({ canvasElement }) => {
    await expect(getComputedStyle(realBet(canvasElement)!).filter).toBe(
      "brightness(0.7) saturate(0.3)",
    );
    await expect(worth(canvasElement)).toHaveTextContent(/ 8$/);
  },
};

/** The icon beside "Palavra vale". */
const icon = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-part="icon-bet"]')!;

/** Its details: Jogar is there but never works, with no reason beside it. */
const opensFrom =
  (target: (root: HTMLElement) => HTMLElement): Story["play"] =>
  async ({ canvas, canvasElement }) => {
    await userEvent.click(target(canvasElement));
    await expect(
      canvas.getByRole("button", { name: t("ui-admin-turn-controls.play") }),
    ).toBeDisabled();
    await expect(
      canvasElement.querySelector('[data-part="closed-reason"]'),
    ).toBeNull();
  };
const opens = opensFrom((root) =>
  within(realHand(root) as HTMLElement).getByRole("button", {
    name: t("i18n-cards.all-or-nothing.name"),
  }),
);
export const Details: Story = { play: opens };
export const DetailsClosed: Story = { args: { setup: closed }, play: opens };
/** The icon opens them too. */
export const DetailsFromIcon: Story = { play: opensFrom(icon) };
export const DetailsFromIconClosed: Story = {
  args: { setup: closed },
  play: opensFrom(icon),
};

/** "Chute": it stays lit, and the held cards darken. Its icon does nothing. */
export const Typing: Story = {
  play: async ({ canvasElement }) => {
    await expect(icon(canvasElement).tagName).toBe("BUTTON");
    await userEvent.keyboard("{Enter}");
    const bet = realBet(canvasElement)!;
    const { x, y, width, height } = bet.getBoundingClientRect();
    await expect(
      bet.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
    ).toBe(true);
    await expect(icon(canvasElement).tagName).toBe("SPAN");
  },
};

/** Both lifted, each in its own place and with its badge. */
export const BesideDouble: Story = {
  args: { setup: { ...open, doubles: 1, doubleSlot: 2, hand: ["x-ray"] } },
  play: async ({ canvas, canvasElement }) => {
    await expect(worth(canvasElement)).toHaveTextContent(/ 84$/);
    await expect(canvas.getAllByText("×2")).toHaveLength(1);
    await expect(canvas.getAllByText("×3")).toHaveLength(1);
  },
};
export const FivePlaces: Story = {
  args: {
    setup: { ...open, betSlot: 1, doubles: 1, doubleSlot: 3, hand: full },
  },
};
export const FivePlacesClosed: Story = {
  args: {
    setup: { ...closed, betSlot: 1, doubles: 1, doubleSlot: 3, hand: full },
  },
};
