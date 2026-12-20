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
  /** In turn order: name (also the id), score, points this round, Double's part of the letters. */
  players: [
    name: string,
    score: number,
    roundPoints?: number,
    doublePoints?: number,
  ][];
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
    players: players.map(([name, score, roundPoints = 0, doublePoints]) =>
      makePlayer(name, {
        name,
        score,
        roundPoints,
        ...(doublePoints !== undefined && { doublePoints }),
      }),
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

/** The design's scene: AEROPORTO with E, R, P, R hidden, for +8 over 3 letter points: the score counts from 17. */
export const Guessed: Story = {
  args: {
    end: { kind: "guessed", by: "Nina", points: 8 },
    players: [
      ["Bia", 14, 1],
      ["Nina", 25, 11],
      ["Rui", 12],
      ["Leo", 9, 1],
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
    end: { kind: "guessed", by: "Nina", points: 6 },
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

/** "+6" on each tile. */
export const GuessedAllOrNothing: Story = {
  args: {
    ...Guessed.args,
    end: { kind: "guessed", by: "Nina", points: 24 },
    players: [
      ["Bia", 14, 1],
      ["Nina", 41, 27],
      ["Rui", 12],
      ["Leo", 9, 1],
      ["Davi", 6],
    ],
  },
};

/** A save from before `end.points`: all of Nina's points land in the gold band. */
export const OlderSave: Story = {
  args: { ...Guessed.args, end: { kind: "guessed", by: "Nina" } },
};

/** Twelve tiles turn closer together, on two rows: badges inside the tiles. */
export const GuessedLongPhrase: Story = {
  args: {
    ...Guessed.args,
    end: { kind: "guessed", by: "Nina", points: 24 },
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
      ["Nina", 17, 2],
      ["Bia", 18, 4],
      ["Rui", 12, 1],
      ["Leo", 9, 1],
      ["Davi", 6, 1],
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
      ["Nina", 17, 3],
      ["Bia", 14, 1],
      ["Rui", 12],
      ["Leo", 9, 1],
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
    end: { kind: "guessed", by: "Maria Eduarda Albuquerque", points: 12 },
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
      points: 8,
      tolls: [{ player: "Bia", points: 4 }],
    },
    players: [
      ["Bia", 18, 5],
      ["Nina", 21, 7],
      ["Rui", 12],
      ["Leo", 9, 1],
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
      points: 8,
      tolls: [
        { player: "Bia", points: 4 },
        { player: "Leo", points: 2 },
      ],
    },
    players: [
      ["Bia", 18, 7],
      ["Nina", 19, 5],
      ["Rui", 12],
      ["Leo", 11, 3],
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
      points: 8,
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
      points: 8,
      tolls: [
        { player: "Leo", points: 4 },
        { player: "Bia", points: 2 },
      ],
    },
    players: [
      ["Maria Clara", 49],
      ["Guilherme", 41],
      ["Nina", 30, 5],
      ["Rui", 22, 1],
      ["Ana", 12],
      ["Leo", 9, 5],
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
      points: 24,
      tolls: [{ player: "Bia", points: 12 }],
    },
    players: [
      ["Bia", 26, 16],
      ["Nina", 29, 15],
      ["Rui", 12],
      ["Leo", 9, 3],
      ["Davi", 6],
    ],
  },
};

/** Nina and Leo need room for two bands, so Bia, just above them in the end, grows too. */
export const TollLowScores: Story = {
  args: {
    ...Toll.args,
    end: {
      kind: "guessed",
      by: "Nina",
      points: 8,
      tolls: [{ player: "Leo", points: 4 }],
    },
    players: [
      ["Bia", 7],
      ["Nina", 5, 5],
      ["Rui", 40, 3],
      ["Leo", 5, 5],
      ["Davi", 0],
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

/** `rd_dobro`, "Acertou com Dobro": the gold band grows to +8, then Double's opens with +8 and the score counts on to 33. */
export const Double: Story = {
  args: {
    ...Guessed.args,
    end: {
      kind: "guessed",
      by: "Nina",
      points: 16,
      doublePoints: 8,
      doubleTimes: 2,
    },
    players: [
      ["Bia", 15, 2, 1],
      ["Nina", 33, 19],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
  },
};

/** Nina's letters were doubled too: her Double band is there from the rise with +3, and counts on to +11. */
export const DoubleLettersAndWord: Story = {
  args: {
    ...Double.args,
    players: [
      ["Bia", 15, 2, 1],
      ["Nina", 37, 23, 3],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
  },
};

/** Only the letters were doubled: the band rises with the pedestal, and nothing is added after the gold one. */
export const DoubleLettersOnly: Story = {
  args: {
    ...Guessed.args,
    players: [
      ["Bia", 14, 1],
      ["Nina", 28, 14, 3],
      ["Rui", 12],
      ["Leo", 9, 1],
      ["Davi", 6],
    ],
  },
};

/** The Toll answer's example: a word of 8 at ×4. Gold +8, Double +3 to +27, then gold +4, Double +15 and Leo +16. */
export const DoubleToll: Story = {
  args: {
    ...Guessed.args,
    end: {
      kind: "guessed",
      by: "Nina",
      points: 32,
      tolls: [{ player: "Leo", points: 16 }],
      doublePoints: 12,
      doubleTimes: 4,
    },
    players: [
      ["Bia", 14, 1],
      ["Nina", 40, 22, 3],
      ["Rui", 12],
      ["Leo", 25, 16],
      ["Davi", 6],
    ],
  },
};

/** The design's exact example: a word of 8 at ×4, Nina's letters not doubled. Gold +8 and Double +24, then gold +4, Double +12 and Leo +16. */
export const DoubleTollExample: Story = {
  args: {
    ...DoubleToll.args,
    players: [
      ["Bia", 14, 1],
      ["Nina", 37, 19],
      ["Rui", 12],
      ["Leo", 25, 16],
      ["Davi", 6],
    ],
  },
};

/** The same 32 under two Tolls, which take 16 and 8: gold +8 to +2, Double +24 to +6. */
export const DoubleTwoTolls: Story = {
  args: {
    ...DoubleToll.args,
    end: {
      kind: "guessed",
      by: "Nina",
      points: 32,
      tolls: [
        { player: "Leo", points: 16 },
        { player: "Bia", points: 8 },
      ],
      doublePoints: 6,
      doubleTimes: 4,
    },
    players: [
      ["Bia", 22, 9],
      ["Nina", 30, 11],
      ["Rui", 12],
      ["Leo", 25, 16],
      ["Davi", 6],
    ],
  },
};

/** "Oito jogadores: dois Dobros antes do chute e um Pedágio". */
export const DoubleEightPlayers: Story = {
  args: {
    ...DoubleToll.args,
    players: [
      ["Maria Clara", 49],
      ["Nina", 44, 19],
      ["Guilherme", 41],
      ["Leo", 22, 18, 1],
      ["Rui", 21],
      ["Ana", 12],
      ["Bia", 7, 1],
      ["Davi", 3],
    ],
  },
};

/** Two rows: the tallest stack stays under the 284 px cap. */
export const DoubleLongPhrase: Story = {
  args: {
    ...GuessedLongPhrase.args,
    end: {
      kind: "guessed",
      by: "Nina",
      points: 48,
      doublePoints: 24,
      doubleTimes: 2,
    },
    players: [
      ["Bia", 14],
      ["Nina", 68, 54, 3],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ],
  },
};

/** "Ninguém acertou, com Dobro": the bands rise with the pedestals. */
export const NobodyDouble: Story = {
  args: {
    ...Nobody.args,
    players: [
      ["Nina", 20, 6, 3],
      ["Bia", 15, 2, 1],
      ["Rui", 12],
      ["Leo", 9, 1],
      ["Davi", 6],
    ],
  },
};

/** Bia's doubled letters take her past Nina. */
export const CompletedDouble: Story = {
  args: {
    ...Completed.args,
    players: [
      ["Nina", 17, 2],
      ["Bia", 18, 4, 2],
      ["Rui", 12, 1],
      ["Leo", 9, 1],
      ["Davi", 6, 1],
    ],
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
