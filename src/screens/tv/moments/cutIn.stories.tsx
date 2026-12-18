import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type {
  ActionInput,
  CardId,
  GameState,
  HeldCard,
} from "../../../engine/types";
import { makePlayer, makeRound, makeState } from "../../../fixtures";
import { TvScreen } from "../TvScreen";

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const down = (card: CardId = "shield"): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

/** Nina's turn before her first letter; Davi holds Cut In and a face-down Shield. */
const game = makeState({
  players: [
    makePlayer("bia", { name: "Bia", score: 14, hand: [down(), up("double")] }),
    makePlayer("leo", { name: "Leo", score: 9, hand: [up("card-steal")] }),
    makePlayer("nina", {
      name: "Nina",
      score: 17,
      hand: [up("block"), up("x-ray"), down()],
    }),
    makePlayer("davi", {
      name: "Davi",
      score: 6,
      hand: [up("cut-in"), down()],
    }),
    makePlayer("rui", { name: "Rui", score: 12 }),
  ],
  round: makeRound({
    word: "aeroporto",
    category: "places",
    called: ["A"],
    revealed: [0],
    prizePosition: 7,
    startingPlayer: "bia",
  }),
  turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
  roundNumber: 3,
  nextId: 10,
});

/** Starts Nina's clock at 58 s when the story opens, then applies `then`. */
function Live({ then }: { then: ActionInput[] }) {
  const [live] = useState(() => {
    const now = Date.now();
    const started = startTimer(
      game,
      "turnTimer",
      { kind: "turn", owner: "nina", durationMs: 60_000 },
      now - 2_000,
    );
    return then.reduce(
      (s: GameState, action) => reduce(s, { ...action, now, seed: 1 }),
      started,
    );
  });
  return <TvScreen state={live} />;
}

const meta = {
  title: "Screens/TV/CutIn",
  component: Live,
  parameters: { layout: "fullscreen" },
  args: { then: [] },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

/** tv-cut-in-guessing: Davi guesses, Nina's clock stopped. Nothing names his face-down card. */
export const Guess: Story = {
  args: { then: [{ type: "playCard", player: "davi", card: "cut-in" }] },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("status", {
        name: "Davi está chutando",
      }),
    ).toBeVisible();
    await expect(canvasElement.innerHTML).not.toContain("Escudo");
  },
};

/** The offer never shows on the TV. */
export const Offer: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText("Fura-fila")).toBeNull();
    await expect(within(canvasElement).queryByRole("status")).toBeNull();
  },
};
