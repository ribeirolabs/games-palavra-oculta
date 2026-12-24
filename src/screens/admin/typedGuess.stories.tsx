import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../engine/reduce";
import type { ActionInput, CardId, GameState } from "../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { crowd, longRound } from "../../fixtures/ui-admin-moments-smaller";
import type { Dispatch } from "../../storage/useGame";
import { AdminScreen } from "./AdminScreen";
import { at, expectPage, viewport } from "./pageCheck";

const up = (card: CardId) => ({ card, faceUp: true, roundsLeft: null });

/** Nina's turn with "aeroporto": E, R, P and R are hidden. Davi holds Cut In. */
const turn = makeState({
  settings: { ...sampleSettings, screenMode: "split" },
  players: [
    makePlayer("bia", { name: "Bia", score: 14 }),
    makePlayer("nina", { name: "Nina", score: 17, hand: [up("block")] }),
    makePlayer("davi", { name: "Davi", score: 6, hand: [up("cut-in")] }),
  ],
  round: makeRound({
    word: "aeroporto",
    category: "places",
    called: ["A", "O", "T"],
    revealed: [0, 3, 5, 7, 8],
    prizePosition: 7,
    startingPlayer: "bia",
  }),
  turn: { player: "nina" },
  roundNumber: 3,
  nextId: 10,
});
const after = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: Date.now(), seed: 1 });
const cutIn = after(turn, { type: "playCard", player: "davi", card: "cut-in" });

/** The panel over a game that really plays; undo goes back one action. */
function Live({ start, dispatch }: { start: GameState; dispatch: Dispatch }) {
  const [games, setGames] = useState([start]);
  return (
    <AdminScreen
      state={games[0]!}
      dispatch={(action) => {
        dispatch(action);
        setGames((old) =>
          action.type === "undo"
            ? old.slice(old.length > 1 ? 1 : 0)
            : [after(old[0]!, action), ...old],
        );
      }}
    />
  );
}

const meta = {
  title: "Screens/Admin/TypedGuess",
  component: Live,
  parameters: { layout: "fullscreen", viewport },
  args: { start: turn, dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

const letters = (root: HTMLElement) =>
  within(root)
    .queryAllByRole("img", { name: /no chute/ })
    .map((tile) => tile.textContent?.replace(/\d/g, ""))
    .join("");
const button = (root: HTMLElement, name: string) =>
  within(root).getByRole("button", { name: new RegExp(`^${name}`) });
const press = (root: HTMLElement, name: string) =>
  userEvent.click(button(root, name));
const open = (root: HTMLElement) => press(root, "Digitar a palavra");
const closed = (root: HTMLElement) =>
  waitFor(() => expect(letters(root)).toBe(""));

/** By keyboard: Shift + Enter does nothing, Enter checks. */
export const TurnRight: Story = {
  play: async ({ canvasElement: root, args }) => {
    await open(root);
    await expect(button(root, "Davi fura a fila")).toBeDisabled();
    await expect(within(root).queryByText("Ctrl Z")).toBeNull();
    await userEvent.keyboard("exr{Backspace}{Backspace}rp");
    await expect(letters(root)).toBe("ERP");
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.keyboard("r{Shift>}{Enter}{/Shift}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "guessWord",
      guess: "aERoPoRto",
      by: "nina",
    });
  },
};

/** By clicks, to a miss. Undoing it brings back no letters. */
export const TurnWrongThenUndo: Story = {
  play: async ({ canvasElement: root }) => {
    await open(root);
    const alphabet = within(root).getByRole("group", { name: "Letras" });
    for (const letter of ["E", "R", "B", "R"])
      await userEvent.click(
        within(alphabet).getByRole("button", {
          name: new RegExp(`\\b${letter}\\b`),
        }),
      );
    await expect(letters(root)).toBe("ERBR");
    await press(root, "Conferir");
    await closed(root);
    await expect(
      within(root).getByRole("heading", { name: /Davi/ }),
    ).toBeVisible();
    await press(root, "Desfazer");
    await expect(button(root, "Digitar a palavra")).toBeEnabled();
    await expect(letters(root)).toBe("");
  },
};

/** Esc goes back to Acertou and Errou, which still judge. */
export const TurnCancel: Story = {
  play: async ({ canvasElement: root, args }) => {
    await open(root);
    await userEvent.keyboard("er{Escape}");
    await expect(letters(root)).toBe("");
    await press(root, "Errou");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "judgeGuess",
      correct: false,
    });
  },
};

/** The host's pause keeps the letters and stops the typing; Space resumes. */
export const TurnPaused: Story = {
  play: async ({ canvasElement: root }) => {
    await open(root);
    await userEvent.keyboard("er");
    await press(root, "Pausar");
    for (const name of ["Conferir", "Apagar", "Cancelar"])
      await expect(button(root, name)).toBeDisabled();
    await userEvent.keyboard("p{Backspace}{Escape}");
    await expect(letters(root)).toBe("ER");
    await userEvent.keyboard(" ");
    await userEvent.keyboard("p");
    await expect(letters(root)).toBe("ERP");
  },
};

/** Ctrl Z does nothing while the turn's guess is typed, and undoes under a pause. */
export const TurnUndoKey: Story = {
  args: {
    start: { ...turn, lastAction: { type: "callLetter", letter: "T" } },
  },
  play: async ({ canvasElement: root, args }) => {
    await open(root);
    await userEvent.keyboard("er{Control>}z{/Control}");
    (document.activeElement as HTMLElement).blur();
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expect(letters(root)).toBe("ER");
    await press(root, "Pausar");
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(args.dispatch).toHaveBeenLastCalledWith({ type: "undo" });
  },
};

/** Card details over the guess: Esc closes only them. */
export const TurnUnderDetails: Story = {
  play: async ({ canvasElement: root }) => {
    await open(root);
    await userEvent.keyboard("er");
    await userEvent.click(
      within(root).getAllByRole("button", { name: /Bloqueio/ })[0]!,
    );
    await waitFor(() =>
      expect(
        within(root).queryByRole("button", { name: /^Conferir/ }),
      ).toBeNull(),
    );
    await expect(button(root, "Jogar")).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await expect(button(root, "Conferir")).toBeVisible();
    await userEvent.keyboard("p");
    await expect(letters(root)).toBe("ERP");
  },
};

const long = {
  ...turn,
  players: crowd("block"),
  round: makeRound({ ...longRound, startingPlayer: "nina" }),
};

/** A long phrase and its word shown, in a small window. */
export const Turn960x600: Story = {
  args: { start: long },
  globals: at("960x600"),
  play: async ({ canvasElement: root }) => {
    await press(root, "Ver a palavra");
    await open(root);
    await userEvent.keyboard("ab");
    await expect(letters(root)).toBe("AB");
    await expectPage(root);
  },
};

/** The Cut In's guess has the alphabet too, and its result is the cutter's. */
export const CutInRight: Story = {
  args: { start: cutIn },
  play: async ({ canvasElement: root, args }) => {
    await open(root);
    await userEvent.click(within(root).getByRole("button", { name: /\bE\b/ }));
    await userEvent.keyboard("rpr");
    await userEvent.keyboard("{Shift>}{Enter}{Backspace}{/Shift}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expect(letters(root)).toBe("ERP");
    await userEvent.keyboard("r{Enter}");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "guessWord",
      guess: "aERoPoRto",
      by: "davi",
    });
  },
};

/** A miss gives Nina her turn back, with no letters on the word. */
export const CutInWrong: Story = {
  args: { start: cutIn },
  play: async ({ canvasElement: root }) => {
    await open(root);
    await userEvent.keyboard("erbr{Enter}");
    await closed(root);
    await expect(
      within(root).getByRole("heading", { name: /Nina/ }),
    ).toBeVisible();
  },
};

/** Cancelar, then Shift + Enter judges as before. */
export const CutInCancel: Story = {
  args: { start: cutIn },
  play: async ({ canvasElement: root, args }) => {
    await open(root);
    await userEvent.keyboard("er");
    await press(root, "Cancelar");
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "judgeGuess",
      correct: true,
      by: "davi",
    });
  },
};

/** Ctrl Z in the word takes the Cut In back, once. */
export const CutInUndoKey: Story = {
  args: { start: cutIn },
  play: async ({ canvasElement: root, args }) => {
    await open(root);
    await userEvent.keyboard("er{Control>}z{/Control}");
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "undo",
    });
  },
};

export const CutIn960x600: Story = {
  args: { start: cutIn },
  globals: at("960x600"),
  play: async ({ canvasElement: root }) => {
    await open(root);
    await userEvent.keyboard("er");
    await expectPage(root);
  },
};
