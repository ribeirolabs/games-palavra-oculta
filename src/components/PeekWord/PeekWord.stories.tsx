import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";

import type { Letter } from "../../engine/types";
import { mask, positionsOf } from "../../engine/word";
import { PeekWord } from "./PeekWord";

function tilesOf(word: string, letters: Letter[]) {
  return mask(
    word,
    letters.flatMap((letter) => positionsOf(word, letter)),
  );
}

const meta = {
  title: "Components/PeekWord",
  component: PeekWord,
  parameters: { layout: "fullscreen" },
  args: {
    word: "aeroporto",
    tiles: tilesOf("aeroporto", ["A", "O", "T"]),
    prizePosition: 7,
    showing: false,
    onHoldChange: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof PeekWord>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The DOM has no letter of the word. */
export const Warning: Story = {};

export const Showing: Story = { args: { showing: true } };

/** Hold the button or Enter: the word shows. Let go or switch window: it hides. */
export const Interactive: Story = {
  render: function Render(args) {
    const [showing, setShowing] = useState(false);
    return (
      <PeekWord
        {...args}
        showing={showing}
        onHoldChange={(holding) => {
          args.onHoldChange(holding);
          setShowing(holding);
        }}
      />
    );
  },
};

export const LongPhrase: Story = {
  args: {
    word: "pão de queijo com café coado",
    tiles: tilesOf("pão de queijo com café coado", ["A", "E", "O"]),
    prizePosition: 2,
    showing: true,
  },
};

export const Hyphen: Story = {
  args: {
    word: "bem-te-vi",
    tiles: tilesOf("bem-te-vi", ["E"]),
    prizePosition: null,
    showing: true,
  },
};

/** Start of a round: every tile dashed. */
export const AllHidden: Story = {
  args: { tiles: tilesOf("aeroporto", []), showing: true },
};

/** The prize position still hidden draws as hidden. */
export const PrizeHidden: Story = {
  args: { tiles: tilesOf("aeroporto", ["A", "O"]), showing: true },
};
