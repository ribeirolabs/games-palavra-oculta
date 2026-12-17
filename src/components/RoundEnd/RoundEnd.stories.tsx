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
    nextRound: 4,
  },
} satisfies Meta<typeof RoundEnd>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The design's main board. */
export const Guessed: Story = {
  args: {
    end: { kind: "guessed", by: "Nina" },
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

/** "Todos ficaram de fora". */
export const Nobody: Story = {
  args: {
    end: { kind: "nobody" },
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
    nextRound: null,
    lastPlace: [],
  },
};

export const FirstRoundZeroes: Story = {
  args: {
    round: 1,
    nextRound: 2,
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
    lastPlace: ["Gui"],
  },
};

export const LongPhrase: Story = {
  args: {
    ...Guessed.args,
    tiles: tiles("quem não tem cão caça com gato"),
    prizePosition: 2,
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
