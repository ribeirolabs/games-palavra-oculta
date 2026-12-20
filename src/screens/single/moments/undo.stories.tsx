import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { startTimer } from "../../../engine/timer";
import type {
  ActionInput,
  CardId,
  GameState,
  HeldCard,
  Player,
} from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { SingleScreen } from "../SingleScreen";

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});

const players = (nina?: Partial<Player>): Player[] => [
  makePlayer("bia", { name: "Bia", score: 6 }),
  makePlayer("leo", { name: "Leo", score: 2 }),
  makePlayer("nina", {
    name: "Nina",
    score: 8,
    hand: [up("block"), up("x-ray")],
    ...nina,
  }),
];

/** Nina to play after a wrong N, with 45 s left from the time the story opens. */
function game(
  overrides?: Partial<GameState>,
  { seconds = 45, nina }: { seconds?: number; nina?: Partial<Player> } = {},
): GameState {
  const base = makeState({
    settings: { ...sampleSettings, screenMode: "single" },
    players: players(nina),
    round: makeRound({
      revealed: [0, 1, 2, 4, 5, 9, 12],
      called: ["P", "A", "O", "D", "E", "N"],
      startingPlayer: "bia",
    }),
    turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    nextId: 100,
    lastAction: { type: "callLetter", letter: "N" },
    ...overrides,
  });
  if (!base.turn) return base;
  const durationMs = 60_000;
  return startTimer(
    base,
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs },
    Date.now() - (durationMs - seconds * 1000) - (seconds <= 0 ? 1000 : 0),
  );
}

const undos = (dispatch: unknown) =>
  (dispatch as ReturnType<typeof fn>).mock.calls.filter(
    ([action]) => (action as ActionInput).type === "undo",
  ).length;

const meta = {
  title: "Screens/Single/Undo",
  component: SingleScreen,
  parameters: { layout: "fullscreen" },
  args: { state: game(), dispatch: fn() },
} satisfies Meta<typeof SingleScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The button is enabled and last in the line, right before the menu. */
const lastInLine =
  (label: string): Story["play"] =>
  async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", { name: label });
    await expect(button).toBeEnabled();
    await expect(button.nextElementSibling).toHaveAccessibleName(
      "Menu da partida",
    );
  };

export const Turn: Story = { play: lastInLine("Desfazer letra") };

export const Paused: Story = {
  args: { state: game({ pauseReasons: ["manual"] }) },
  play: lastInLine("Desfazer letra"),
};

export const TimeUp: Story = {
  args: { state: game({}, { seconds: 0 }) },
  play: lastInLine("Desfazer letra"),
};

export const LetterLimit: Story = {
  args: {
    state: game(
      { settings: { ...sampleSettings, maxWrongLetters: 3 } },
      { nina: { wrongLetters: 3 } },
    ),
  },
  play: lastInLine("Desfazer letra"),
};

/** The longest label beside the letter-limit status, three card chips and a long name. Nothing overflows. */
export const LongLabel: Story = {
  globals: { viewport: { value: "1440x900", isRotated: false } },
  args: {
    state: game(
      {
        settings: { ...sampleSettings, maxWrongLetters: 3 },
        lastAction: { type: "playerJoins", name: "Rui" },
      },
      {
        nina: {
          name: "Maria Eduarda Albuquerque",
          wrongLetters: 3,
          hand: [up("block"), up("x-ray"), up("extra-life")],
        },
      },
    ),
  },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", {
      name: "Desfazer entrada de jogador",
    });
    await expect(button.getBoundingClientRect().right).toBeLessThanOrEqual(
      window.innerWidth,
    );
  },
};

export const Guessing: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.keyboard("{Enter}");
    await expect(
      canvas.queryByRole("button", { name: /Desfazer/ }),
    ).not.toBeInTheDocument();
    // The guess input has the focus, so the keys type, not undo.
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(undos(args.dispatch)).toBe(0);
  },
};

/** Off the input, the keys still belong to the guess. */
export const GuessInputBlurred: Story = {
  args: { dispatch: fn() },
  play: async ({ args }) => {
    await userEvent.keyboard("{Enter}");
    (document.activeElement as HTMLElement | null)?.blur();
    await expect(document.activeElement).toBe(document.body);
    await userEvent.keyboard("{Control>}z{/Control}");
    await userEvent.keyboard("{Meta>}z{/Meta}");
    await expect(undos(args.dispatch)).toBe(0);
  },
};

/** The click leaves no focus behind, so Space pauses instead of undoing again. */
export const SpaceAfterAClick: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Desfazer letra" }),
    );
    await userEvent.keyboard(" ");
    await expect(undos(args.dispatch)).toBe(1);
  },
};

export const NothingToUndo: Story = {
  args: { state: game({ lastAction: { type: "createGame" } }), dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole("button", {
      name: "Desfazer",
    });
    await expect(button).toBeDisabled();
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(undos(args.dispatch)).toBe(0);
  },
};

/** Decision 93: with a card open, Desfazer is disabled and its keys do nothing. */
export const UndoIsRefusedWhileCardDetailsAreOpen: Story = {
  name: "Undo is refused while card details are open",
  args: {
    state: game({ cardDetails: { owner: "nina", index: 0 } }),
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    // Under the card, so hidden from the accessibility tree.
    const button = within(canvasElement).getByRole("button", {
      name: "Desfazer letra",
      hidden: true,
    });
    await expect(button).toBeDisabled();
    await userEvent.keyboard("{Control>}z{/Control}");
    await userEvent.keyboard("{Meta>}z{/Meta}");
    await expect(undos(args.dispatch)).toBe(0);
  },
};

const pressesUndo: Story["play"] = async ({ args }) => {
  await userEvent.keyboard("{Control>}z{/Control}");
  await expect(undos(args.dispatch)).toBe(1);
  await userEvent.keyboard("{Meta>}z{/Meta}");
  await expect(undos(args.dispatch)).toBe(2);
};

export const ShortcutInTheTurn: Story = {
  args: { dispatch: fn() },
  play: pressesUndo,
};

export const ShortcutAtTheRoundEnd: Story = {
  args: {
    state: game({
      phase: { kind: "roundEnd", end: { kind: "guessed", by: "nina" } },
      turn: null,
      lastAction: { type: "judgeGuess", correct: true },
    }),
    dispatch: fn(),
  },
  play: pressesUndo,
};

export const ShortcutAfterAMiss: Story = {
  args: {
    state: game({
      phase: {
        kind: "afterMiss",
        player: "nina",
        cards: ["second-chance"],
        missed: "N",
      },
      players: players({ hand: [up("second-chance")] }),
    }),
    dispatch: fn(),
  },
  play: pressesUndo,
};
