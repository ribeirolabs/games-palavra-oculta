import type { Meta, StoryObj } from "@storybook/react-vite";

import { publicView } from "../../engine/view";
import type { CardId, HeldCard, Player } from "../../engine/types";
import { makePlayer, makeState, sampleSettings } from "../../fixtures";
import { PlayerPanel } from "./PlayerPanel";

const up = (card: CardId, roundsLeft: number | null = null): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft,
});
const down = (card: CardId = "shield"): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

// The tv-round sample. Curse and Block have no `mark` hook yet, so the marks are
// set on the view's players, not from the state's effects.
const marks: Record<string, { cursed?: boolean; blocked?: boolean }> = {
  leo: { cursed: true },
  nina: { cursed: true },
  davi: { blocked: true },
};

const sample: Player[] = [
  makePlayer("bia", {
    name: "Bia",
    score: 14,
    hand: [down(), up("double")],
    wrongLetters: 1,
  }),
  makePlayer("leo", {
    name: "Leo",
    score: 9,
    hand: [up("card-steal")],
    wrongGuesses: 1,
    wrongLetters: 2,
  }),
  makePlayer("nina", {
    name: "Nina",
    score: 17,
    roundPoints: 4,
    streak: 1,
    hand: [up("block"), up("x-ray"), down()],
    wrongLetters: 1,
  }),
  makePlayer("davi", {
    name: "Davi",
    score: 6,
    hand: [down("reverse"), up("cut-in", 2)],
  }),
  makePlayer("rui", {
    name: "Rui",
    score: 12,
    hand: [up("x-ray"), up("curse"), down()],
    wrongGuesses: 2,
    wrongLetters: 3,
    out: true,
  }),
];

/** The players as the TV sees them. */
function view(players: Player[] = sample) {
  return publicView(
    makeState({
      players,
      settings: { ...sampleSettings, maxWrongLetters: 3 },
      turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    }),
  ).players.map((p) => ({ ...p, ...marks[p.id] }));
}

const [bia, leo, , davi, rui] = view();

const meta = {
  title: "Components/PlayerPanel",
  component: PlayerPanel,
  parameters: { layout: "fullscreen" },
  args: { player: bia!, layout: "tv", maxWrongLetters: 3 },
  decorators: (Story) => (
    <div className="w-480 texture-stone p-10">
      <Story />
    </div>
  ),
} satisfies Meta<typeof PlayerPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Plain: Story = {
  render: (args) => (
    <div className="flex items-start">
      {[bia!, leo!, davi!, rui!].map((p) => (
        <PlayerPanel key={p.id} {...args} player={p} />
      ))}
    </div>
  ),
};
