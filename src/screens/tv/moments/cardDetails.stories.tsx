import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";

import { defenses } from "../../../engine/deck";
import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type { CardDetails, GameState, HeldCard } from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { TvScreen } from "../TvScreen";

const up = (card: HeldCard["card"], roundsLeft: number | null = null) =>
  ({ card, faceUp: true, roundsLeft }) satisfies HeldCard;
const down = (card: HeldCard["card"]) =>
  ({ card, faceUp: false, roundsLeft: null }) satisfies HeldCard;

/** Davi to play in split mode, 45 s left, then `details` opened by the host. */
function open(details: CardDetails, state?: Partial<GameState>): GameState {
  const base = makeState({
    settings: { ...sampleSettings, screenMode: "split" },
    players: [
      makePlayer("nina", { name: "Nina", score: 8, hand: [down("capture")] }),
      makePlayer("leo", { name: "Leo", score: 2, hand: [up("block")] }),
      makePlayer("bia", { name: "Bia", score: 6 }),
      makePlayer("davi", { name: "Davi", score: 4, hand: [up("cut-in", 2)] }),
      makePlayer("rui", { name: "Rui" }),
    ],
    round: makeRound({
      revealed: [0, 1, 2, 4, 5, 9, 12],
      called: ["P", "A", "O", "D", "E", "S"],
    }),
    turn: { player: "davi", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
    ...state,
  });
  const now = Date.now();
  const timed = startTimer(
    base,
    "turnTimer",
    { kind: "turn", owner: "davi", durationMs: 60_000 },
    now - 15_000,
  );
  return reduce(timed, { type: "openCardDetails", details, now, seed: 0 });
}

const meta = {
  title: "Screens/TV/CardDetails",
  component: TvScreen,
  parameters: { layout: "fullscreen" },
  args: { state: open({ kind: "hand", owner: "davi", index: 0 }) },
} satisfies Meta<typeof TvScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Davi's Cut In with 2 rounds left. Read-only: no close button. */
export const HandCard: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole("button")).toBeNull();
    await expect(
      canvasElement.querySelector('[aria-keyshortcuts="Escape"]'),
    ).toBeNull();
  },
};

/** Nina's face-down Capture: the TV never says which defense it is. */
export const FaceDown: Story = {
  args: { state: open({ kind: "hand", owner: "nina", index: 0 }) },
  play: async ({ canvasElement }) => {
    await expect(canvasElement.innerHTML).not.toMatch(/capture/i);
    for (const id of defenses)
      await expect(canvasElement.innerHTML).not.toContain(`"${id}"`);
  },
};

/** Leo's Block on Nina, opened from the countdown. */
export const AttackCard: Story = {
  args: {
    state: open(
      { kind: "attack" },
      {
        phase: {
          kind: "reaction",
          attack: { card: "block", from: "leo", target: "nina", chain: [] },
        },
      },
    ),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText("Carta de Leo"),
    ).toBeInTheDocument();
  },
};
