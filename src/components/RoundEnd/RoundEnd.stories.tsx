import type { Meta, StoryObj } from "@storybook/react-vite";

import { expect, within } from "storybook/test";

import { RoundEnd, type RoundEndPlayer } from "./RoundEnd";

/** Every letter shown, as at round end. */
const tiles = (phrase: string) => [...phrase];

/** Name (also the id), score, points this round and Double's part of the letters. */
const players = (
  ...entries: [
    name: string,
    score: number,
    roundPoints?: number,
    doublePoints?: number,
  ][]
): RoundEndPlayer[] =>
  entries.map(([name, score, roundPoints = 0, doublePoints]) => ({
    id: name,
    name,
    score,
    roundPoints,
    ...(doublePoints !== undefined && { doublePoints }),
  }));

/** Every pedestal's content fits the height it was given. */
const fits: Story["play"] = async ({ canvasElement }) => {
  for (const score of canvasElement.querySelectorAll('[data-part="score"]')) {
    const body = score.parentElement!;
    const name = body.parentElement!.textContent;
    // The height may be fractional; scrollHeight is rounded.
    await expect(body.scrollHeight, name).toBeLessThanOrEqual(
      Math.ceil(parseFloat(body.style.height)),
    );
  }
};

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
    end: { kind: "guessed", by: "Nina", points: 8 },
    revealed: [1, 2, 4, 6],
    players: players(
      ["Bia", 14, 1],
      ["Nina", 25, 11],
      ["Rui", 12],
      ["Leo", 9, 1],
      ["Davi", 6],
    ),
    lastPlace: ["Davi"],
  },
};

/** The star tile was hidden too: raised with "+2" in the star's place. */
export const GuessedPrizeRaised: Story = {
  args: {
    ...Guessed.args,
    end: { kind: "guessed", by: "Nina", points: 6 },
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

/** "Com um Dobro": "+4" on each tile; the gold band +8 and Double's +8. */
export const GuessedDouble: Story = {
  args: {
    ...Guessed.args,
    end: {
      kind: "guessed",
      by: "Nina",
      points: 16,
      doublePoints: 8,
      doubleTimes: 2,
    },
    players: players(
      ["Bia", 14, 1],
      ["Nina", 33, 19],
      ["Rui", 12],
      ["Leo", 9, 1],
      ["Davi", 6],
    ),
  },
  play: fits,
};

/** A save from before Double's band: the doubled word stays in the gold band. */
export const SaveBeforeDoubleBand: Story = {
  args: {
    ...GuessedDouble.args,
    end: { kind: "guessed", by: "Nina", points: 16 },
  },
};

/** "Uma letra sem Dobro, depois um Dobro que pegou outra letra e a palavra". */
export const GuessedMixedDouble: Story = {
  args: {
    ...GuessedDouble.args,
    players: players(
      ["Bia", 15, 2, 1],
      ["Nina", 37, 23, 3],
      ["Rui", 12],
      ["Leo", 9],
      ["Davi", 6],
    ),
  },
  play: fits,
};

/** "Com Tudo ou nada": "+6" on each tile. */
export const GuessedAllOrNothing: Story = {
  args: {
    ...Guessed.args,
    end: { kind: "guessed", by: "Nina", points: 24 },
    players: players(
      ["Bia", 14, 1],
      ["Nina", 41, 27],
      ["Rui", 12],
      ["Leo", 9, 1],
      ["Davi", 6],
    ),
  },
};

/** Two Doubles and All or Nothing: the highest values, "+24" on each tile. */
export const GuessedHighest: Story = {
  args: {
    ...Guessed.args,
    end: {
      kind: "guessed",
      by: "Nina",
      points: 96,
      doublePoints: 72,
      doubleTimes: 4,
    },
    players: players(
      ["Bia", 14, 1],
      ["Nina", 113, 99],
      ["Rui", 12],
      ["Leo", 9, 1],
      ["Davi", 6],
    ),
  },
  play: fits,
};

/** Bia lost her round's points on All or Nothing: no grey band for her. */
export const WipedPoints: Story = {
  args: {
    ...Guessed.args,
    players: players(
      ["Bia", 13, 0],
      ["Nina", 25, 11],
      ["Rui", 12, 2],
      ["Leo", 9, 1],
      ["Davi", 6],
    ),
  },
};

/** A save from before `end.points`: one gold band with all of Nina's points, "+2" on the tiles. */
export const OlderSave: Story = {
  args: { ...Guessed.args, end: { kind: "guessed", by: "Nina" } },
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
      ["Nina", 17, 2],
      ["Bia", 18, 4],
      ["Rui", 12, 1],
      ["Leo", 9, 1],
      ["Davi", 6, 1],
    ),
    lastPlace: ["Davi"],
  },
};

/** Bia's letters were doubled: Letras +2 and Double +2. */
export const CompletedDouble: Story = {
  args: {
    ...Completed.args,
    players: players(
      ["Nina", 17, 2],
      ["Bia", 18, 4, 2],
      ["Rui", 12, 1],
      ["Leo", 9, 1],
      ["Davi", 6, 1],
    ),
  },
  play: fits,
};

/** "Todos ficaram de fora": raised, no "+2". */
export const Nobody: Story = {
  args: {
    end: { kind: "nobody" },
    revealed: [1, 2, 4, 6],
    players: players(
      ["Nina", 17, 3],
      ["Bia", 14, 1],
      ["Rui", 12],
      ["Leo", 9, 1],
      ["Davi", 6],
    ),
    lastPlace: ["Davi"],
  },
};

/** The host skipped the word: nobody "ficou de fora". */
export const Skipped: Story = {
  args: { ...Nobody.args, end: { kind: "nobody", skipped: true } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/A palavra foi pulada/)).toBeVisible();
  },
};

export const TiedLast: Story = {
  args: {
    end: { kind: "guessed", by: "Nina", points: 8 },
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
    end: { kind: "guessed", by: "Maria Eduarda Albuquerque", points: 12 },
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
    end: { kind: "guessed", by: "Nina", points: 16 },
    players: players(
      ["Bia", 14, 4],
      ["Nina", 28, 19],
      ["Rui", 12],
      ["Leo", 9, 3],
      ["Davi", 6, 1],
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
    end: {
      kind: "guessed",
      by: "Maria Eduarda Albuquerque",
      points: 16,
    },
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
    end: { kind: "guessed", by: "Nina", points: 24 },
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
    end: { kind: "guessed", by: "Nina", points: 10 },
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
      points: 8,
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
      points: 8,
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
      points: 8,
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

/** "Oito jogadores, dois Pedágios": Rui and Ana are raised to Nina's and Leo's 216. */
export const EightPlayersTwoTolls: Story = {
  args: {
    ...GuessedToll.args,
    end: {
      kind: "guessed",
      by: "Nina",
      points: 8,
      tolls: [
        { player: "Leo", points: 4 },
        { player: "Bia", points: 2 },
      ],
    },
    players: players(
      ["Maria Clara", 49],
      ["Guilherme", 41],
      ["Nina", 30, 5],
      ["Rui", 22, 1],
      ["Ana", 12],
      ["Leo", 9, 5],
      ["Bia", 7, 2],
      ["Davi", 3],
    ),
  },
  // Level neighbours, by the heights' rules. `offsetHeight` leaves out the row's zoom.
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const height = (name: string) => {
      const column = canvas.getByText(name).parentElement!.parentElement!;
      return (column.children[2] as HTMLElement).offsetHeight;
    };
    for (const name of ["Nina", "Rui", "Ana", "Leo"])
      await expect(height(name), name).toBe(216);
    await expect(height("Bia")).toBe(158);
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
      points: 16,
      tolls: [{ player: "Bia", points: 8 }],
    },
    players: players(
      ["Bia", 22, 12],
      ["Nina", 25, 11],
      ["Rui", 12],
      ["Leo", 9, 3],
      ["Davi", 6],
    ),
  },
};

/** "Pontuação perto de zero": Nina and Leo tie with two bands each, Davi has 0. */
export const LowScoresToll: Story = {
  args: {
    ...GuessedToll.args,
    end: {
      kind: "guessed",
      by: "Nina",
      points: 8,
      tolls: [{ player: "Leo", points: 4 }],
    },
    players: players(
      ["Bia", 31],
      ["Nina", 5, 5],
      ["Rui", 40, 3],
      ["Leo", 5, 5],
      ["Davi", 0],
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

/** The Toll player left the game: Nina keeps her reduced share, and the tiles their points. */
export const TollPlayerLeft: Story = {
  args: {
    ...GuessedToll.args,
    players: players(["Nina", 21, 7], ["Rui", 12], ["Leo", 9, 1], ["Davi", 6]),
  },
};

/** The guesser left the game before the board showed: the others keep their bands, and the tiles their points. */
export const GuesserLeft: Story = {
  args: {
    ...Guessed.args,
    end: { kind: "guessed", by: "Gone", points: 8 },
    players: players(["Bia", 14, 1], ["Rui", 12], ["Leo", 9, 1], ["Davi", 6]),
  },
};

/** Who found the last letter left the game. */
export const CompleterLeft: Story = {
  args: {
    ...Completed.args,
    end: { kind: "completed", by: "Gone" },
  },
};

/** "Ninguém acertou, com Dobro": Double's part of the letters stays. */
export const NobodyDouble: Story = {
  args: {
    ...Nobody.args,
    players: players(
      ["Nina", 20, 6, 3],
      ["Bia", 15, 2, 1],
      ["Rui", 12],
      ["Leo", 9, 1],
      ["Davi", 6],
    ),
  },
  play: fits,
};

/** "Frase em duas linhas, com Dobro": the tallest stack fits under two rows. */
export const WrappedDouble: Story = {
  args: {
    ...WrappedGuessed.args,
    end: {
      kind: "guessed",
      by: "Nina",
      points: 32,
      doublePoints: 16,
      doubleTimes: 2,
    },
    players: players(
      ["Bia", 14, 4],
      ["Nina", 47, 38, 3],
      ["Rui", 12],
      ["Leo", 9, 3],
      ["Davi", 6, 1],
    ),
  },
  play: fits,
};

/** "Oito jogadores: dois Dobros antes do chute e um Pedágio": Leo's own letter was doubled too. */
export const EightPlayersDoubleToll: Story = {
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
    players: players(
      ["Maria Clara", 49],
      ["Nina", 44, 19],
      ["Guilherme", 41],
      ["Leo", 22, 18, 1],
      ["Rui", 21],
      ["Ana", 12],
      ["Bia", 7, 1],
      ["Davi", 3],
    ),
  },
  play: fits,
};
