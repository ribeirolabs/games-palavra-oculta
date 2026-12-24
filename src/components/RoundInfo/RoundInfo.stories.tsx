import type { Meta, StoryObj } from "@storybook/react-vite";

import type { ValueIcon } from "../ValueIcons/icons";
import { ValueIcons } from "../ValueIcons/ValueIcons";
import { RoundInfo } from "./RoundInfo";

const meta = {
  title: "Components/RoundInfo",
  component: RoundInfo,
  decorators: [
    (Story) => (
      <div className="w-[1720px] py-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RoundInfo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Points: Story = {
  args: {
    hint: "Lugar",
    round: 3,
    gameEnd: { kind: "points", target: 50 },
    worth: 8,
  },
};

export const Rounds: Story = {
  args: {
    hint: "Comida ou bebida",
    round: 3,
    gameEnd: { kind: "rounds", rounds: 10 },
    worth: 12,
  },
};

export const Endless: Story = {
  args: { hint: "Animal", round: 14, gameEnd: { kind: "endless" }, worth: 6 },
};

export const HintOff: Story = {
  args: { ...Points.args, hint: null },
};

export const LongHint: Story = {
  args: {
    hint: "Expressão brasileira",
    round: 10,
    gameEnd: { kind: "rounds", rounds: 10 },
    worth: 22,
  },
};

export const BigNumbers: Story = {
  args: {
    hint: "Lugar",
    round: 27,
    gameEnd: { kind: "points", target: 200 },
    worth: 40,
  },
};

const double: ValueIcon = { place: "waiting", times: 2 };
const bet: ValueIcon = { place: "bet", closed: false };

/** tv-double-waiting: the icon takes no width, so the line stays where it was. */
export const Double: Story = {
  args: {
    ...Points.args,
    worth: 28,
    worthIcons: <ValueIcons icons={[double]} size="stage" />,
  },
};
export const Bet: Story = {
  args: {
    ...Points.args,
    worth: 24,
    worthIcons: <ValueIcons icons={[bet]} size="stage" />,
  },
};
export const BetClosed: Story = {
  args: {
    ...Points.args,
    worthIcons: (
      <ValueIcons icons={[{ place: "bet", closed: true }]} size="stage" />
    ),
  },
};
/** The longest line there is. */
export const LongestWithBoth: Story = {
  args: {
    hint: "Expressão brasileira",
    round: 10,
    gameEnd: { kind: "points", target: 100 },
    worth: 168,
    worthIcons: (
      <ValueIcons icons={[{ ...double, times: 4 }, bet]} size="stage" />
    ),
  },
};
