import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";

import { mask } from "../../engine/word";
import { WordGuessInput } from "./WordGuessInput";

const meta = {
  title: "Components/WordGuessInput",
  component: WordGuessInput,
  parameters: { layout: "fullscreen" },
  decorators: [
    // The Stage's word slot in single-screen.html.
    (Story, { args }) => (
      <div
        className={
          args.board?.look === "host"
            ? "texture-stone p-5"
            : "flex h-[390px] w-[1720px] items-center justify-center texture-stone"
        }
      >
        <Story />
      </div>
    ),
  ],
  args: {
    // "aeroporto" with A, O, O, T, O shown: E, R, P, R are hidden.
    tiles: mask("aeroporto", [0, 3, 5, 7, 8]),
    prizePosition: 7,
    value: "",
    onChange: fn(),
    onSubmit: fn(),
    onCancel: fn(),
  },
  // Every story types: the value starts from args and lives in state.
  render: function Render(args) {
    const [value, setValue] = useState(args.value);
    return (
      <WordGuessInput
        {...args}
        value={value}
        onChange={(next) => {
          args.onChange(next);
          setValue(next);
        }}
      />
    );
  },
} satisfies Meta<typeof WordGuessInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const PartlyFilled: Story = {
  args: { value: "ER" },
};

export const Full: Story = {
  args: { value: "ERPR" },
};

export const Phrase: Story = {
  args: {
    tiles: mask("pão de queijo", [1, 7]),
    prizePosition: 4,
    value: "PODE",
  },
};

export const PhraseFull: Story = {
  args: {
    tiles: mask("guarda-chuva", [1, 2, 5, 9, 11]),
    prizePosition: 8,
    value: "GRDCHV",
  },
};

export const LongPhrase: Story = {
  args: {
    tiles: mask("cada macaco no seu galho", [1, 3, 6, 8, 10, 13, 20, 23]),
    prizePosition: 17,
    value: "CDMCCN",
  },
};

// The prize on a hidden tile not typed yet: still the hidden prize look.
export const HiddenStar: Story = {
  args: {
    tiles: mask("aeroporto", [0, 3, 5, 8]),
    prizePosition: 6,
    value: "E",
  },
};

// The same tile once typed: gold like the others.
export const HiddenStarTyped: Story = {
  args: {
    tiles: mask("aeroporto", [0, 3, 5, 8]),
    prizePosition: 6,
    value: "ERPR",
  },
};

export const NothingRevealed: Story = {
  args: { tiles: mask("gato", []), prizePosition: 2 },
};

// Type (accents fold: "çá1 " adds C and A), Backspace, Enter only when
// full, Esc. See the Actions panel.
export const Interactive: Story = {};

/** The host panel's flat tiles, with the word hidden. */
export const Host: Story = {
  args: { board: { look: "host", word: "" }, value: "ER" },
};

/** The word shown: a typed letter wins over it, even a wrong one. */
export const HostWordShown: Story = {
  args: { board: { look: "host", word: "aeroporto" }, value: "EL" },
};

export const HostFull: Story = {
  args: { board: { look: "host", word: "" }, value: "ERPR" },
};
