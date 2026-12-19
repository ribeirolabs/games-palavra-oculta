import type { Meta, StoryObj } from "@storybook/react-vite";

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
      turn: { player: "p1", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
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
