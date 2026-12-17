import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { toHeldCard } from "../../engine/hand";
import type { CardId, CardSource } from "../../engine/types";
import { publicView } from "../../engine/view";
import { makePlayer, makeState } from "../../fixtures";
import { IncomingCard, type IncomingCardProps } from "./IncomingCard";

/** Hand and earned card go through `publicView`, so face-down defenses are masked by the engine. */
function scene(
  name: string,
  hand: CardId[],
  card: CardId,
  source: CardSource,
): Pick<IncomingCardProps, "playerName" | "card" | "source" | "hand"> {
  const view = publicView(
    makeState({
      players: [makePlayer("p1", { name, hand: hand.map(toHeldCard) })],
      turn: { player: "p1", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
      pendingCards: [{ id: 1, player: "p1", card, source }],
    }),
  );
  const [pending] = view.pendingCards;
  return {
    playerName: name,
    card: pending!.card,
    source: pending!.source,
    hand: view.players[0]!.hand,
  };
}

const fullHand: CardId[] = ["block", "x-ray", "shield"];

const meta = {
  title: "Components/IncomingCard",
  component: IncomingCard,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="h-[1080px] w-[1920px] texture-stone">
        <Story />
      </div>
    ),
  ],
  args: { ...scene("Nina", [], "x-ray", "streak"), step: "reveal" },
} satisfies Meta<typeof IncomingCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const EarnedCard: Story = {};

export const PrizeCard: Story = {
  args: scene("Nina", [], "double", "prize"),
};

export const LastPlaceCard: Story = {
  args: scene("Rui", [], "block", "lastPlace"),
};

/** All or Nothing comes in with its three round pips. */
export const RareCard: Story = {
  args: scene("Nina", [], "all-or-nothing", "streak"),
};

/** The defense back and the two "Ninguém sabe" lines; the DOM has no defense id. */
export const FaceDownDefense: Story = {
  args: scene("Rui", [], "reverse", "lastPlace"),
};

export const FullHand: Story = {
  args: {
    ...scene("Nina", fullHand, "double", "streak"),
    step: "choose",
    onDiscard: fn(),
    onOpenCard: fn(),
  },
};

export const FullHandFaceDownIncoming: Story = {
  args: {
    ...scene("Nina", ["block", "x-ray", "double"], "deflect", "lastPlace"),
    step: "choose",
    onDiscard: fn(),
    onOpenCard: fn(),
  },
};

/** The TV: no `onDiscard`, so the marks are decoration. */
export const FullHandReadOnly: Story = {
  args: { ...scene("Nina", fullHand, "double", "streak"), step: "choose" },
};

export const LongName: Story = {
  args: {
    ...scene("Maria Eduarda Albuquerque", fullHand, "double", "prize"),
    step: "choose",
    onDiscard: fn(),
  },
};

export const LongNameReveal: Story = {
  args: scene("Maria Eduarda Albuquerque", [], "capture", "lastPlace"),
};

/** Marks discard, cards open details: two separate targets. */
export const Clicks: Story = {
  args: {
    ...scene("Nina", fullHand, "double", "streak"),
    step: "choose",
    onDiscard: fn(),
    onOpenCard: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Recusar a carta nova" }),
    );
    await expect(args.onDiscard).toHaveBeenLastCalledWith("new");
    await userEvent.click(
      canvas.getByRole("button", { name: "Tirar Raio-X da mão" }),
    );
    await expect(args.onDiscard).toHaveBeenLastCalledWith(1);
    await userEvent.click(canvas.getByRole("button", { name: "Dobro" }));
    await expect(args.onOpenCard).toHaveBeenLastCalledWith("new");
    await expect(args.onDiscard).toHaveBeenCalledTimes(2);
  },
};
