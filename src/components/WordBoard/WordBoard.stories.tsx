import type { Meta, StoryObj } from "@storybook/react-vite";

import { mask } from "../../engine/word";
import { WordBoard } from "./WordBoard";

const meta = {
  title: "Components/WordBoard",
  component: WordBoard,
} satisfies Meta<typeof WordBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TvRound: Story = {
  args: {
    look: "stage",
    tiles: mask("aeroporto", [0, 3, 5, 7, 8]),
    prizePosition: 7,
  },
};
