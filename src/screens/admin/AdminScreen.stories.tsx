import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";

import { defaultSettings } from "../../engine/actions/lobby";
import { reduce } from "../../engine/reduce";
import { startTimer } from "../../engine/timer";
import type {
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  Player,
} from "../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { AdminScreen } from "./AdminScreen";

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const down = (card: CardId = "shield"): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

const players: Player[] = [
  makePlayer("bia", { name: "Bia", score: 14, hand: [down(), up("double")] }),
  makePlayer("leo", {
    name: "Leo",
    score: 9,
    hand: [up("card-steal")],
    wrongGuesses: 1,
    wrongLetters: 1,
    streak: 2,
  }),
  makePlayer("nina", {
    name: "Nina",
    score: 17,
    hand: [up("remove-1-letter"), up("block"), down()],
    streak: 1,
  }),
  makePlayer("davi", { name: "Davi", score: 6, hand: [down("reverse")] }),
  makePlayer("rui", {
    name: "Rui",
    score: 12,
    hand: [up("x-ray")],
    wrongGuesses: 2,
    out: true,
  }),
];

const effect = (id: number, card: CardId, on: string): ActiveEffect => ({
  id,
  card,
  from: "leo",
  on,
  sinceRound: 1,
  spent: false,
});

/** Nina to play in split mode, `leftMs` of 60 s on her clock. "salvador" with four letters hidden: Vale 8. */
function game(overrides?: Partial<GameState>, leftMs = 45_000): GameState {
  const state = makeState({
    settings: { ...sampleSettings, screenMode: "split", maxWrongLetters: 3 },
    players,
    round: makeRound({
      word: "salvador",
      category: "places",
      revealed: [0, 1, 2, 4],
      called: ["S", "A", "L", "E", "I"],
      prizePosition: 6,
      startingPlayer: "bia",
    }),
    turn: { player: "nina", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
    roundNumber: 3,
    nextId: 10,
    ...overrides,
  });
  return startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    Date.now() - (60_000 - leftMs),
  );
}

const meta = {
  title: "Screens/Admin",
  component: AdminScreen,
  parameters: { layout: "fullscreen" },
  args: { state: game(), dispatch: fn() },
} satisfies Meta<typeof AdminScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The main board: Remove 1 Letter has Jogar (Double has no card file yet), Block (needs a target) doesn't. */
export const Turn: Story = {};

export const TimerAtZero: Story = {
  args: { state: game({}, 0) },
};

export const Paused: Story = {
  args: { state: game({ pauseReasons: ["manual"] }) },
};

export const LetterLimited: Story = {
  args: {
    state: game({
      players: players.map((p) =>
        p.id === "nina" ? { ...p, wrongLetters: 3 } : p,
      ),
    }),
  },
};

/** Eight rows scroll in the column; the word and center stay put. */
export const EightPlayers: Story = {
  args: {
    state: game({
      players: [
        ...players,
        makePlayer("caio", { name: "Caio", score: 3, hand: [up("curse")] }),
        makePlayer("lia", { name: "Lia", score: 8 }),
        makePlayer("teo", { name: "Teo", score: 1, hand: [down(), down()] }),
      ],
    }),
  },
};

export const LongNames: Story = {
  args: {
    state: game({
      players: players.map((p) =>
        p.id === "nina" ? { ...p, name: "Maria Eduarda Albuquerque" } : p,
      ),
    }),
  },
};

export const LongPhrase: Story = {
  args: {
    state: game({
      round: makeRound({
        word: "quem não tem cão caça com gato",
        category: "expressions",
        called: ["M", "O"],
        revealed: [3, 7, 11, 15, 23, 24, 29],
      }),
    }),
  },
};

export const HintsOff: Story = {
  args: {
    state: game({
      settings: {
        ...sampleSettings,
        screenMode: "split",
        maxWrongLetters: 3,
        hints: false,
      },
    }),
  },
};

export const CursedBlockedOut: Story = {
  args: {
    state: game({
      effects: [
        effect(1, "curse", "nina"),
        effect(2, "block", "davi"),
        effect(3, "curse", "bia"),
        effect(4, "block", "bia"),
      ],
    }),
  },
};

/** With the shop on the view has no streaks, so no trays. */
export const ShopOn: Story = {
  args: {
    state: game({
      settings: {
        ...sampleSettings,
        screenMode: "split",
        maxWrongLetters: 3,
        shop: true,
      },
    }),
  },
};

/** Davi answers Nina's Curse; the center waits for wire-reaction. */
export const Answering: Story = {
  args: {
    state: game({
      phase: {
        kind: "reaction",
        attack: { card: "curse", from: "nina", target: "davi", chain: [] },
      },
    }),
  },
};

/** Nina's Block is open on the TV; the center waits for wire-card-details. */
export const CardOnTv: Story = {
  args: {
    state: game({ cardDetails: { owner: "nina", index: 1 } }),
  },
};

/** Davi buys; the center waits for wire-shop. */
export const ShopBuyer: Story = {
  args: {
    state: {
      ...game({
        settings: { ...sampleSettings, screenMode: "split", shop: true },
        phase: {
          kind: "shop",
          order: ["rui", "davi", "bia"],
          index: 1,
          option: null,
        },
        turn: null,
      }),
      turnTimer: null,
    },
  },
};

const lobby = makeState({
  phase: { kind: "lobby" },
  round: null,
  turn: null,
  roundNumber: 0,
  settings: { ...defaultSettings, screenMode: "split" },
  players: ["Bia", "Leo", "Nina", "Davi", "Rui"].map((name, i) =>
    makePlayer(`p${i + 1}`, { name }),
  ),
  nextId: 6,
});

/** Reduces every action, so a whole word can be played from the admin. */
export const Live: Story = {
  render: function Render() {
    const [state, setState] = useState(() =>
      reduce(lobby, {
        type: "createGame",
        now: Date.now(),
        seed: Math.random(),
      }),
    );
    return (
      <AdminScreen
        state={state}
        dispatch={(action) =>
          setState((s) =>
            reduce(s, { ...action, now: Date.now(), seed: Math.random() }),
          )
        }
      />
    );
  },
};
