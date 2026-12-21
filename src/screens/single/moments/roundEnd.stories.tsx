import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type { GameState } from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { t } from "../../../i18n";
import { SingleScreen } from "../SingleScreen";

/** Nina to play "queijo", one short of a streak card, with `revealed` shown. */
function game(revealed: number[], state?: Partial<GameState>): GameState {
  return startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode: "single" },
      players: [
        makePlayer("nina", { name: "Nina", score: 8, streak: 2 }),
        makePlayer("leo", { name: "Leo", score: 2 }),
      ],
      round: makeRound({ word: "queijo", revealed }),
      turn: { player: "nina" },
      nextId: 100,
      ...state,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    Date.now(),
  );
}

/** Every action goes through the engine, with the same draw on every run. */
function Live({ start }: { start: () => GameState }) {
  const [state, setState] = useState(start);
  return (
    <SingleScreen
      state={state}
      dispatch={(action) =>
        setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }))
      }
    />
  );
}

/** The real results, not the scene's copy. */
const results = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-part="round-end"]');
/** Only the current player's panel shows the points of the round. */
const isCurrent = (canvasElement: HTMLElement) =>
  !!canvasElement.querySelector(
    `[data-part="players"] [aria-label="${t("ui-player-panel.roundPoints", { n: 1 })}"]`,
  );
/** The earned card's scene. */
const reveal = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-part="caption"]');

const meta = {
  title: "Screens/Single/RoundEnd",
  component: Live,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A guess that earns a streak card: the word and points, then the card. */
export const GuessThenCard: Story = {
  args: { start: () => game([0, 1, 2]) },
  play: async ({ canvasElement }) => {
    await userEvent.keyboard("{Enter}");
    const input = within(canvasElement).getByLabelText(
      t("ui-word-guess-input.input"),
    );
    fireEvent.change(input, { target: { value: "IJO" } });
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(results(canvasElement)).toBeVisible());
    // The word's scene first, for several seconds, with no card
    await new Promise((done) => setTimeout(done, 4000));
    await expect(reveal(canvasElement)).toBeNull();
    await waitFor(() => expect(reveal(canvasElement)).not.toBeNull(), {
      timeout: 12_000,
    });
  },
};

/** Three tied for last each get a card: all three show together and wait for Continuar. */
export const ThreeLastPlaceCards: Story = {
  args: {
    start: () =>
      makeState({
        settings: { ...sampleSettings, screenMode: "single" },
        phase: { kind: "roundEnd", end: { kind: "guessed", by: "bia" } },
        players: [
          makePlayer("bia", { name: "Bia", score: 12, roundPoints: 6 }),
          makePlayer("nina", { name: "Nina" }),
          makePlayer("leo", { name: "Leo" }),
          makePlayer("davi", { name: "Davi" }),
        ],
        round: makeRound({ word: "queijo", startingPlayer: "bia" }),
        turn: null,
        nextId: 100,
      }),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", {
        name: t("screen-single.nextRound"),
      }),
    );
    await waitFor(() => expect(reveal(canvasElement)).not.toBeNull());
    const region = await within(canvasElement).findByRole(
      "region",
      { name: t("fix-last-place-card-wait.titleTie") },
      { timeout: 4000 },
    );
    await expect(
      region.querySelectorAll('[data-part="held-card"]'),
    ).toHaveLength(3);
    await expect(within(canvasElement).getByRole("main")).toHaveAttribute(
      "data-phase",
      "roundEnd",
    );
  },
};

/** The last letter earns a streak card: the letter, the card, then the results. */
export const LetterThenCard: Story = {
  args: { start: () => game([0, 1, 2, 4, 5]) },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", {
        name: t("ui-alphabet.call", { letter: "I" }),
      }),
    );
    await waitFor(() => expect(results(canvasElement)).not.toBeNull());
    await expect(results(canvasElement)).not.toBeVisible();
    // No stone either, or the stage would be gone under it.
    await expect(
      getComputedStyle(results(canvasElement)!.parentElement!).backgroundImage,
    ).toBe("none");
    await expect(isCurrent(canvasElement)).toBe(true);
    // Nor does her hand show the card early.
    await expect(
      within(canvasElement).queryByRole("button", { name: "Dobro" }),
    ).toBeNull();
    await waitFor(() => expect(reveal(canvasElement)).not.toBeNull(), {
      timeout: 6000,
    });
    await expect(results(canvasElement)).not.toBeVisible();
    await expect(isCurrent(canvasElement)).toBe(true);
    await waitFor(() => expect(results(canvasElement)).toBeVisible(), {
      timeout: 8000,
    });
    await expect(reveal(canvasElement)).toBeNull();
  },
};
