import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode, useState } from "react";

import { Podium } from "../components/Podium/Podium";
import { Stage } from "../components/Stage/Stage";
import { publicView } from "../engine/view";
import { makePlayer, makeState } from "../fixtures";
import { AnimationLayer } from ".";
import PodiumAnimation from "./anim-podium";

// Developer text, not game text.

/** The window: 1920×1080 by default, wider or taller to check the fit. */
interface Size {
  width?: number;
  height?: number;
}

function Replay({
  scores,
  width = 1920,
  height = 1080,
}: { scores: [name: string, score: number][] } & Size) {
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(true);
  const top = Math.max(...scores.map(([, score]) => score));
  const winners = scores.filter(([, s]) => s === top).map(([name]) => name);
  const view = publicView(
    makeState({
      phase: { kind: "podium", winners },
      players: scores.map(([name, score]) => makePlayer(name, { score })),
    }),
  );

  return (
    <div>
      <button
        type="button"
        onClick={() => {
          setRun(run + 1);
          setPlaying(true);
        }}
      >
        Replay
      </button>
      <main className="relative" style={{ width, height }}>
        <Stage
          players={null}
          word={null}
          info={null}
          footer={null}
          overlay={<Podium players={view.players} />}
        />
        <AnimationLayer>
          {playing && (
            <PodiumAnimation
              key={run}
              event={{ id: 1, kind: "podium", winners }}
              view={view}
              onDone={() => setPlaying(false)}
            />
          )}
        </AnimationLayer>
      </main>
    </div>
  );
}

const meta = {
  title: "Animations/Podium",
  component: Replay,
  // As main.tsx runs the app: effects run twice on mount
  decorators: (Story) => (
    <StrictMode>
      <Story />
    </StrictMode>
  ),
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Replay>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The reference's five players. */
export const OneWinner: Story = {
  args: {
    scores: [
      ["Nina", 52],
      ["Bia", 41],
      ["Rui", 33],
      ["Leo", 27],
      ["Davi", 19],
    ],
  },
};

export const TieForFirst: Story = {
  args: {
    scores: [
      ["Nina", 52],
      ["Bia", 52],
      ["Rui", 33],
      ["Leo", 27],
      ["Davi", 19],
    ],
  },
};

export const TwoPlayers: Story = {
  args: {
    scores: [
      ["Nina", 34],
      ["Bia", 21],
    ],
  },
};

/** Two pedestals rise together. */
export const TieForThird: Story = {
  args: {
    scores: [
      ["Nina", 52],
      ["Bia", 41],
      ["Rui", 33],
      ["Leo", 33],
      ["Davi", 19],
    ],
  },
};

/** Seven places below first: the worst four share the first slot. */
export const EightPlayers: Story = {
  args: {
    scores: [
      ["Nina", 52],
      ["Bia", 41],
      ["Maria Eduarda Albuquerque", 38],
      ["Rui", 33],
      ["Leo", 27],
      ["Davi", 19],
      ["Teca", 12],
      ["Gui", 0],
    ],
  },
};

/** No rise before the winners. */
export const EveryoneTied: Story = {
  args: {
    scores: [
      ["Nina", 30],
      ["Bia", 30],
      ["Rui", 30],
    ],
  },
};

/** The smaller title. */
export const FourWinners: Story = {
  args: {
    scores: [
      ["Nina", 40],
      ["Bia", 40],
      ["Rui", 40],
      ["Leo", 40],
      ["Davi", 19],
    ],
  },
};

/** A 21:9 window: the stage widens; the copies must reach its sides. */
export const Wide2560: Story = {
  args: { ...OneWinner.args, width: 2560, height: 1080 },
};

/** A 4:3 window: the stage grows taller; parts on the footer sit lower. */
export const Tall1440x1080: Story = {
  args: { ...OneWinner.args, width: 1440, height: 1080 },
};
