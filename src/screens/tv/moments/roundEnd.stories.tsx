import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { defenses } from "../../../engine/deck";
import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type {
  ActionInput,
  CardId,
  GameState,
  HeldCard,
  RoundEnd,
} from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { t } from "../../../i18n";
import { TvScreen } from "../TvScreen";

const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

/** Nina to play "queijo" in split mode, one short of a streak card, with `revealed` shown. */
function game(revealed: number[], state?: Partial<GameState>): GameState {
  return makeState({
    settings: { ...sampleSettings, screenMode: "split" },
    players: [
      makePlayer("nina", { name: "Nina", score: 8, roundPoints: 6, streak: 2 }),
      makePlayer("leo", { name: "Leo", score: 2 }),
      makePlayer("davi", { name: "Davi", score: 4 }),
    ],
    round: makeRound({ word: "queijo", revealed, startingPlayer: "nina" }),
    turn: { player: "nina" },
    nextId: 100,
    ...state,
  });
}

/** The results as they stand, as after a reload. */
const ended = (
  end: RoundEnd,
  revealed?: number[],
  state?: Partial<GameState>,
) =>
  game([], {
    phase: { kind: "roundEnd", end, revealed },
    turn: null,
    ...state,
  });

/** The host acts from a button outside the TV. The same draw on every run. */
function Live({ start, action }: { start: GameState; action?: ActionInput }) {
  const [state, setState] = useState(() =>
    start.phase.kind === "turn"
      ? startTimer(
          start,
          "turnTimer",
          { kind: "turn", owner: "nina", durationMs: 60_000 },
          Date.now(),
        )
      : start,
  );
  return (
    <>
      <TvScreen state={state} />
      {action && (
        <button
          type="button"
          onClick={() =>
            setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }))
          }
          className="fixed top-2 left-2 z-50 bg-iron-975 px-2 text-brass-300"
        >
          Host
        </button>
      )}
    </>
  );
}

const meta = {
  title: "Screens/TV/RoundEnd",
  component: Live,
  parameters: { layout: "fullscreen" },
  args: { start: ended({ kind: "guessed", by: "nina" }, [3, 4, 5]) },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The real results, not the scene's copy. */
const results = (canvasElement: HTMLElement) =>
  canvasElement.querySelector<HTMLElement>('[data-part="round-end"]');
/** Only the current player's panel shows the points of the round. */
const isCurrent = (canvasElement: HTMLElement) =>
  !!canvasElement.querySelector(
    `[data-part="players"] [aria-label="${t("ui-player-panel.roundPoints", { n: 7 })}"]`,
  );
/** The earned card's scene. */
const reveal = (canvasElement: HTMLElement) =>
  canvasElement.querySelector('[data-part="caption"]');

const shows =
  (title: string, points: number): Story["play"] =>
  async ({ canvasElement }) => {
    const canvas = within(results(canvasElement)!);
    await expect(canvas.getByRole("heading", { name: title })).toBeVisible();
    await expect(canvas.queryAllByText("+2")).toHaveLength(points);
    await expect(within(canvasElement).queryByRole("button")).toBeNull();
  };

/** tv-round-end: the turned letters raised, each with its "+2". */
export const Guessed: Story = { play: shows("Nina acertou a palavra!", 3) };

/** Raised, with no "+2". */
export const Nobody: Story = {
  args: { start: ended({ kind: "nobody" }, [3, 4, 5]) },
  play: shows("Ninguém acertou", 0),
};

/** Flat. */
export const Completed: Story = {
  args: { start: ended({ kind: "completed", by: "nina" }) },
  play: shows("Palavra completa!", 0),
};

/** tv-round-end-two-rows. */
export const TwoRows: Story = {
  args: {
    start: ended({ kind: "guessed", by: "nina" }, [0, 1, 2, 3], {
      round: makeRound({
        word: "quem não tem cão caça com gato",
        category: "expressions",
      }),
    }),
  },
  play: shows("Nina acertou a palavra!", 4),
};

const act = (canvasElement: HTMLElement) =>
  userEvent.click(within(canvasElement).getByRole("button", { name: "Host" }));

/** A guess that earns a streak card: the word and points, then the card. */
export const GuessThenCard: Story = {
  args: {
    start: game([0, 1, 2]),
    action: { type: "judgeGuess", correct: true },
  },
  play: async ({ canvasElement }) => {
    await act(canvasElement);
    await waitFor(() => expect(results(canvasElement)).toBeVisible());
    // The word's scene first, for several seconds, with no card
    await new Promise((done) => setTimeout(done, 4000));
    await expect(reveal(canvasElement)).toBeNull();
    await waitFor(() => expect(reveal(canvasElement)).not.toBeNull(), {
      timeout: 12_000,
    });
  },
};

/** The last letter earns a streak card: the letter, the card, then the results. */
export const LetterThenCard: Story = {
  args: {
    start: game([0, 1, 2, 4, 5]),
    action: { type: "callLetter", letter: "I" },
  },
  play: async ({ canvasElement }) => {
    await act(canvasElement);
    await waitFor(() => expect(results(canvasElement)).not.toBeNull());
    const stageShows = async () => {
      await expect(results(canvasElement)).not.toBeVisible();
      // No stone either, or the stage would be gone under it.
      await expect(
        getComputedStyle(results(canvasElement)!.parentElement!)
          .backgroundImage,
      ).toBe("none");
    };
    await stageShows();
    await expect(isCurrent(canvasElement)).toBe(true);
    await waitFor(() => expect(reveal(canvasElement)).not.toBeNull(), {
      timeout: 6000,
    });
    await stageShows();
    await expect(isCurrent(canvasElement)).toBe(true);
    await waitFor(() => expect(results(canvasElement)).toBeVisible(), {
      timeout: 8000,
    });
    await expect(reveal(canvasElement)).toBeNull();
  },
};

/** Face-down defenses in hand and one waiting: the page never says which. */
export const NoLeak: Story = {
  args: {
    start: ended({ kind: "guessed", by: "nina" }, [3, 4, 5], {
      players: [
        makePlayer("nina", {
          name: "Nina",
          score: 8,
          hand: [down("shield"), down("reverse"), down("deflect")],
        }),
        makePlayer("leo", { name: "Leo", score: 2, hand: [down("shield")] }),
      ],
      pendingCards: [
        { id: 7, player: "nina", card: "shield", source: "streak" },
      ],
      pauseReasons: ["incomingCard"],
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(results(canvasElement)).not.toBeNull();
    const html = canvasElement.innerHTML.toLowerCase();
    for (const id of defenses) {
      await expect(html).not.toContain(id);
      await expect(html).not.toContain(
        t(`i18n-cards.${id}.name`).toLowerCase(),
      );
    }
  },
};
