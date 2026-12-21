import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect } from "storybook/test";

import { defenses } from "../../engine/deck";
import { setPauseReason, startTimer } from "../../engine/timer";
import type {
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  Letter,
  Player,
  RoundState,
} from "../../engine/types";
import { positionsOf } from "../../engine/word";
import { t } from "../../i18n";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { pointsAre } from "../../fixtures/anim-double";
import { davisPressure } from "../../fixtures/card-pressure-anytime";
import { TvScreen } from "./TvScreen";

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

/** A round with `word`, its `letters` called; the ones in the word are revealed. */
function round(word: string, letters: string, overrides?: Partial<RoundState>) {
  const called = [...letters.toUpperCase()] as Letter[];
  return makeRound({
    word,
    called,
    revealed: called.flatMap((letter) => positionsOf(word, letter)),
    startingPlayer: "bia",
    ...overrides,
  });
}

const effect = (card: CardId, on: string, id: number): ActiveEffect => ({
  id,
  card,
  from: "bia",
  on,
  sinceRound: 3,
  spent: false,
});

// The tv-round sample: Nina to play, Davi next, Rui out.
const players: Player[] = [
  makePlayer("bia", { name: "Bia", score: 14, hand: [down(), up("double")] }),
  makePlayer("leo", { name: "Leo", score: 9, hand: [up("card-steal")] }),
  makePlayer("nina", {
    name: "Nina",
    score: 17,
    roundPoints: 4,
    streak: 1,
    wrongLetters: 1,
    wrongGuesses: 1,
    hand: [up("block"), up("x-ray"), down()],
  }),
  makePlayer("davi", {
    name: "Davi",
    score: 6,
    hand: [down("reverse"), up("pressure")],
  }),
  makePlayer("rui", { name: "Rui", score: 12, out: true }),
];

type Build = (now: number) => GameState;

/** A game on Nina's turn, with `secondsLeft` of 60 on her timer. */
const game =
  (overrides?: Partial<GameState>, secondsLeft = 45): Build =>
  (now) =>
    startTimer(
      makeState({
        settings: { ...sampleSettings, screenMode: "split" },
        players,
        round: round("aeroporto", "aotmns", {
          category: "places",
          prizePosition: 4,
        }),
        roundNumber: 3,
        turn: { player: "nina" },
        nextId: 100,
        ...overrides,
      }),
      "turnTimer",
      { kind: "turn", owner: "nina", durationMs: 60_000 },
      now - (60 - secondsLeft) * 1000,
    );

/** Builds the state once, at the story's first render, so the timer counts down live. */
function Live({ build }: { build: Build }) {
  const [state] = useState(() => build(Date.now()));
  return <TvScreen state={state} />;
}

const live = (build: Build): Story => ({
  render: () => <Live build={build} />,
});

const meta = {
  title: "Screens/TV",
  component: TvScreen,
  parameters: { layout: "fullscreen" },
  args: { state: null },
} satisfies Meta<typeof TvScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nothing set up yet: "Já vai começar". */
export const NoGame: Story = {};

/** The host is in the lobby: still "Já vai começar". */
export const Lobby: Story = {
  args: {
    state: makeState({
      phase: { kind: "lobby" },
      round: null,
      turn: null,
      roundNumber: 0,
    }),
  },
};

/** The tv-round board. */
export const Turn = live(game());

/** Red bar and the countdown. */
export const LastSeconds = live(game({}, 12));

/** The host's pause: a grey bar, frozen at 45 s. */
export const Paused = live((now) => {
  const state = game()(now);
  return {
    ...state,
    pauseReasons: ["manual"],
    turnTimer: state.turnTimer && {
      ...state.turnTimer,
      endsAt: null,
      remainingMs: 45_000,
    },
  };
});

export const CursedAndBlocked = live(
  game({ effects: [effect("curse", "leo", 1), effect("block", "davi", 2)] }),
);

/** Davi's Pressure just landed on Nina, who plays: the mark, and 5 seconds. */
export const PressuredTurn = live((now) =>
  davisPressure(game()(now), now, "nina"),
);

/** Three cards in Nina's hand, a rare one with 1 round left. */
export const FullHand = live(
  game({
    players: players.map((p) =>
      p.id === "nina"
        ? { ...p, hand: [up("cut-in", 1), up("x-ray"), down()] }
        : p,
    ),
  }),
);

/** With the shop on there are no streaks, so no tray. */
export const ShopOn = live(
  game({ settings: { ...sampleSettings, screenMode: "split", shop: true } }),
);

export const HintsOff = live(
  game({ settings: { ...sampleSettings, screenMode: "split", hints: false } }),
);

export const PointsGame = live(
  game({
    settings: {
      ...sampleSettings,
      screenMode: "split",
      gameEnd: { kind: "points", target: 50 },
    },
  }),
);

const eight = [
  "Bia",
  "Maria Eduarda Albuquerque",
  "Nina",
  "Davi",
  "Rui",
  "Leo",
  "Caio",
  "Lia",
].map((name, i) =>
  makePlayer(name === "Nina" ? "nina" : `p${i}`, {
    name,
    score: i * 3,
    hand: i % 2 ? [up("double"), down()] : [up("x-ray")],
  }),
);

export const EightPlayers = live(game({ players: eight }));

export const LongPhrase = live(
  game({
    round: round("quem não tem cão caça com gato", "aemo", {
      category: "expressions",
      prizePosition: 3,
    }),
  }),
);

/** Nina holds a face-down Shield; no face-up defense anywhere. */
export const NoLeak: Story = {
  ...live(
    game({
      players: players.map((p) => ({
        ...p,
        hand: p.id === "nina" ? [up("block"), down("shield")] : [],
      })),
      round: round("queijo", "ztm", { category: "food", prizePosition: 2 }),
    }),
  ),
  play: async ({ canvasElement }) => {
    const html = canvasElement.innerHTML.toLowerCase();
    await expect(html).not.toContain("queijo");
    for (const id of defenses) {
      await expect(html).not.toContain(id);
      await expect(html).not.toContain(
        t(`i18n-cards.${id}.name`).toLowerCase(),
      );
    }
  },
};

/** Nina's played Doubles, from her first slot, beside `hand`. */
const doubles = (
  count: number,
  hand = [up("x-ray"), down()],
): Partial<GameState> => ({
  players: players.map((p) => (p.id === "nina" ? { ...p, hand } : p)),
  effects: Array.from({ length: count }, (_, i) => ({
    ...effect("double", "nina", i + 1),
    from: "nina",
    slot: 0,
  })),
});

/** tv-double-waiting: the word's value is doubled too, and each closed tile shows "+2". */
export const DoubleWaiting: Story = {
  ...live(game(doubles(1))),
  play: pointsAre("+2"),
};

/** tv-double-waiting-two: "×4". */
export const TwoDoublesWaiting: Story = {
  ...live(game(doubles(2))),
  play: pointsAre("+4"),
};

/** The points stay. */
export const DoubleWaitingPaused: Story = {
  ...live((now) => setPauseReason(game(doubles(1))(now), "manual", true, now)),
  play: pointsAre("+2"),
};

/** The next letter earns nothing. */
export const DoubleWaitingCursed: Story = {
  ...live(
    game({
      ...doubles(1),
      effects: [...doubles(1).effects!, effect("curse", "nina", 9)],
    }),
  ),
  play: pointsAre(""),
};

/** Davi guesses, not Nina. */
export const DoubleWaitingInCutIn: Story = {
  ...live(
    game({ ...doubles(1), phase: { kind: "cutInGuess", player: "davi" } }),
  ),
  play: pointsAre(""),
};

/** Picking Banned Letter's letter: the word above the backdrop has the points too. */
export const DoubleWaitingUnderLetterPick: Story = {
  ...live(
    game({
      ...doubles(1, [down()]),
      phase: {
        kind: "choosingLetter",
        play: { player: "nina", card: "banned-letter" },
      },
    }),
  ),
  play: pointsAre("+2"),
};

/** Picking X-Ray's position: the pile is under the backdrop with the rest, and no tile shows points. */
export const DoubleWaitingUnderPick: Story = {
  ...live(
    game({
      ...doubles(1, [down()]),
      phase: {
        kind: "choosingPosition",
        play: { player: "nina", card: "x-ray" },
      },
    }),
  ),
  play: pointsAre(""),
};

/**
 * Nina's Tudo ou nada in the second well, beside `hand`, and a Double in the
 * last one with `double`. "ae" leaves 7 of 9 hidden, and "aot" 4.
 */
const bet = (
  called: string,
  { double = false, hand = [up("x-ray"), down()] } = {},
): Partial<GameState> => ({
  round: round("aeroporto", called, { category: "places", prizePosition: 4 }),
  players: players.map((p) => (p.id === "nina" ? { ...p, hand } : p)),
  effects: [
    { ...effect("all-or-nothing", "nina", 1), from: "nina", slot: 1 },
    ...(double
      ? [
          {
            ...effect("double", "nina", 2),
            from: "nina",
            slot: hand.length + 1,
          },
        ]
      : []),
  ],
});

/** What the word is worth, and nothing of the bet but what everyone saw played. */
const worth =
  (value: number): Story["play"] =>
  async ({ canvas, canvasElement }) => {
    await expect(
      canvas.getByText(new RegExp(`^${t("ui-round-info.worth")}`)),
    ).toHaveTextContent(new RegExp(` ${value}$`));
    await expect(canvasElement.innerHTML.toLowerCase()).not.toContain(
      "aeroporto",
    );
    await expect(canvas.queryByText(t("ui-bet-waiting.closed"))).toBeNull();
    await expect(
      canvas.queryByText(t("all-or-nothing-closed.half")),
    ).toBeNull();
  };

/** all-or-nothing-closed, case 2: lifted, and the word is worth three times. No letter is, so no tile shows points. */
export const BetWaiting: Story = {
  ...live(game(bet("ae"))),
  play: async (context) => {
    await worth(42)!(context);
    await pointsAre("")(context);
  },
};
/** Half of the word is open: grey, almost in its place, and the normal value. */
export const BetWaitingClosed: Story = {
  ...live(game(bet("aot"))),
  play: worth(8),
};
/** Both count for the word: ×6. Only the Double does for a letter. */
export const BetBesideDouble: Story = {
  ...live(game(bet("ae", { double: true, hand: [up("x-ray")] }))),
  play: async (context) => {
    await worth(84)!(context);
    await pointsAre("+2")(context);
  },
};
const full = [up("remove-3-letters"), down(), up("second-chance")];
export const FivePlaces = live(game(bet("ae", { double: true, hand: full })));
export const FivePlacesClosed = live(
  game(bet("aot", { double: true, hand: full })),
);

/** The longest line, with both icons, in a 4:3 window: they stay inside it, and nothing on the TV is clicked. */
export const LongestLine: Story = {
  ...live(
    game({
      ...bet("", { double: true, hand: [up("x-ray")] }),
      settings: { ...sampleSettings, gameEnd: { kind: "points", target: 100 } },
      round: round("quem não tem cão caça com gato", "e", {
        category: "expressions",
      }),
    }),
  ),
  globals: { viewport: { value: "1024x768" } },
  play: async ({ canvas, canvasElement }) => {
    const double = canvas.getByRole("img", { name: "Dobro valendo: ×2" });
    const last = canvas.getByRole("img", { name: "Tudo ou nada valendo: ×3" });
    await expect(double).toBeVisible();
    await expect(last.getBoundingClientRect().right).toBeLessThan(
      canvasElement.ownerDocument.documentElement.clientWidth - 24,
    );
    await expect(canvas.queryByRole("button")).toBeNull();
  },
};
