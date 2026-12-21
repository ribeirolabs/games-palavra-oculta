import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState } from "react";

import { startTimer } from "../engine/timer";
import type { CardId, HeldCard } from "../engine/types";
import { makePlayer, makeState, sampleSettings } from "../fixtures";
import { TvScreen } from "../screens/tv/TvScreen";

const up = (card: CardId, roundsLeft: number | null = null): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft,
});
const down: HeldCard = { card: "shield", faceUp: false, roundsLeft: null };

/** Nina plays, between two resting players. */
const game = (now: number, secondsLeft = 45) =>
  startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode: "split" },
      players: [
        makePlayer("bia", {
          name: "Bia",
          score: 14,
          hand: [down, up("double")],
        }),
        makePlayer("nina", {
          name: "Nina",
          score: 17,
          roundPoints: 4,
          streak: 1,
          hand: [up("block"), up("cut-in", 2), down],
        }),
        makePlayer("davi", {
          name: "Davi",
          score: 6,
          hand: [up("x-ray"), up("curse")],
        }),
      ],
      turn: { player: "nina" },
      nextId: 100,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - (60 - secondsLeft) * 1000,
  );

const meta = {
  title: "Experiments/Idle animations",
  parameters: { layout: "fullscreen" },
  globals: { idle: "on" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function Tv() {
  const [state] = useState(() => game(Date.now()));
  return <TvScreen state={state} />;
}

/** The light on Nina's panel, her hand floating, and the glow on her rare Fura-fila only. */
export const WholeTv: Story = { render: () => <Tv /> };

/** The warning's last seconds, over and over. */
function Hurry() {
  const [state, setState] = useState(() => game(Date.now(), 17));
  useEffect(() => {
    const again = setInterval(() => setState(game(Date.now(), 17)), 18_000);
    return () => clearInterval(again);
  }, []);
  return <TvScreen state={state} />;
}

/** Nina's panel shakes once a second when the timer turns red, harder in the last 3. It starts over by itself. */
export const TimeRunningOut: Story = { render: () => <Hurry /> };
