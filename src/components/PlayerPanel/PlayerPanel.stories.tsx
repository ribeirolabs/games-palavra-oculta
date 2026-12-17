import type { Meta, StoryObj } from "@storybook/react-vite";

import { fn } from "storybook/test";

import { publicView } from "../../engine/view";
import type { CardId, HeldCard, Player, PublicTimer } from "../../engine/types";
import { makePlayer, makeState, sampleSettings } from "../../fixtures";
import { StreakTray } from "../StreakTray/StreakTray";
import { PlayerPanel, PlayerRow } from "./PlayerPanel";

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

const [bia, leo, nina, davi, rui] = view();

/** A turn timer at `now = 0` with `leftMs` to go, running or paused. */
function timer(leftMs: number, paused = false): PublicTimer {
  return {
    id: "1",
    kind: "turn",
    owner: null,
    durationMs: 60_000,
    endsAt: paused ? null : leftMs,
    remainingMs: leftMs,
  };
}

const meta = {
  title: "Components/PlayerPanel",
  component: PlayerPanel,
  parameters: { layout: "fullscreen" },
  args: {
    player: bia!,
    layout: "tv",
    maxWrongLetters: 3,
    onCardClick: fn(),
  },
  decorators: (Story) => (
    // The stage: 100 px margins, room below for the timer disc.
    <div className="w-480 texture-stone px-[100px] pb-28">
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

/** tv-round: Nina plays, cursed, +4, 75 % of her time left. */
export const TvRow: Story = {
  render: (args) => (
    <PlayerRow>
      <PlayerPanel {...args} player={bia!} />
      <PlayerPanel {...args} player={leo!} />
      <PlayerPanel
        {...args}
        player={nina!}
        role="current"
        turnTimer={timer(45_000)}
        now={0}
        streak={<StreakTray streak={1} length={3} />}
      />
      <PlayerPanel {...args} player={davi!} role="next" />
      <PlayerPanel {...args} player={rui!} />
    </PlayerRow>
  ),
};

/** host-panel's left column: Bia's cards open their details. */
export const Admin: Story = {
  args: { layout: "admin" },
  decorators: (Story) => (
    <div className="flex w-[372px] flex-col gap-2 bg-iron-910 p-5">
      <Story />
    </div>
  ),
  render: (args) => (
    <>
      {view().map((p) => (
        <PlayerPanel
          key={p.id}
          {...args}
          player={p}
          role={
            p.id === "nina" ? "current" : p.id === "davi" ? "next" : undefined
          }
          streak={
            <StreakTray streak={p.streak ?? 0} length={3} size="compact" />
          }
          onCardClick={p.id === "bia" ? args.onCardClick : undefined}
        />
      ))}
    </>
  ),
};
