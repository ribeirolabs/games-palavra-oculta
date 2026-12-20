import type { Meta, StoryObj } from "@storybook/react-vite";
import { useCallback, useState } from "react";

import { RoundEnd } from "../components/RoundEnd/RoundEnd";
import { Stage } from "../components/Stage/Stage";
import type {
  PlayerId,
  PublicGameEvent,
  PublicView,
  RoundEnd as RoundEndKind,
} from "../engine/types";
import { publicView } from "../engine/view";
import { makePlayer, makeRound, makeState } from "../fixtures";
import { AnimationLayer } from ".";
import RoundEndAnimation from "./anim-round-end";

// Developer text, not game text.

interface SceneArgs {
  end: RoundEndKind;
  /** In turn order: name (also the id), score, points this round. */
  players: [name: string, score: number, roundPoints?: number][];
  word?: string;
  prizePosition?: number | null;
  /** Positions still hidden when the round ended. */
  hidden: number[];
  lastPlace?: PlayerId[];
  podium?: boolean;
  round?: number;
}

function scene({
  end,
  players,
  word = "aeroporto",
  prizePosition = 7,
  hidden,
  lastPlace = [],
  podium = false,
  round = 3,
}: SceneArgs) {
  const state = makeState({
    phase: { kind: "roundEnd", end },
    players: players.map(([name, score, roundPoints = 0]) =>
      makePlayer(name, { name, score, roundPoints }),
    ),
    round: makeRound({ word, prizePosition }),
    roundNumber: round,
    turn: null,
  });
  const view: PublicView = {
    ...publicView(state),
    afterRound: { lastPlace, podium },
  };
  const event: PublicGameEvent = {
    id: 1,
    kind: "roundEnded",
    end,
    revealed: hidden,
  };
  return { view, event };
}

/** The window: 1920×1080 by default, wider or taller to check the fit. */
interface Size {
  width?: number;
  height?: number;
}

function Replay({ width = 1920, height = 1080, ...args }: SceneArgs & Size) {
  const { view, event } = scene(args);
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(true);
  const done = useCallback(() => setPlaying(false), []);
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
          // The round-end moment under the layer
          overlay={
            <RoundEnd
              round={view.roundNumber}
              end={args.end}
              tiles={view.tiles}
              revealed={args.hidden}
              prizePosition={view.prizePosition}
              players={view.players}
              lastPlace={args.lastPlace ?? []}
              podium={args.podium ?? false}
            />
          }
        />
        <AnimationLayer>
          {playing && (
            <RoundEndAnimation
              key={run}
              event={event}
              view={view}
              onDone={done}
            />
          )}
        </AnimationLayer>
      </main>
    </div>
  );
}

const meta = {
  title: "Animations/RoundEnd",
  component: Replay,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Replay>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The design's scene: AEROPORTO with E, R, P, R hidden, for +8. */
export const Guessed: Story = {
  args: {
    end: { kind: "guessed", by: "Nina" },
    players: [
      ["Bia", 14],
      ["Nina", 25, 8],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
    hidden: [1, 2, 4, 6],
    lastPlace: ["Davi"],
  },
};

/** The star tile turns with the others. */
export const GuessedPrizeHidden: Story = {
  args: {
    ...Guessed.args,
    players: [
      ["Bia", 14],
      ["Nina", 23, 6],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
    hidden: [1, 4, 7],
  },
};

/** Twelve tiles turn closer together, on two rows: badges inside the tiles. */
export const GuessedLongPhrase: Story = {
  args: {
    ...Guessed.args,
    word: "quem não tem cão caça com gato",
    prizePosition: 2,
    players: [
      ["Bia", 14],
      ["Nina", 41, 24],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
    hidden: [1, 2, 6, 9, 10, 14, 18, 19, 20, 23, 27, 28],
  },
};

/** Everyone out on two rows: 0.466 under the detail line, no badges. */
export const NobodyLongPhrase: Story = {
  args: {
    ...GuessedLongPhrase.args,
    end: { kind: "nobody" },
    players: [
      ["Nina", 17],
      ["Bia", 14],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
  },
};

/** A completed word on two rows: nothing turns, 0.466 under the detail line. */
export const CompletedLongPhrase: Story = {
  args: {
    ...GuessedLongPhrase.args,
    end: { kind: "completed", by: "Bia" },
    players: [
      ["Nina", 17],
      ["Bia", 18, 4],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
    hidden: [],
  },
};

/** Bia found the last letter: nothing turns, and she moves up a place. */
export const Completed: Story = {
  args: {
    end: { kind: "completed", by: "Bia" },
    players: [
      ["Nina", 17],
      ["Bia", 18, 4],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
    hidden: [],
    lastPlace: ["Davi"],
  },
};

/** Everyone out: the tiles turn quickly, with no "+2". */
export const Nobody: Story = {
  args: {
    end: { kind: "nobody" },
    players: [
      ["Nina", 17],
      ["Bia", 14],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
    hidden: [1, 2, 4, 6],
    lastPlace: ["Davi"],
  },
};

/** Two free-card marks drop. */
export const TiedLast: Story = {
  args: {
    ...Guessed.args,
    players: [
      ["Nina", 25, 8],
      ["Bia", 14],
      ["Rui", 12],
      ["Leo", 6],
      ["Davi", 6],
    ],
    lastPlace: ["Leo", "Davi"],
  },
};

/** No card for last place: the bar comes right after the arrows. */
export const NoLastPlace: Story = {
  args: { ...Guessed.args, lastPlace: [] },
};

export const PodiumNext: Story = {
  args: { ...Guessed.args, round: 10, podium: true, lastPlace: [] },
};

/** The pedestal row zooms to fit. */
export const EightPlayers: Story = {
  args: {
    ...Guessed.args,
    end: { kind: "guessed", by: "Maria Eduarda Albuquerque" },
    players: [
      ["Nina", 25],
      ["Bia", 14],
      ["Maria Eduarda Albuquerque", 20, 12],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
      ["Teca", 4],
      ["Gui", 2],
    ],
    hidden: [1, 2, 3, 4, 6, 8],
    lastPlace: ["Gui"],
  },
};

/** `tv-round-end-toll`: Nina earns all 8, then Bia takes 4 of them. */
export const Toll: Story = {
  args: {
    ...Guessed.args,
    end: {
      kind: "guessed",
      by: "Nina",
      tolls: [{ player: "Bia", points: 4 }],
    },
    players: [
      ["Bia", 18, 4],
      ["Nina", 21, 4],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
  },
};

/** Two players take their part together. Bia also made 3 letter points. */
export const TwoTolls: Story = {
  args: {
    ...Toll.args,
    end: {
      kind: "guessed",
      by: "Nina",
      tolls: [
        { player: "Bia", points: 4 },
        { player: "Leo", points: 2 },
      ],
    },
    players: [
      ["Bia", 18, 7],
      ["Nina", 19, 2],
      ["Rui", 12],
      ["Leo", 11, 2],
      ["Davi", 6],
    ],
  },
};

/** Bia's two Tolls count up as one. */
export const SamePlayerTwice: Story = {
  args: {
    ...Toll.args,
    end: {
      kind: "guessed",
      by: "Nina",
      tolls: [{ player: "Bia", points: 6 }],
    },
    players: [
      ["Bia", 20, 6],
      ["Nina", 19, 2],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
  },
};

/** Nina stays under the top score, so the 24 px limit never applies. */
export const TollEightPlayers: Story = {
  args: {
    ...Toll.args,
    end: {
      kind: "guessed",
      by: "Nina",
      tolls: [
        { player: "Leo", points: 4 },
        { player: "Bia", points: 2 },
      ],
    },
    players: [
      ["Maria Clara", 49],
      ["Guilherme", 41],
      ["Nina", 30, 2],
      ["Rui", 22],
      ["Ana", 12],
      ["Leo", 9, 4],
      ["Bia", 7, 2],
      ["Davi", 3],
    ],
  },
};

/** Two rows: Nina keeps the full height while her numbers count down. */
export const TollLongPhrase: Story = {
  args: {
    ...GuessedLongPhrase.args,
    end: {
      kind: "guessed",
      by: "Nina",
      tolls: [{ player: "Bia", points: 12 }],
    },
    players: [
      ["Bia", 26, 12],
      ["Nina", 29, 12],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
  },
};

/** Both bodies grow to the height their band needs. */
export const TollLowScores: Story = {
  args: {
    ...Toll.args,
    players: [
      ["Bia", 4, 4],
      ["Nina", 5, 4],
      ["Rui", 40],
      ["Leo", 9],
      ["Davi", 1],
    ],
  },
};

/** The last-place card lands on the pedestal that just took its part. */
export const TollPlayerLast: Story = {
  args: {
    ...Toll.args,
    players: [
      ["Bia", 5, 4],
      ["Nina", 21, 4],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
    lastPlace: ["Bia"],
  },
};

/** A 21:9 window: the stage widens; the copies must reach its sides. */
export const Wide2560: Story = {
  args: { ...Guessed.args, width: 2560, height: 1080 },
};

/** A 4:3 window: the stage grows taller; parts on the footer sit lower. */
export const Tall1440x1080: Story = {
  args: { ...Guessed.args, width: 1440, height: 1080 },
};
