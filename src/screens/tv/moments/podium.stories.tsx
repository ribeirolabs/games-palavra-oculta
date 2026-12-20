import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import type { ActionInput, GameState } from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { TvScreen } from "../TvScreen";

const LONG = "Maria Eduarda Albuquerque";
const names = ["Nina", "Leo", LONG, "Davi", "Rui", "Ana", "Caio", "Lia"];
const players = (scores: number[]) =>
  scores.map((score, i) =>
    makePlayer(`p${i}`, {
      name: names[i],
      score,
      hand: i === 0 ? [{ card: "block", faceUp: true, roundsLeft: null }] : [],
    }),
  );

const settings = { ...sampleSettings, screenMode: "split" } as const;

/** The podium as it stands, as after a reload. */
const podium = (scores: number[], state?: Partial<GameState>): GameState =>
  makeState({
    settings,
    phase: { kind: "podium", winners: [] },
    players: players(scores),
    round: makeRound({ word: "queijo", startingPlayer: "p0" }),
    roundNumber: 5,
    turn: null,
    nextId: 100,
    ...state,
  });

/** Round 5 just ended, with the game played to `gameEnd`. */
const roundEnd = (gameEnd: GameState["settings"]["gameEnd"]): GameState =>
  podium([31, 24, 18, 9], {
    settings: { ...settings, gameEnd },
    phase: { kind: "roundEnd", end: { kind: "guessed", by: "p0" } },
  });

/** The host acts from a button outside the TV. The same draw on every run. */
function Live({ start, action }: { start: GameState; action?: ActionInput }) {
  const [state, setState] = useState(start);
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
  title: "Screens/TV/Podium",
  component: Live,
  parameters: { layout: "fullscreen" },
  args: { start: podium([31, 24, 18, 9]) },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

const titles = (canvasElement: HTMLElement) =>
  within(canvasElement).queryAllByText(/ (venceu|venceram)!$/);
const inScene = (el: HTMLElement) => el.closest('[aria-hidden="true"]');
/** The winner line of the real podium, not of the scene's copy. */
const title = (canvasElement: HTMLElement) =>
  titles(canvasElement).find((el) => !inScene(el)) ?? null;
const scene = (canvasElement: HTMLElement) =>
  titles(canvasElement).find(inScene) ?? null;

const shows =
  (text: string): Story["play"] =>
  async ({ canvasElement }) => {
    await expect(title(canvasElement)).toHaveTextContent(text);
    await expect(title(canvasElement)).toBeVisible();
    await expect(within(canvasElement).queryByRole("button")).toBeNull();
  };

export const OneWinner: Story = { play: shows("Nina venceu!") };

export const Tie: Story = {
  args: { start: podium([24, 31, 31, 12]) },
  play: shows(`Leo e ${LONG} venceram!`),
};

export const EightPlayers: Story = {
  args: { start: podium([12, 40, 40, 33, 8, 19, 27, 22]) },
  play: shows(`Leo e ${LONG} venceram!`),
};

const act = (canvasElement: HTMLElement) =>
  userEvent.click(within(canvasElement).getByRole("button", { name: "Host" }));

const ends = (start: GameState, action: ActionInput): Story => ({
  args: { start, action },
  play: async ({ canvasElement }) => {
    await expect(titles(canvasElement)).toHaveLength(0);
    await act(canvasElement);
    await waitFor(() => expect(scene(canvasElement)).not.toBeNull());
    await waitFor(() => expect(scene(canvasElement)).toBeNull(), {
      timeout: 15_000,
    });
    await expect(title(canvasElement)).toHaveTextContent("Nina venceu!");
    await expect(title(canvasElement)).toBeVisible();
  },
});

/** Game end: the set number of rounds was played. The scene plays and the podium stays. */
export const RoundsEnd = ends(roundEnd({ kind: "rounds", rounds: 5 }), {
  type: "nextRound",
});
/** Game end: Nina reached the target. */
export const PointsEnd = ends(roundEnd({ kind: "points", target: 30 }), {
  type: "nextRound",
});
/** Game end: the host ends it. */
export const EndlessEnd = ends(roundEnd({ kind: "endless" }), {
  type: "endGame",
});

/** Decision 3: after an early end nobody learns the word. */
export const EndedMidRound: Story = {
  args: {
    start: podium([31, 24, 18, 9], {
      phase: { kind: "turn" },
      round: makeRound({
        word: "queijo",
        revealed: [0],
        startingPlayer: "p0",
      }),
      turn: { player: "p0", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
    }),
    action: { type: "endGame" },
  },
  play: async ({ canvasElement }) => {
    await act(canvasElement);
    await waitFor(() => expect(title(canvasElement)).not.toBeNull());
    // Nor its tiles: only the Q that was already on the table.
    const word = within(canvasElement).getByRole("group", { name: "Palavra" });
    await expect(word.textContent).not.toMatch(/[ueijo]/i);
    await expect(canvasElement.innerHTML).not.toMatch(/queijo/i);
  },
};

/** Nina's Block, opened from the admin, above the podium. */
export const UnderDetails: Story = {
  args: {
    start: podium([31, 24, 18, 9], {
      cardDetails: { kind: "hand", owner: "p0", index: 0 },
      pauseReasons: ["cardDetails"],
    }),
  },
  play: async ({ canvasElement }) => {
    const owner = within(canvasElement).getByText("Carta de Nina");
    const { left, top, width, height } = owner.getBoundingClientRect();
    const hit = document.elementFromPoint(left + width / 2, top + height / 2);
    await expect(owner.contains(hit)).toBe(true);
    await expect(title(canvasElement)).not.toBeNull();
  },
};
