import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { defenses } from "../../../engine/deck";
import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type { CardId, GameState, HeldCard } from "../../../engine/types";
import { makePlayer, makeRound, makeState } from "../../../fixtures";
import { davisPressure } from "../../../fixtures/card-pressure-anytime";
import { t } from "../../../i18n";
import { TvScreen } from "../TvScreen";

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

/** Nina's turn, holding `card`. Davi holds a face-down Shield, Leo is cursed, Rui is out. */
const turnWith = (card: CardId) =>
  makeState({
    players: [
      makePlayer("nina", { name: "Nina", score: 8, hand: [up(card)] }),
      makePlayer("davi", {
        name: "Davi",
        score: 4,
        hand: [down("shield"), up("double")],
      }),
      makePlayer("leo", { name: "Leo", score: 2 }),
      makePlayer("bia", { name: "Bia", score: 6, hand: [up("x-ray")] }),
      makePlayer("rui", { name: "Rui", score: 3, out: true }),
    ],
    round: makeRound({
      revealed: [0, 1, 2, 4, 5, 9, 12],
      called: ["P", "A", "O", "D", "E"],
      startingPlayer: "nina",
    }),
    turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    effects: [
      {
        id: 1,
        card: "curse",
        from: "bia",
        on: "leo",
        sinceRound: 1,
        spent: false,
      },
    ],
    nextId: 10,
  });

/** Nina plays `card`. */
const aiming = (card: CardId): GameState =>
  reduce(turnWith(card), {
    type: "playCard",
    player: "nina",
    card,
    now: Date.now(),
    seed: 1,
  });

const meta = {
  title: "Screens/TV/Target",
  component: TvScreen,
  parameters: { layout: "fullscreen" },
  args: { state: aiming("block") },
} satisfies Meta<typeof TvScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** tv-attack, top frame: the list is only for viewing, and Davi's Shield stays hidden. */
export const ViewOnly: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Quem?")).toBeVisible();
    await expect(canvas.queryByRole("button", { name: /Atacar/ })).toBeNull();
    await expect(canvas.queryByText("Cancelar")).toBeNull();
    for (const id of defenses) {
      const name = t(`i18n-cards.${id}.name`);
      await expect(canvasElement.innerHTML).not.toContain(`"${id}"`);
      await expect(canvas.queryByText(name)).toBeNull();
      await expect(canvas.queryByLabelText(name)).toBeNull();
    }
    // Read-only: the attack card doesn't open its details either.
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

/** Rui can't be picked for Toll, but the TV has no "Não pode ser alvo": it only reads the public view. */
export const TollOutPlayer: Story = {
  args: { state: aiming("toll") },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText("Não pode ser alvo")).toBeNull();
    await expect(canvas.getByText("Fora da rodada")).toBeVisible();
  },
};

/** Davi's Pressure on Nina's turn: she is listed, he isn't. Her time is stopped, though the TV shows no timer here. */
export const OutOfTurn: Story = {
  args: {
    state: davisPressure(
      startTimer(
        turnWith("block"),
        "turnTimer",
        { kind: "turn", owner: "nina", durationMs: 60_000 },
        -22_000,
      ),
      0,
    ),
  },
  play: async ({ canvasElement, args }) => {
    const list = within(
      within(canvasElement).getByRole("region", { name: "Escolha do alvo" }),
    );
    await expect(list.getByText("Nina")).toBeVisible();
    // Only as the attacker in the headline
    await expect(list.getAllByText("Davi")).toHaveLength(1);
    await expect(args.state?.turnTimer?.endsAt).toBeNull();
  },
};
