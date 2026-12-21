import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";

import type { CardId, GameState } from "../../engine/types";
import { publicView } from "../../engine/view";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { StageInfo, StagePlayers } from "./StageView";

const names = [
  "Bia",
  "Maria Eduarda",
  "Nina",
  "Davi",
  "Rui",
  "Leo",
  "Caio",
  "Lia",
];

const view = (count: number) =>
  publicView(
    makeState({
      settings: { ...sampleSettings },
      players: names
        .slice(0, count)
        .map((name, i) => makePlayer(`p${i}`, { name, score: i * 3 })),
      round: makeRound({ word: "queijo", category: "food" }),
      turn: { player: "p1" },
    }),
  );

const meta = {
  title: "Components/StageView",
  component: StagePlayers,
  args: { view: view(3), now: 0 },
  render: (args) => (
    <div className="flex w-[1920px] flex-col items-center gap-10 bg-iron-895 pb-10">
      <StagePlayers {...args} />
      <StageInfo view={args.view} />
    </div>
  ),
} satisfies Meta<typeof StagePlayers>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ThreePlayers: Story = {};

export const EightPlayers: Story = { args: { view: view(8) } };

/** Bia's cards, in the order played, on "aeroporto" with 7 of 9 letters hidden. */
const played = (cards: CardId[], state: Partial<GameState> = {}) =>
  publicView(
    makeState({
      players: ["bia", "leo"].map((id) => makePlayer(id)),
      round: makeRound({
        word: "aeroporto",
        category: "places",
        called: ["A", "T"],
        revealed: [0, 7],
      }),
      turn: { player: "bia" },
      phase: { kind: "turn" },
      effects: cards.map((card, i) => ({
        id: i + 1,
        card,
        from: "bia",
        on: "bia",
        sinceRound: 1,
        spent: false,
        slot: card === "double" ? 0 : 1,
      })),
      ...state,
    }),
  );

const icons = (root: HTMLElement) =>
  [...root.querySelectorAll('[data-part^="icon-"][aria-label]')].map((el) =>
    el.getAttribute("aria-label"),
  );

export const BetThenDouble: Story = {
  args: { view: played(["all-or-nothing", "double"]) },
  play: async ({ canvasElement }) => {
    await expect(icons(canvasElement)).toEqual([
      "Tudo ou nada valendo: ×3",
      "Dobro valendo: ×2",
    ]);
  },
};
export const DoubleThenBet: Story = {
  args: { view: played(["double", "all-or-nothing"]) },
  play: async ({ canvasElement }) => {
    await expect(icons(canvasElement)).toEqual([
      "Dobro valendo: ×2",
      "Tudo ou nada valendo: ×3",
    ]);
  },
};
/** One icon for both, in the first one's place. */
export const DoublesAroundBet: Story = {
  args: { view: played(["double", "all-or-nothing", "double"]) },
  play: async ({ canvasElement }) => {
    await expect(icons(canvasElement)).toEqual([
      "Dobro valendo: ×4",
      "Tudo ou nada valendo: ×3",
    ]);
  },
};
/** The value is the cutter's, so Bia's cards don't show beside it. */
export const CutInGuess: Story = {
  args: {
    view: played(["double", "all-or-nothing"], {
      phase: { kind: "cutInGuess", player: "leo" },
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(icons(canvasElement)).toEqual([]);
  },
};
