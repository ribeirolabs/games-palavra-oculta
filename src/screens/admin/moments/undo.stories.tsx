import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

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
import { AdminScreen } from "../AdminScreen";
import { at, expectPage, viewport } from "../pageCheck";

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const down = (): HeldCard => ({
  card: "shield",
  faceUp: false,
  roundsLeft: null,
});

const players: Player[] = [
  makePlayer("bia", { name: "Bia", score: 14, hand: [down()] }),
  makePlayer("leo", { name: "Leo", score: 9, hand: [up("cut-in")] }),
  makePlayer("nina", {
    name: "Nina",
    score: 17,
    hand: [up("block"), up("double")],
  }),
  makePlayer("davi", { name: "Davi", score: 6 }),
];

/** Nina to play in split mode, after a wrong O. */
function game(overrides?: Partial<GameState>): GameState {
  return makeState({
    settings: { ...sampleSettings, screenMode: "split" },
    players,
    round: makeRound({
      word: "salvador",
      category: "places",
      revealed: [0, 1, 2, 4],
      called: ["S", "A", "L", "O"],
      startingPlayer: "bia",
    }),
    turn: { player: "nina", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
    roundNumber: 3,
    nextId: 10,
    lastAction: { type: "callLetter", letter: "O" },
    ...overrides,
  });
}

const last = (action: ActionInput) => ({ lastAction: action });

const undos = (dispatch: unknown) =>
  (dispatch as ReturnType<typeof fn>).mock.calls.filter(
    ([action]) => (action as ActionInput).type === "undo",
  ).length;

const meta = {
  title: "Screens/Admin/Undo",
  component: AdminScreen,
  parameters: { layout: "fullscreen", viewport },
  args: { state: game(), dispatch: fn() },
} satisfies Meta<typeof AdminScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

const shows =
  (label: string, enabled = true): Story["play"] =>
  async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole("button", {
      name: label,
    });
    await (enabled
      ? expect(button).toBeEnabled()
      : expect(button).toBeDisabled());
  };

export const AfterALetter: Story = { play: shows("Desfazer · letra") };

export const ChoosingATarget: Story = {
  args: {
    state: game({
      phase: {
        kind: "choosingTarget",
        play: { player: "nina", card: "block" },
      },
      ...last({ type: "playCard", player: "nina", card: "block" }),
    }),
  },
  play: shows("Desfazer · Bloqueio"),
};

export const AfterADeflectTarget: Story = {
  args: {
    state: game(last({ type: "chooseRedirectTarget", target: "davi" })),
  },
  play: shows("Desfazer · Desvio"),
};

export const CutInGuess: Story = {
  args: {
    state: game({
      phase: { kind: "cutInGuess", player: "leo" },
      ...last({ type: "playCard", player: "leo", card: "cut-in" }),
    }),
  },
  play: shows("Desfazer · Fura-fila"),
};

export const AfterABuy: Story = {
  args: {
    state: game({
      settings: { ...sampleSettings, screenMode: "split", shop: true },
      phase: {
        kind: "shop",
        order: ["davi", "bia"],
        index: 1,
        option: null,
      },
      turn: null,
      ...last({ type: "shopBuy" }),
    }),
  },
  play: shows("Desfazer · compra"),
};

export const Paused: Story = {
  args: { state: game({ pauseReasons: ["manual"] }) },
  play: shows("Desfazer · letra"),
};

/** "Ver o pódio" sends nextRound, but no round started. */
export const PodiumAfterTheLastRound: Story = {
  args: {
    state: game({
      phase: { kind: "podium", winners: ["nina"] },
      turn: null,
      ...last({ type: "nextRound" }),
    }),
  },
  play: shows("Desfazer · pódio"),
};

export const Podium: Story = {
  args: {
    state: game({
      phase: { kind: "podium", winners: ["nina"] },
      turn: null,
      ...last({ type: "endGame" }),
    }),
  },
  play: shows("Desfazer · fim de jogo"),
};

export const NothingToUndo: Story = {
  args: { state: game(last({ type: "createGame" })) },
  play: shows("Desfazer", false),
};

/** The list scrolls above the button. */
export const EightPlayers: Story = {
  args: {
    state: game({
      players: [
        ...players,
        makePlayer("rui", { name: "Rui", hand: [up("x-ray")] }),
        makePlayer("caio", { name: "Caio", hand: [up("curse")] }),
        makePlayer("lia", { name: "Lia", score: 8 }),
        makePlayer("teo", { name: "Teo", hand: [down(), down()] }),
      ],
    }),
  },
  play: shows("Desfazer · letra"),
};

/** The longest action in the narrowest column: on two lines, never cut. */
export const LongestAction960x600: Story = {
  args: {
    state: game({
      ...EightPlayers.args!.state,
      ...last({ type: "playerJoins", name: "Teo" }),
    }),
  },
  globals: at("960x600"),
  play: async ({ canvas, canvasElement }) => {
    const button = canvas.getByRole("button", {
      name: "Desfazer · entrada de jogador",
    });
    const { top, bottom, height } = button.getBoundingClientRect();
    await expect(height).toBeGreaterThan(40);
    await expect(top).toBeGreaterThan(0);
    await expect(bottom).toBeLessThanOrEqual(window.innerHeight);
    await expectPage(canvasElement);
  },
};

export const Clicks: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole("button", {
      name: "Desfazer · letra",
    });
    await userEvent.click(button);
    await expect(undos(args.dispatch)).toBe(1);
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(undos(args.dispatch)).toBe(2);
    await userEvent.keyboard("{Meta>}z{/Meta}");
    await expect(undos(args.dispatch)).toBe(3);
  },
};

/** The click leaves no focus behind, so Space and Enter don't undo again. */
export const SpaceAfterAClick: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Desfazer · letra" }),
    );
    await userEvent.keyboard(" ");
    await userEvent.keyboard("{Enter}");
    await expect(undos(args.dispatch)).toBe(1);
  },
};

export const DisabledClicks: Story = {
  args: { state: game(last({ type: "createGame" })), dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole("button", {
      name: "Desfazer",
    });
    await userEvent.click(button, { pointerEventsCheck: 0 });
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(undos(args.dispatch)).toBe(0);
  },
};

/** Decision 93: a card open on the TV disables Desfazer and its keys. */
export const UndoIsRefusedWhileCardDetailsAreOpen: Story = {
  name: "Undo is refused while card details are open",
  args: {
    state: game({ cardDetails: { owner: "nina", index: 0 } }),
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole("button", {
      name: "Desfazer · letra",
    });
    await expect(button).toBeDisabled();
    await userEvent.click(button, { pointerEventsCheck: 0 });
    await userEvent.keyboard("{Control>}z{/Control}");
    await userEvent.keyboard("{Meta>}z{/Meta}");
    await expect(undos(args.dispatch)).toBe(0);
  },
};
