import type { Meta, StoryObj } from "@storybook/react-vite";

import { mask } from "../../engine/word";
import { WordBoard } from "./WordBoard";

const meta = {
  title: "Components/WordBoard",
  component: WordBoard,
} satisfies Meta<typeof WordBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

const range = (n: number) => [...Array(n).keys()];

// Positions are indexes into the word, spaces and hyphens included.
export const TvRound: Story = {
  args: {
    look: "stage",
    tiles: mask("aeroporto", [0, 3, 5, 7, 8]),
    prizePosition: 7,
  },
};

export const ShortWord: Story = {
  args: { look: "stage", tiles: mask("gato", []), prizePosition: 2 },
};

export const HiddenStar: Story = {
  args: {
    look: "stage",
    tiles: mask("aeroporto", [0, 3, 5, 8]),
    prizePosition: 7,
  },
};

export const FullyRevealed: Story = {
  args: {
    look: "stage",
    tiles: mask("aeroporto", range(9)),
    prizePosition: 7,
  },
};

export const Phrase: Story = {
  args: {
    look: "stage",
    tiles: mask("pão de queijo", [1, 7]),
    prizePosition: 4,
  },
};

export const Hyphen: Story = {
  args: {
    look: "stage",
    tiles: mask("guarda-chuva", [1, 2, 5, 9, 11]),
    prizePosition: 8,
  },
};

export const LongPhrase: Story = {
  args: {
    look: "stage",
    tiles: mask("cada macaco no seu galho", [1, 3, 6, 8, 10, 13, 20, 23]),
    prizePosition: 17,
  },
};

export const SmallStrip: Story = {
  args: {
    look: "stage",
    tiles: mask("aeroporto", [0, 3, 5, 7, 8]),
    prizePosition: 7,
    maxWidth: 730,
  },
};

export const Host: Story = {
  args: {
    look: "host",
    word: "aeroporto",
    tiles: mask("aeroporto", [0, 3, 5, 7, 8]),
    prizePosition: 7,
  },
};

export const HostHiddenStar: Story = {
  args: {
    look: "host",
    word: "aeroporto",
    tiles: mask("aeroporto", [0, 3, 5, 8]),
    prizePosition: 7,
  },
};

export const HostLongPhrase: Story = {
  args: {
    look: "host",
    word: "cada macaco no seu galho",
    tiles: mask("cada macaco no seu galho", [1, 3, 6, 8, 10, 13, 20, 23]),
    prizePosition: 17,
  },
  decorators: [
    (Story) => (
      <div className="w-[870px]">
        <Story />
      </div>
    ),
  ],
};

export const HostHyphen: Story = {
  args: {
    look: "host",
    word: "guarda-chuva",
    tiles: mask("guarda-chuva", [1, 2, 5, 9, 11]),
    prizePosition: 8,
  },
};
