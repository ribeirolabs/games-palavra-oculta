import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, waitFor, within } from "storybook/test";

import { reduce } from "../engine/reduce";
import type { ActionInput, GameState } from "../engine/types";
import { makePlayer, makeRound, makeState, sampleSettings } from "../fixtures";
import { forgetGuess, sendGuess } from "../fixtures/admin-typed-guess";
import { TvScreen } from "../screens/tv/TvScreen";

/** Nina's turn with "aeroporto", A and T open; Davi holds Cut In. */
const turn = makeState({
  settings: { ...sampleSettings, screenMode: "split" },
  players: [
    makePlayer("bia", { name: "Bia", score: 14 }),
    makePlayer("nina", { name: "Nina", score: 17 }),
    makePlayer("davi", {
      name: "Davi",
      score: 6,
      hand: [{ card: "cut-in", faceUp: true, roundsLeft: null }],
    }),
  ],
  round: makeRound({
    word: "aeroporto",
    category: "places",
    called: ["A", "T"],
    revealed: [0, 7],
    prizePosition: 7,
    startingPlayer: "bia",
  }),
  turn: { player: "nina" },
  roundNumber: 3,
  nextId: 10,
});
const after = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: Date.now(), seed: 1 });
const cutIn = () =>
  after(turn, { type: "playCard", player: "davi", card: "cut-in" });

/** The TV, whose game the play function changes. */
let setGame: (state: GameState) => void;
function Tv({ start }: { start: GameState }) {
  const [state, set] = useState(start);
  setGame = set;
  return <TvScreen state={state} />;
}

const meta = {
  title: "TV/TypedGuess",
  component: Tv,
  parameters: { layout: "fullscreen" },
  args: { start: turn },
  beforeEach: () => forgetGuess,
} satisfies Meta<typeof Tv>;

export default meta;
type Story = StoryObj<typeof meta>;

const letters = (root: HTMLElement) =>
  within(root)
    .queryAllByRole("img", { name: /no chute/ })
    .map((tile) => tile.textContent?.replace(/\d/g, ""))
    .join("");

const shows = (root: HTMLElement, typed: string) =>
  waitFor(() => expect(letters(root)).toBe(typed));

/** Letters come and go as the host types and erases, and a miss takes them away. */
export const Turn: Story = {
  play: async ({ canvasElement }) => {
    await shows(canvasElement, "");
    sendGuess(turn, "ERO");
    await shows(canvasElement, "ERO");
    sendGuess(turn, "ER");
    await shows(canvasElement, "ER");
    // The game's miss arrives before the panel's clean-up.
    setGame(after(turn, { type: "guessWord", guess: "aerobarto" }));
    await shows(canvasElement, "");
    setGame(turn);
    sendGuess(turn, "ER");
  },
};

/** A TV opened in the middle of a Cut In guess shows what is typed already. */
export const CutIn: Story = {
  args: { start: cutIn() },
  beforeEach: () => sendGuess(cutIn(), "EROP"),
  play: async ({ canvasElement }) => {
    await shows(canvasElement, "EROP");
    await expect(
      within(canvasElement).getByRole("status", { name: "Davi está chutando" }),
    ).toBeVisible();
  },
};

/** Letters left from a Cut In never show in the turn. */
export const Leftover: Story = {
  beforeEach: () => sendGuess(cutIn(), "EROP"),
  play: async ({ canvasElement }) => {
    await shows(canvasElement, "");
  },
};
