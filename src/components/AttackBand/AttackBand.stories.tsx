import type { Meta, StoryObj } from "@storybook/react-vite";

import { mask } from "../../engine/word";
import { AttackBand } from "./AttackBand";

const meta = {
  title: "Components/AttackBand",
  component: AttackBand,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="relative h-[1080px] w-[1920px] texture-stone">
        <Story />
      </div>
    ),
  ],
  args: { tiles: mask("abacaxi", [0, 3]), prizePosition: 5 },
} satisfies Meta<typeof AttackBand>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Word: Story = {};

export const LongPhrase: Story = {
  args: { tiles: mask("cada macaco no seu galho", [0, 2, 5]) },
};
