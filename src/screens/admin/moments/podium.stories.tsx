import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import type {
  ActionInput,
  GameState,
  PauseReason,
} from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import {
  crowd,
  longNames,
  longRound,
} from "../../../fixtures/ui-admin-moments-smaller";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import { WordsScreen } from "../../words/WordsScreen";
import { AdminScreen } from "../AdminScreen";
import { at, expectPage, viewport } from "../pageCheck";

const players = [
  makePlayer("bia", {
    name: "Bia",
    score: 14,
    hand: [{ card: "double", faceUp: true, roundsLeft: null }],
  }),
  makePlayer("leo", { name: "Leo", score: 9 }),
  makePlayer("nina", { name: "Nina", score: 25 }),
  makePlayer("davi", { name: "Davi", score: 6 }),
];

const settings = { ...sampleSettings, screenMode: "split" } as const;

/** The podium after round 3. */
const podium = (state?: Partial<GameState>): GameState =>
  makeState({
    settings,
    phase: { kind: "podium", winners: ["nina"] },
    players,
    round: makeRound({
      word: "aeroporto",
      category: "places",
      revealed: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      prizePosition: 7,
      startingPlayer: "bia",
    }),
    roundNumber: 3,
    turn: null,
    nextId: 100,
    lastAction: { type: "nextRound" },
    ...state,
  });

/** Round 3 just ended, with the game played to `gameEnd`. */
const roundEnd = (gameEnd: GameState["settings"]["gameEnd"]): GameState =>
  podium({
    settings: { ...settings, gameEnd },
    phase: { kind: "roundEnd", end: { kind: "guessed", by: "nina" } },
    lastAction: { type: "judgeGuess", correct: true },
  });

interface LiveProps {
  start: GameState;
  dispatch: Dispatch;
  /** What the menu will send, from a button outside the panel. */
  action?: ActionInput;
}

/** Every action goes through the engine, with the same draw on every run. */
function Live({ start, dispatch, action }: LiveProps) {
  const [state, setState] = useState(start);
  const send = (input: ActionInput) => {
    dispatch(input);
    setState((s) => reduce(s, { ...input, now: Date.now(), seed: 1 }));
  };
  return (
    <>
      {state.phase.kind === "lobby" && state.phase.checking ? (
        <WordsScreen state={state} dispatch={send} />
      ) : (
        <AdminScreen state={state} dispatch={send} />
      )}
      {action && (
        <button
          type="button"
          onClick={() => send(action)}
          className="fixed right-2 bottom-2 z-50 bg-iron-975 px-2 text-brass-300"
        >
          Host
        </button>
      )}
    </>
  );
}

const meta = {
  title: "Screens/Admin/Podium",
  component: Live,
  parameters: { layout: "fullscreen", viewport },
  args: { start: podium(), dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;
type Play = NonNullable<Story["play"]>;

// Split mode: Jogar de novo opens the words page.
const playAgain = { type: "openWords" };
const backToLobby = { type: "backToLobby" };

const button = (canvasElement: HTMLElement, name: string | RegExp) =>
  within(canvasElement).getByRole("button", { name });
const again = (canvasElement: HTMLElement) =>
  button(canvasElement, "Jogar de novo");
const lobby = (canvasElement: HTMLElement) =>
  button(canvasElement, "Voltar ao lobby");
const heading = (canvasElement: HTMLElement) =>
  within(canvasElement).queryByRole("heading", { name: "Fim de jogo" });

/** The title, the winner line under it and the two buttons, gold first. */
const shows = async (canvasElement: HTMLElement, line: string) => {
  await expect(heading(canvasElement)).toBeVisible();
  await expect(heading(canvasElement)!.nextElementSibling).toHaveTextContent(
    line,
  );
  await expect(again(canvasElement)).toBeEnabled();
  await expect(lobby(canvasElement)).toBeEnabled();
  await expect(again(canvasElement).nextElementSibling).toBe(
    lobby(canvasElement),
  );
};

const ends = (
  gameEnd: GameState["settings"]["gameEnd"],
  action?: ActionInput,
): Story => ({
  args: { start: roundEnd(gameEnd), action, dispatch: fn() },
  play: async ({ canvasElement }) => {
    await expect(heading(canvasElement)).toBeNull();
    await userEvent.click(
      button(canvasElement, action ? "Host" : t("screen-single.toPodium")),
    );
    await shows(canvasElement, "Nina venceu!");
  },
});

/** Game end: the set number of rounds was played. */
export const RoundsEnd = ends({ kind: "rounds", rounds: 3 });
/** Game end: Nina reached the target. */
export const PointsEnd = ends({ kind: "points", target: 25 });
/** Game end: the host ends it. */
export const EndlessEnd = ends({ kind: "endless" }, { type: "endGame" });

/** The podium stays, whatever is sent. */
const still: Story = {
  args: { dispatch: fn() },
  render: ({ start, dispatch }) => (
    <AdminScreen state={start} dispatch={dispatch} />
  ),
};

/** host-panel-podium. Each button sends its action once. No keys: Enter and Space send nothing. */
export const Buttons: Story = {
  ...still,
  play: async ({ args, canvasElement }) => {
    await shows(canvasElement, "Nina venceu!");
    await userEvent.keyboard("{Enter} ");
    await expect(args.dispatch).not.toHaveBeenCalled();
    for (const [el, label] of [
      [again(canvasElement), "Jogar de novo"],
      [lobby(canvasElement), "Voltar ao lobby"],
    ] as const) {
      // No chip.
      await expect(el.textContent).toBe(label);
      await expect(el).not.toHaveAttribute("aria-keyshortcuts");
    }
    await userEvent.click(again(canvasElement));
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith(playAgain);
    await userEvent.click(lobby(canvasElement));
    await expect(args.dispatch).toHaveBeenCalledTimes(2);
    await expect(args.dispatch).toHaveBeenLastCalledWith(backToLobby);
  },
};

/** The second click of a double-click does nothing, on either button. */
export const DoubleClick: Story = {
  ...still,
  args: { dispatch: fn() },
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

/** Same players, round 1, no points, and the first turn waits for Continuar. */
export const PlayAgain: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(again(canvasElement));
    await expect(heading(canvasElement)).toBeNull();
    // Split mode: the words page first.
    await expect(
      within(canvasElement).getByRole("heading", { name: "Palavras do jogo" }),
    ).toBeVisible();
    await userEvent.click(button(canvasElement, "Começar jogo"));
    await expect(button(canvasElement, /^Continuar/)).toBeVisible();
    await expect(canvasElement).toHaveTextContent(/Rodada\s*1\b/);
    for (const score of ["25", "14"])
      await expect(within(canvasElement).queryByText(score)).toBeNull();
  },
};

const covered = (reason: PauseReason): Story => ({
  ...still,
  args: { start: podium({ pauseReasons: [reason] }), dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    for (const el of [again(canvasElement), lobby(canvasElement)]) {
      await expect(el).toBeDisabled();
      el.click();
    }
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
});

/** host-panel-podium#bloqueado. */
export const UnderMenu = covered("menu");
/** Can't happen in play: the menu's peek is off at the podium. */
export const UnderPeek = covered("peek");

/** The card details take the center, and it comes back after them. */
export const UnderDetails: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(button(canvasElement, "Dobro"));
    await expect(heading(canvasElement)).toBeNull();
    await userEvent.keyboard("{Escape}");
    await shows(canvasElement, "Nina venceu!");
  },
};

const tied = crowd("block").map((p) => ({ ...p, score: 27 }));

/** host-panel-podium-tie: eight long names, in full. */
const tieAt: Play = async ({ canvasElement }) => {
  const line = heading(canvasElement)!.nextElementSibling as HTMLElement;
  for (const name of Object.values(longNames))
    await expect(line).toHaveTextContent(name);
  await expect(line).toHaveTextContent(/ venceram!$/);
  await expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth);
  await expectPage(canvasElement);
};
const tie = (size: Parameters<typeof at>[0]): Story => ({
  args: {
    start: podium({
      players: tied,
      round: makeRound(longRound),
      phase: { kind: "podium", winners: tied.map((p) => p.id) },
    }),
  },
  globals: at(size),
  play: tieAt,
});

export const EightWayTie480x600 = tie("480x600");
export const EightWayTie960x600 = tie("960x600");
export const EightWayTie1024x768 = tie("1024x768");
export const EightWayTie1440x900 = tie("1440x900");
