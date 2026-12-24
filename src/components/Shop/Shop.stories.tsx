import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { config } from "../../engine/config";
import type { HeldCard, Player, PublicTimer } from "../../engine/types";
import { publicView } from "../../engine/view";
import { makePlayer, makeState } from "../../fixtures";
import { t } from "../../i18n";
import { Shop, ShopBought } from "./Shop";

const now = 0;

/** The 15-second shop timer with `left` seconds to go, read at `now = 0`. */
function timer(left: number): PublicTimer {
  return {
    id: "1",
    kind: "shop",
    owner: null,
    durationMs: 15_000,
    endsAt: left * 1000,
    remainingMs: left * 1000,
  };
}

const up = (card: HeldCard["card"], roundsLeft: number | null = null) => ({
  card,
  faceUp: true,
  roundsLeft,
});
const defense = (card: HeldCard["card"]) => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

/** The buyer as the TV sees them, so a face-down defense is masked. */
function buyer(overrides: Partial<Player>) {
  const player = makePlayer("p", overrides);
  return publicView(makeState({ players: [player] })).players[0]!;
}

const nina = buyer({
  name: "Nina",
  score: 17,
  hand: [up("block"), up("double")],
});
const ninaFull = buyer({
  name: "Nina",
  score: 17,
  hand: [up("block"), up("x-ray"), defense("reverse")],
});

const meta = {
  title: "Components/Shop",
  component: Shop,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="h-270 w-480 texture-stone">
        <Story />
      </div>
    ),
  ],
  args: {
    player: nina,
    prices: { ...config.shopPrices },
    option: null,
    timer: timer(12),
    now,
    onChoose: fn(),
    onDiscard: fn(),
    onBack: fn(),
    onSkip: fn(),
    onOpenCard: fn(),
  },
} satisfies Meta<typeof Shop>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Main: Story = {};

export const CantAfford: Story = {
  args: {
    player: buyer({
      name: "Davi",
      score: 6,
      hand: [defense("shield"), up("curse")],
    }),
    timer: timer(4),
  },
};

export const NothingAffordable: Story = {
  args: { player: buyer({ name: "Rui", score: 1, hand: [up("pressure")] }) },
};

const defenseIds = ["shield", "reverse", "deflect", "capture"];

/** Below every price: the header says so, every card reads "Falta N", and there is no clock. */
export const BrokeTurn: Story = {
  args: {
    player: buyer({ name: "Davi", score: 1, hand: [up("pressure")] }),
    timer: null,
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("timer")).toBeNull();
    await expect(canvas.getAllByText(/^Falta /)).toHaveLength(4);
  },
};

export const FullHandStep1: Story = {
  args: { player: ninaFull },
  play: async ({ canvasElement }) => {
    for (const id of defenseIds) {
      await expect(canvasElement.innerHTML).not.toContain(id);
    }
  },
};

export const FullHandStep2: Story = {
  args: { player: ninaFull, option: "uncommon", timer: timer(9) },
};

export const EmptyHand: Story = {
  args: { player: buyer({ name: "Bia", score: 9 }) },
};

export const ChangedPrices: Story = {
  args: { prices: { defense: 3, common: 3, uncommon: 5, rare: 9 } },
};

export const LongName: Story = {
  args: {
    player: buyer({
      name: "Maria Eduarda Albuquerque",
      score: 12,
      hand: [up("toll", 2)],
    }),
  },
};

/** The TV: no handlers, so nothing is a button and there is no Voltar. */
export const ReadOnly: Story = {
  args: {
    player: ninaFull,
    option: "uncommon",
    onChoose: undefined,
    onDiscard: undefined,
    onBack: undefined,
    onSkip: undefined,
    onOpenCard: undefined,
  },
  play: async ({ canvas }) => {
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
  },
};

export const Clicks: Story = {
  args: {
    player: buyer({
      name: "Davi",
      score: 6,
      hand: [up("block"), up("x-ray"), defense("reverse")],
    }),
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(
      canvas.queryByRole("button", {
        name: t("ui-shop.buy", { option: t("i18n-cards.rarity.rare") }),
      }),
    ).toBeNull();
    await userEvent.click(
      canvas.getByRole("button", {
        name: t("ui-shop.buy", { option: t("i18n-cards.rarity.uncommon") }),
      }),
    );
    await expect(args.onChoose).toHaveBeenCalledOnce();
    await expect(args.onChoose).toHaveBeenCalledWith("uncommon");
    await userEvent.click(
      canvas.getByRole("button", { name: t("ui-shop.skip") }),
    );
    await expect(args.onSkip).toHaveBeenCalledOnce();
  },
};

export const DiscardClicks: Story = {
  args: { player: ninaFull, option: "uncommon" },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.queryByRole("button", { name: /^Comprar/ })).toBeNull();
    await userEvent.click(
      canvas.getByRole("button", {
        name: t("ui-shop.discard", { card: t("i18n-cards.x-ray.name") }),
      }),
    );
    await expect(args.onDiscard).toHaveBeenCalledOnce();
    await expect(args.onDiscard).toHaveBeenCalledWith(1);
    await userEvent.click(
      canvas.getByRole("button", { name: t("ui-shop.back") }),
    );
    await expect(args.onBack).toHaveBeenCalledOnce();
  },
};

/** The purchase waits: the new card in the hand, and Continuar in Pular's place. */
export const Waiting: Story = {
  args: {
    player: buyer({
      name: "Nina",
      score: 13,
      hand: [up("block"), up("x-ray")],
    }),
    bought: "uncommon",
    timer: null,
  },
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByText("Nina comprou uma Incomum")).toBeVisible();
    const buttons = canvas.getAllByRole("button", { name: /^(?!Ver)/ });
    await expect(
      canvas.queryByRole("button", { name: t("ui-shop.skip") }),
    ).toBeNull();
    await expect(buttons.at(-1)).toHaveTextContent(
      t("shop-leave-rules.continue"),
    );
    await userEvent.click(buttons.at(-1)!);
    await expect(args.onSkip).toHaveBeenCalledOnce();
  },
};

/** A full hand and a long name: nothing is cut. */
export const WaitingFullHandLongName: Story = {
  args: {
    player: buyer({
      name: "Maria Eduarda Albuquerque",
      score: 1,
      hand: [up("block"), up("x-ray"), defense("reverse")],
    }),
    bought: "defense",
    timer: null,
  },
};

export const Bought: Story = {
  render: () => (
    <ShopBought
      playerName="Nina"
      option="uncommon"
      card={{ faceDown: false, card: "x-ray", roundsLeft: null }}
      score={13}
      price={4}
      nextRound={4}
    />
  ),
};

export const BoughtRare: Story = {
  render: () => (
    <ShopBought
      playerName="Nina"
      option="rare"
      card={{
        faceDown: false,
        card: "toll",
        roundsLeft: config.rareExpiryRounds,
      }}
      score={10}
      price={7}
      nextRound={4}
    />
  ),
};

export const BoughtDefense: Story = {
  render: () => (
    <ShopBought
      playerName="Nina"
      option="defense"
      card={{ faceDown: true }}
      score={15}
      price={2}
      nextRound={4}
    />
  ),
  play: async ({ canvasElement }) => {
    for (const id of defenseIds) {
      await expect(canvasElement.innerHTML).not.toContain(id);
    }
  },
};
