import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, within } from "storybook/test";

import { defenses } from "../../../engine/deck";
import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type { CardId, GameState, HeldCard } from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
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

/** Nina, holding Second Chance and a face-down Shield, misses with 45 s left. */
function missed(now: number): GameState {
  const turn = startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode: "split" },
      players: [
        makePlayer("bia", { name: "Bia", score: 14, hand: [up("double")] }),
        makePlayer("leo", { name: "Leo", score: 9 }),
        makePlayer("nina", {
          name: "Nina",
          score: 17,
          roundPoints: 4,
          streak: 1,
          hand: [up("x-ray"), up("second-chance"), down("shield")],
        }),
        makePlayer("davi", { name: "Davi", score: 6, hand: [up("curse")] }),
      ],
      round: makeRound({
        word: "aeroporto",
        category: "places",
        revealed: [0, 3, 5, 7, 8],
        called: ["A", "O", "T"],
        prizePosition: 7,
        startingPlayer: "bia",
      }),
      roundNumber: 3,
      turn: { player: "nina", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
      nextId: 10,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 15_000,
  );
  return reduce(turn, { type: "callLetter", letter: "B", now, seed: 1 });
}

/** Built at the first render, so the countdown runs from now. */
function Fresh() {
  const [state] = useState(() => missed(Date.now()));
  return <TvScreen state={state} />;
}

const meta = {
  title: "Screens/TV/AfterMiss",
  component: Fresh,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Fresh>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The room sees the pause and its ring. Nothing to click. */
export const SecondChance: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Nina errou a letra B")).toBeVisible();
    await expect(canvas.getByText("Quer usar a Segunda chance?")).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

/** Neither the hidden word nor Nina's face-down Shield reaches the page. */
export const NoLeak: Story = {
  play: async ({ canvasElement }) => {
    const html = canvasElement.innerHTML.toLowerCase();
    await expect(html).toContain("nina errou a letra b");
    await expect(html).not.toContain("aeroporto");
    for (const id of defenses) {
      await expect(html).not.toContain(id);
      await expect(html).not.toContain(
        t(`i18n-cards.${id}.name`).toLowerCase(),
      );
    }
  },
};
