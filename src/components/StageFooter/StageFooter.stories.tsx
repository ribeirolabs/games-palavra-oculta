import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";

import type {
  CardId,
  Letter,
  LetterState,
  PublicCard,
} from "../../engine/types";
import { Stage } from "../Stage/Stage";
import { StageFooter } from "./StageFooter";

function letters(states: Partial<Record<Letter, LetterState>> = {}) {
  return Object.fromEntries(
    [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((l) => [
      l,
      states[l as Letter] ?? "unused",
    ]),
  ) as Record<Letter, LetterState>;
}

const up = (card: CardId, roundsLeft: number | null = null): PublicCard => ({
  faceDown: false,
  card,
  roundsLeft,
});
const down: PublicCard = { faceDown: true };

// The tv-round sample: A, O, T in the word, M, N, S not.
const round = {
  A: "correct",
  O: "correct",
  T: "correct",
  M: "wrong",
  N: "wrong",
  S: "wrong",
} as const;

const meta = {
  title: "Components/StageFooter",
  component: StageFooter,
  parameters: { layout: "fullscreen" },
  args: { letters: letters(round), hand: [up("block"), up("x-ray"), down] },
  render: (args) => (
    <div className="h-[296px] w-[1920px]">
      <StageFooter {...args} />
    </div>
  ),
} satisfies Meta<typeof StageFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TvRound: Story = {};

export const FullHand: Story = {
  args: { hand: [up("double"), up("all-or-nothing", 2), up("x-ray")] },
};

export const EmptyHand: Story = { args: { hand: [] } };

export const OneCard: Story = { args: { hand: [up("block")] } };

/** The backs show only "Defesa": the DOM carries no defense id. */
export const FaceDownDefense: Story = {
  args: { hand: [down, down, up("x-ray")] },
};

export const BannedLetter: Story = {
  args: { letters: letters({ ...round, U: "banned" }), onLetter: fn() },
};

/** Removed by Remove 3 Letters: drawn as wrong. */
export const RemovedLetters: Story = {
  args: {
    letters: letters({ ...round, K: "removed", W: "removed", Y: "removed" }),
  },
};

export const Clickable: Story = {
  args: { onLetter: fn(), onCardClick: fn() },
};

/** single-screen "Chute": used letters fade and the cards' side goes dark. */
export const Dimmed: Story = {
  args: { onLetter: fn(), onCardClick: fn(), dimmed: true },
};

export const InStage: Story = {
  render: (args) => (
    <div className="h-[1080px] w-[1920px]">
      <Stage
        players={null}
        word={null}
        info={null}
        footer={<StageFooter {...args} />}
      />
    </div>
  ),
};
