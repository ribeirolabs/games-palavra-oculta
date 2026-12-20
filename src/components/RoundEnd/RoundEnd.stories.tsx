import type { Meta, StoryObj } from "@storybook/react-vite";

import { RoundEnd, type RoundEndPlayer } from "./RoundEnd";

/** Every letter shown, as at round end. */
const tiles = (phrase: string) => [...phrase];

const players = (
  ...entries: [name: string, score: number, roundPoints?: number][]
): RoundEndPlayer[] =>
  entries.map(([name, score, roundPoints = 0]) => ({
    id: name,
    name,
    score,
    roundPoints,
  }));

const meta = {
  title: "Components/RoundEnd",
  component: RoundEnd,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div style={{ width: 1920, height: 1080 }}>
        <Story />
      </div>
    ),
  ],
  // The design's sample: AEROPORTO, prize on the T.
  args: {
    round: 3,
    tiles: tiles("aeroporto"),
    prizePosition: 7,
    podium: false,
  },
} satisfies Meta<typeof RoundEnd>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The design's main board: E, R, P, R raised with "+2". */
export const Guessed: Story = {
  args: {
    end: { kind: "guessed", by: "Nina" },
    revealed: [1, 2, 4, 6],
    players: players(
      ["Bia", 14],
      ["Nina", 25, 8],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ),
    lastPlace: ["Davi"],
  },
};

/** The star tile was hidden too: raised with "+2" in the star's place. */
export const GuessedPrizeRaised: Story = {
  args: {
    ...Guessed.args,
    revealed: [1, 4, 7],
    players: players(
      ["Bia", 14],
      ["Nina", 23, 6],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ),
  },
};

/** A save from before `phase.revealed`: the word draws flat. */
export const RevealedMissing: Story = {
  args: { ...Guessed.args, revealed: undefined },
};

/** "Palavra completada por letras": Bia went up a place, Nina down one. */
export const Completed: Story = {
  args: {
    end: { kind: "completed", by: "Bia" },
    players: players(
      ["Nina", 17, 0],
      ["Bia", 18, 4],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ),
    lastPlace: ["Davi"],
  },
};

/** "Todos ficaram de fora": raised, no "+2". */
export const Nobody: Story = {
  args: {
    end: { kind: "nobody" },
    revealed: [1, 2, 4, 6],
    players: players(
      ["Nina", 17],
      ["Bia", 14],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ),
    lastPlace: ["Davi"],
  },
};

export const TiedLast: Story = {
  args: {
    end: { kind: "guessed", by: "Nina" },
    revealed: [1, 2, 4, 6],
    players: players(
      ["Nina", 25, 8],
      ["Bia", 14],
      ["Rui", 12],
      ["Leo", 6],
      ["Davi", 6],
    ),
    lastPlace: ["Leo", "Davi"],
  },
};

export const BeforePodium: Story = {
  args: {
    ...Guessed.args,
    round: 10,
    podium: true,
    lastPlace: [],
  },
};

export const FirstRoundZeroes: Story = {
  args: {
    round: 1,
    end: { kind: "nobody" },
    players: players(["Nina", 0], ["Bia", 0], ["Rui", 0], ["Leo", 0]),
    lastPlace: [],
  },
};

/** The guesser has the longest name; the row zooms to fit. */
export const EightPlayers: Story = {
  args: {
    end: { kind: "guessed", by: "Maria Eduarda Albuquerque" },
    players: players(
      ["Nina", 25],
      ["Bia", 14],
      ["Maria Eduarda Albuquerque", 20, 12],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
      ["Teca", 4],
      ["Gui", 2],
    ),
    revealed: [1, 2, 3, 4, 6, 8],
    lastPlace: ["Gui"],
  },
};

const wrapped = {
  tiles: tiles("custar os olhos da cara"),
  revealed: [1, 3, 8, 10, 14, 17, 20, 22],
  prizePosition: null,
};

/** `tv-round-end-two-rows`: the stage's size from top 200, badges inside. Nina's +16 is 8 letters × 2. */
export const WrappedGuessed: Story = {
  args: {
    ...Guessed.args,
    ...wrapped,
    players: players(
      ["Bia", 14],
      ["Nina", 33, 16],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ),
  },
};

/** Two rows under the detail line: 0.466 from top 246, raised, no badge. */
export const WrappedNobody: Story = {
  args: { ...Nobody.args, ...wrapped },
};

/** Two rows under the detail line, flat. */
export const WrappedCompleted: Story = {
  args: { ...Completed.args, ...wrapped, revealed: undefined },
};

/** The two pedestal rows' zoom under a wrapped word. */
export const EightPlayersWrapped: Story = {
  args: {
    ...EightPlayers.args,
    ...wrapped,
    // 8 letters × 2
    players: players(
      ["Nina", 25],
      ["Bia", 14],
      ["Maria Eduarda Albuquerque", 24, 16],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
      ["Teca", 4],
      ["Gui", 2],
    ),
  },
};

/** Twelve letters turned over on two rows: badges on both. */
export const LongPhrase: Story = {
  args: {
    ...Guessed.args,
    tiles: tiles("quem não tem cão caça com gato"),
    prizePosition: 2,
    revealed: [1, 2, 6, 9, 10, 14, 18, 19, 20, 23, 27, 28],
    players: players(
      ["Bia", 14],
      ["Nina", 41, 24],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ),
  },
};

/** The widest one-row phrase: "+2" inside the tiles of a shrunk row. */
export const LongOneRow: Story = {
  args: {
    ...Guessed.args,
    tiles: tiles("meu malvado favorito"),
    prizePosition: 8,
    revealed: [1, 5, 9, 14, 18],
    // 5 letters × 2
    players: players(
      ["Bia", 14],
      ["Nina", 27, 10],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ),
  },
};

/** `tv-round-end-toll`: a word worth 8, Bia's Toll took half. */
export const GuessedToll: Story = {
  args: {
    ...Guessed.args,
    end: {
      kind: "guessed",
      by: "Nina",
      tolls: [{ player: "Bia", points: 4 }],
    },
    players: players(
      ["Bia", 18, 4],
      ["Nina", 21, 4],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ),
  },
};

/** Bia's band leaves out the 3 letter points she also made. */
export const TwoTolls: Story = {
  args: {
    ...GuessedToll.args,
    end: {
      kind: "guessed",
      by: "Nina",
      tolls: [
        { player: "Bia", points: 4 },
        { player: "Leo", points: 2 },
      ],
    },
    players: players(
      ["Bia", 18, 7],
      ["Nina", 19, 2],
      ["Rui", 12],
      ["Leo", 11, 2],
      ["Davi", 6],
    ),
  },
};

/** Bia's two Tolls add up in one band. */
export const SamePlayerTwice: Story = {
  args: {
    ...GuessedToll.args,
    end: {
      kind: "guessed",
      by: "Nina",
      tolls: [{ player: "Bia", points: 6 }],
    },
    players: players(
      ["Bia", 20, 6],
      ["Nina", 19, 2],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ),
  },
};

/** The design's third frame. */
export const EightPlayersTwoTolls: Story = {
  args: {
    ...GuessedToll.args,
    end: {
      kind: "guessed",
      by: "Nina",
      tolls: [
        { player: "Leo", points: 4 },
        { player: "Bia", points: 2 },
      ],
    },
    players: players(
      ["Maria Clara", 49],
      ["Guilherme", 41],
      ["Nina", 30, 2],
      ["Rui", 22],
      ["Ana", 12],
      ["Leo", 9, 4],
      ["Bia", 7, 2],
      ["Davi", 3],
    ),
  },
};

/** Under a two-row word. */
export const WrappedToll: Story = {
  args: {
    ...GuessedToll.args,
    ...wrapped,
    end: {
      kind: "guessed",
      by: "Nina",
      tolls: [{ player: "Bia", points: 8 }],
    },
    players: players(
      ["Bia", 22, 8],
      ["Nina", 25, 8],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ),
  },
};

/** Bia's band makes her taller than Rui and Leo, who have more points. */
export const LowScoresToll: Story = {
  args: {
    ...GuessedToll.args,
    players: players(
      ["Bia", 4, 4],
      ["Nina", 40, 4],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 1],
    ),
  },
};

/** The band and the last-place card on one pedestal. */
export const TollPlayerLast: Story = {
  args: {
    ...GuessedToll.args,
    players: players(
      ["Bia", 5, 4],
      ["Nina", 21, 4],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ),
    lastPlace: ["Bia"],
  },
};

/** The Toll player left the game: no band, and Nina keeps her reduced share. */
export const TollPlayerLeft: Story = {
  args: {
    ...GuessedToll.args,
    players: players(["Nina", 21, 4], ["Rui", 12], ["Leo", 9], ["Davi", 6]),
  },
};

/** The guesser left the game before the board showed. */
export const GuesserLeft: Story = {
  args: {
    ...Guessed.args,
    end: { kind: "guessed", by: "Gone" },
  },
};

/** Who found the last letter left the game. */
export const CompleterLeft: Story = {
  args: {
    ...Completed.args,
    end: { kind: "completed", by: "Gone" },
  },
};
