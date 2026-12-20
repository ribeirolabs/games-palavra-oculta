import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type {
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  PauseReason,
  RoundState,
} from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { TvScreen, type TvScreenProps } from "../TvScreen";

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
const curse = (id: number, on: string): ActiveEffect => ({
  id,
  card: "curse",
  from: "davi",
  on,
  sinceRound: 1,
  spent: false,
});

const players = [
  makePlayer("bia", {
    name: "Bia",
    score: 14,
    hand: [down("shield"), up("double")],
  }),
  makePlayer("leo", { name: "Leo", score: 9, hand: [up("card-steal")] }),
  makePlayer("nina", {
    name: "Nina",
    score: 17,
    roundPoints: 4,
    streak: 1,
    hand: [up("block"), up("x-ray"), down("reverse")],
  }),
  makePlayer("davi", {
    name: "Davi",
    score: 6,
    hand: [down("shield"), up("cut-in")],
  }),
  makePlayer("rui", {
    name: "Rui",
    score: 12,
    hand: [up("x-ray"), up("curse"), down("shield")],
    out: true,
  }),
];

interface Setup {
  /** Over "aeroporto" with A, O and T shown and the star on T. */
  round?: Partial<RoundState>;
  /** A pause added after the play. */
  pause?: PauseReason;
  /** Applied last. */
  after?: Partial<GameState>;
}

/** Nina plays X-Ray with 38 s left, as in the design frame. */
function picking(setup: Setup, now: number): GameState {
  const turn = startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode: "split" },
      players,
      round: makeRound({
        word: "aeroporto",
        category: "places",
        revealed: [0, 3, 5, 7, 8],
        called: ["A", "O", "T", "M", "N", "S"],
        removed: ["U"],
        prizePosition: 7,
        startingPlayer: "bia",
        ...setup.round,
      }),
      roundNumber: 3,
      turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
      effects: [curse(1, "leo"), curse(2, "nina")],
      nextId: 10,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 22_000,
  );
  const played = reduce(turn, {
    type: "playCard",
    player: "nina",
    card: "x-ray",
    now,
    seed: 1,
  });
  const paused = setup.pause
    ? {
        ...reduce(played, {
          type: "setPause",
          reason: setup.pause,
          paused: true,
          now,
          seed: 1,
        }),
        // As useGame keeps it.
        lastAction: played.lastAction,
      }
    : played;
  return { ...paused, ...setup.after };
}

/** Builds the state when the story opens, so the clock starts at 38 s. */
function Fresh({ setup }: { setup: Setup }) {
  const [state] = useState<TvScreenProps["state"]>(() =>
    picking(setup, Date.now()),
  );
  return <TvScreen state={state} />;
}

const meta = {
  title: "Screens/TV/Position",
  component: Fresh,
  parameters: { layout: "fullscreen" },
  args: { setup: {} },
} satisfies Meta<typeof Fresh>;

export default meta;
type Story = StoryObj<typeof meta>;

/** tv-x-ray-position: the question over the word as the stage draws it, with nothing to click and no hidden letter. */
export const Choosing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Qual posição?")).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
    await expect(canvas.queryByRole("img", { name: /: [ERP]$/ })).toBeNull();
    await expect(canvasElement.textContent).not.toMatch(/aeroporto/i);
  },
};

/** A pause shows only in the timer line. */
export const Paused: Story = {
  args: { setup: { pause: "manual" } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText("segundos · parado"),
    ).toBeVisible();
  },
};

/** The same game back in the turn: no question. */
export const NotChoosing: Story = {
  args: { setup: { after: { phase: { kind: "turn" } } } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText("Qual posição?")).toBeNull();
  },
};
