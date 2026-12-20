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
      turn: { player: "nina", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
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

/** Three tied for last each get a card: nobody's hand shows theirs before its reveal. */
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
    /** Whose card shows, in their panel or, on their turn, in the footer. */
    const shown = () =>
      ["nina", "leo", "davi"].filter((id) => {
        const hand =
          canvasElement.querySelector(`[data-hand="${id}"]`) ??
          within(canvasElement).getByRole("group", {
            name: t("ui-stage-footer.hand"),
          });
        const card = hand.querySelector("button");
        return card && getComputedStyle(card).visibility === "visible";
      });
    const seen: string[] = [];
    const until = Date.now() + 16_000;
    while (seen.at(-1) !== "nina,leo,davi" && Date.now() < until) {
      const now = shown().join();
      if (now !== seen.at(-1)) seen.push(now);
      await new Promise((done) => setTimeout(done, 50));
    }
    // Nina is to play: the footer's own cover hides her card during her reveal.
    await expect(seen.filter((s) => s !== "")).toEqual([
      "nina",
      "nina,leo",
      "nina,leo,davi",
    ]);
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
    // Nor does her panel show the card early.
    await expect(
      within(canvasElement).queryByRole("button", { name: "Dobro" }),
    ).toBeNull();
    await waitFor(() => expect(reveal(canvasElement)).not.toBeNull(), {
      timeout: 6000,
    });
    await expect(results(canvasElement)).not.toBeVisible();
    await waitFor(() => expect(results(canvasElement)).toBeVisible(), {
      timeout: 8000,
    });
    await expect(reveal(canvasElement)).toBeNull();
  },
};
