import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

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

/** Nina to play in split mode with a full hand, one letter short of a streak card. */
function game(state?: Partial<GameState>): GameState {
  return startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode: "split" },
      players: [
        makePlayer("nina", {
          name: "Nina",
          score: 8,
          streak: 2,
          hand: [up("block"), up("x-ray"), up("double")],
        }),
        makePlayer("leo", { name: "Leo", score: 2 }),
        makePlayer("davi", { name: "Davi", score: 4 }),
      ],
      round: makeRound({
        word: "queijo",
        revealed: [0, 1, 2],
        called: ["Q", "U", "E"],
      }),
      turn: { player: "nina" },
      nextId: 100,
      ...state,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    Date.now() - 15_000,
  );
}

/** A card already waiting for Nina, as after a reload. */
const waiting = (card: CardId, state?: Partial<GameState>) =>
  game({
    pendingCards: [{ id: 7, player: "nina", card, source: "streak" }],
    pauseReasons: ["incomingCard"],
    ...state,
  });

/** The host calls I from a button outside the TV. The same draw on every run. */
function Live() {
  const [state, setState] = useState(() => game());
  return (
    <>
      <TvScreen state={state} />
      <button
        type="button"
        onClick={() =>
          setState((s) =>
            reduce(s, {
              type: "callLetter",
              letter: "I",
              now: Date.now(),
              seed: 1,
            }),
          )
        }
        className="fixed top-2 left-2 z-50 bg-iron-975 px-2 text-brass-300"
      >
        Call I
      </button>
    </>
  );
}

const region = { name: t("ui-incoming-card.region") };

const meta = {
  title: "Screens/TV/IncomingCard",
  component: TvScreen,
  parameters: { layout: "fullscreen" },
  args: { state: waiting("remove-1-letter") },
} satisfies Meta<typeof TvScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The stage stays up through the letter and the reveal, then the choice shows. */
export const LiveStreakFullHand: Story = {
  render: () => <Live />,
  play: async ({ canvasElement }) => {
    // By role: the animation's own copy is `aria-hidden`.
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Call I" }));
    await expect(canvas.queryByRole("region", region)).toBeNull();
    await new Promise((done) => setTimeout(done, 2000));
    await expect(canvas.queryByRole("region", region)).toBeNull();
    await canvas.findByRole("region", region, { timeout: 10_000 });
  },
};

/** The choice over the stage, with nothing to click. */
export const FullHand: Story = {
  play: async ({ canvasElement }) => {
    const choice = within(canvasElement).getByRole("region", region);
    await expect(choice).toHaveTextContent("Nina já tem três cartas");
    await expect(within(choice).queryByRole("button")).toBeNull();
  },
};

/** The waiting card's details, over the choice. */
export const UnderCardDetails: Story = {
  args: {
    state: reduce(waiting("remove-1-letter"), {
      type: "openCardDetails",
      details: { kind: "pending", id: 7 },
      now: Date.now(),
      seed: 0,
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Carta de Nina")).toBeVisible();
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};

/** A waiting Shield: nothing on the page says which defense it is. */
export const FaceDownIncoming: Story = {
  args: { state: waiting("shield") },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole("region", region);
    await expect(document.body.innerHTML).not.toMatch(/shield|escudo/i);
  },
};

/** A streak card with room in the hand: only shown, no choice and nothing to click. */
export const HeldStreakCard: Story = {
  args: {
    state: waiting("remove-1-letter", {
      players: game().players.map((p) =>
        p.id === "nina" ? { ...p, hand: [up("block")] } : p,
      ),
    }),
  },
  play: async ({ canvasElement }) => {
    const card = within(canvasElement).getByRole("region", region);
    await expect(card).toHaveTextContent("Nina ganhou uma carta");
    await expect(card).toHaveTextContent(t("ui-incoming-card.streak"));
    await expect(card).not.toHaveTextContent(t("ui-incoming-card.ask"));
    await expect(within(card).queryByRole("button")).toBeNull();
  },
};
