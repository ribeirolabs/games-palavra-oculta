import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from "storybook/test";

import { podiumSteps } from "../../../animations/anim-podium.timing";
import { reduce } from "../../../engine/reduce";
import type { GameState, PauseReason } from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import { SingleScreen } from "../SingleScreen";

const LONG = "Maria Eduarda Albuquerque";
const names = ["Nina", "Leo", LONG, "Davi", "Rui", "Ana", "Caio", "Lia"];
const players = (scores: number[]) =>
  scores.map((score, i) => makePlayer(`p${i}`, { name: names[i], score }));

const settings = { ...sampleSettings, screenMode: "single" } as const;

/** The podium as it stands, as after a reload. */
const podium = (scores: number[], state?: Partial<GameState>): GameState =>
  makeState({
    settings,
    phase: { kind: "podium", winners: [] },
    players: players(scores),
    roundNumber: 5,
    turn: null,
    nextId: 100,
    lastAction: { type: "nextRound" },
    ...state,
  });

/** Round 5 just ended, with the game played to `gameEnd`. */
const roundEnd = (gameEnd: GameState["settings"]["gameEnd"]): GameState =>
  podium([31, 24, 18, 9], {
    settings: { ...settings, gameEnd },
    phase: { kind: "roundEnd", end: { kind: "guessed", by: "p0" } },
    round: makeRound({ word: "queijo", startingPlayer: "p0" }),
    lastAction: { type: "judgeGuess", correct: true },
  });

/** Every action goes through the engine, with the same draw on every run. */
function Live({ start, dispatch }: { start: GameState; dispatch: Dispatch }) {
  const [state, setState] = useState(start);
  return (
    <SingleScreen
      state={state}
      dispatch={(action) => {
        dispatch(action);
        setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }));
      }}
    />
  );
}

const meta = {
  title: "Screens/Single/Podium",
  component: Live,
  parameters: { layout: "fullscreen" },
  args: { start: podium([31, 24, 18, 9]), dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;
type Play = NonNullable<Story["play"]>;

const playAgain = { type: "playAgain" };
const backToLobby = { type: "backToLobby" };

const button = (canvasElement: HTMLElement, name: string | RegExp) =>
  within(canvasElement).getByRole("button", { name });
const again = (canvasElement: HTMLElement) =>
  button(canvasElement, /^Jogar de novo/);
const lobby = (canvasElement: HTMLElement) =>
  button(canvasElement, "Voltar ao lobby");

/** The winner line of the real podium, not of the scene's copy. */
const title = (canvasElement: HTMLElement) =>
  within(canvasElement)
    .queryAllByText(/ (venceu|venceram)!$/)
    .find((el) => !el.closest('[aria-hidden="true"]')) ?? null;

const blur = () => (document.activeElement as HTMLElement | null)?.blur();

const ends = (gameEnd: GameState["settings"]["gameEnd"]): Story => ({
  args: { start: roundEnd(gameEnd), dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    await expect(title(canvasElement)).toBeNull();
    await userEvent.click(button(canvasElement, /^Ver o pódio/));
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "nextRound",
    });
    await expect(title(canvasElement)).toHaveTextContent("Nina venceu!");
    await expect(again(canvasElement)).toBeEnabled();
    await expect(lobby(canvasElement)).toBeEnabled();
  },
});

/** Game end: the set number of rounds was played. */
export const RoundsEnd = ends({ kind: "rounds", rounds: 5 });
/** Game end: Nina reached the target. */
export const PointsEnd = ends({ kind: "points", target: 30 });

/** Game end: the host ends it from the menu. */
export const EndlessEnd: Story = {
  args: { start: roundEnd({ kind: "endless" }), dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole("button", { name: /^Ver o pódio/ }),
    ).toBeNull();
    await userEvent.click(button(canvasElement, t("ui-host-controls.menu")));
    await userEvent.click(button(canvasElement, t("ui-game-menu.end")));
    await userEvent.click(button(canvasElement, t("ui-game-menu.endConfirm")));
    await expect(args.dispatch).toHaveBeenLastCalledWith({ type: "endGame" });
    await expect(title(canvasElement)).toHaveTextContent("Nina venceu!");
    await expect(again(canvasElement)).toBeEnabled();
  },
};

/** Both buttons and Enter, on a podium that stays. */
function Still({ start, dispatch }: { start: GameState; dispatch: Dispatch }) {
  return <SingleScreen state={start} dispatch={dispatch} />;
}

const buttons: Play = async ({ args, canvasElement }) => {
  await userEvent.click(again(canvasElement));
  await expect(args.dispatch).toHaveBeenLastCalledWith(playAgain);
  await userEvent.click(lobby(canvasElement));
  await expect(args.dispatch).toHaveBeenLastCalledWith(backToLobby);
  // Enter on the focused Voltar ao lobby presses it, not Jogar de novo.
  await userEvent.keyboard("{Enter}");
  await expect(args.dispatch).toHaveBeenCalledTimes(3);
  await expect(args.dispatch).toHaveBeenLastCalledWith(backToLobby);
  // With nothing focused, Enter plays again.
  blur();
  await userEvent.keyboard("{Enter}");
  await expect(args.dispatch).toHaveBeenLastCalledWith(playAgain);
};

const still = (scores: number[], state?: Partial<GameState>): Story => ({
  args: { start: podium(scores, state), dispatch: fn() },
  render: (args) => <Still {...args} />,
});

export const OneWinner: Story = { ...still([31, 24, 18, 9]), play: buttons };
export const Tie: Story = { ...still([24, 31, 31, 12]), play: buttons };
export const EightPlayers: Story = {
  ...still([12, 40, 40, 33, 8, 19, 27, 22]),
  play: buttons,
};

/** Same players, round 1, no points, and the first turn waits for Continuar. */
export const PlayAgain: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement }) => {
    await userEvent.click(again(canvasElement));
    const canvas = within(canvasElement);
    await expect(title(canvasElement)).toBeNull();
    await expect(button(canvasElement, /^Continuar/)).toBeVisible();
    await expect(canvasElement).toHaveTextContent(/Rodada\s*1\s*de\s*5/);
    for (const score of ["31", "24", "18"])
      await expect(canvas.queryByText(score)).toBeNull();
  },
};

/** The second click of a double-click does nothing, on either button. */
export const DoubleClick: Story = {
  ...still([31, 24, 18, 9]),
  play: async ({ args, canvasElement }) => {
    for (const el of [again(canvasElement), lobby(canvasElement)]) {
      // `false` means prevented: no focus for the next Enter to press.
      await expect(await fireEvent.mouseDown(el, { detail: 2 })).toBe(false);
      await fireEvent.click(el, { detail: 2 });
    }
    await expect(args.dispatch).not.toHaveBeenCalled();
    await fireEvent.click(again(canvasElement), { detail: 1 });
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith(playAgain);
  },
};

/** A second Enter on "Ver o pódio" does nothing: Enter works once the scene ends. */
export const EnterDuringTheScene: Story = {
  args: { start: roundEnd({ kind: "rounds", rounds: 5 }), dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    // A built Storybook starts `play` just before React adds the key listener.
    await waitFor(async () => {
      await userEvent.keyboard("{Enter}");
      await expect(title(canvasElement)).not.toBeNull();
    });
    const started = Date.now();
    const calls = () => (args.dispatch as ReturnType<typeof fn>).mock.calls;
    await userEvent.keyboard("{Enter}");
    await expect(calls()).toEqual([[{ type: "nextRound" }]]);
    await expect(again(canvasElement)).toHaveTextContent(/^Jogar de novo$/);
    await expect(again(canvasElement)).not.toHaveAttribute("aria-keyshortcuts");

    const copies = () =>
      within(canvasElement).queryAllByText("Nina venceu!").length;
    await expect(copies()).toBe(2);
    await waitFor(
      () =>
        expect(again(canvasElement)).toHaveAttribute(
          "aria-keyshortcuts",
          "Enter",
        ),
      { timeout: 15_000 },
    );
    // Off for the whole scene, and no longer.
    const length = podiumSteps([31, 24, 18, 9]).length * 1000;
    await expect(Date.now() - started).toBeGreaterThan(length - 200);
    await expect(Date.now() - started).toBeLessThan(length + 1500);
    await waitFor(() => expect(copies()).toBe(1));
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).toHaveBeenLastCalledWith(playAgain);
  },
};

const covered = (reason: PauseReason): Story => ({
  ...still([31, 24, 18, 9], { pauseReasons: [reason] }),
  play: async ({ args, canvasElement }) => {
    await expect(again(canvasElement).closest("[inert]")).not.toBeNull();
    await expect(lobby(canvasElement).closest("[inert]")).not.toBeNull();
    blur();
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).not.toHaveBeenCalledWith(playAgain);
  },
});

export const UnderMenu = covered("menu");
/** Can't happen in play: the menu's peek is off at the podium. */
export const UnderPeek = covered("peek");

/** Decision 94: the keys undo here, with no Desfazer button. */
export const ShortcutUndo: Story = {
  ...still([31, 24, 18, 9]),
  play: async ({ args, canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole("button", { name: /Desfazer/ }),
    ).toBeNull();
    // A built Storybook starts `play` just before React adds the key listener.
    await waitFor(async () => {
      await userEvent.keyboard("{Control>}z{/Control}");
      await expect(args.dispatch).toHaveBeenCalledWith({ type: "undo" });
    });
  },
};
