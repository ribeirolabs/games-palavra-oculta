import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type {
  ActionInput,
  CardId,
  GameState,
  HeldCard,
} from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import type { Dispatch } from "../../../storage/useGame";
import { SingleScreen } from "../SingleScreen";

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

const letter: ActionInput = { type: "callLetter", letter: "B" };
const wrongGuess: ActionInput = { type: "guessWord", guess: "aeromotor" };

/** Nina, holding Second Chance and a face-down Shield, misses with 45 s left; `then` runs after it. */
function missed(now: number, miss = letter, then: ActionInput[] = []) {
  const turn = startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode: "single" },
      players: [
        makePlayer("bia", { name: "Bia", score: 14, hand: [up("double")] }),
        makePlayer("leo", { name: "Leo", score: 9 }),
        makePlayer("nina", {
          name: "Nina",
          score: 17,
          roundPoints: 4,
          streak: 1,
          hand: [up("x-ray"), up("second-chance"), down("shield")],
        }),
        makePlayer("davi", { name: "Davi", score: 6, hand: [up("curse")] }),
      ],
      round: makeRound({
        word: "aeroporto",
        category: "places",
        revealed: [0, 3, 5, 7, 8],
        called: ["A", "O", "T"],
        prizePosition: 7,
        startingPlayer: "bia",
      }),
      roundNumber: 3,
      turn: { player: "nina", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
      nextId: 10,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 15_000,
  );
  return [miss, ...then].reduce<GameState>(
    (state, action) => reduce(state, { ...action, now, seed: 1 }),
    turn,
  );
}

interface FreshProps {
  miss?: ActionInput;
  /** After the miss: the menu, a peek. */
  then?: ActionInput[];
  /** How long ago the miss was. */
  agoMs?: number;
  /** Runs the actions through the engine, instead of only spying on them. */
  live?: boolean;
  dispatch: Dispatch;
}

/** Built at the first render, so the countdown runs from now. */
function Fresh({ miss, then, agoMs = 0, live, dispatch }: FreshProps) {
  const [state, setState] = useState(() =>
    missed(Date.now() - agoMs, miss, then),
  );
  return (
    <SingleScreen
      state={state}
      dispatch={(action) => {
        dispatch(action);
        if (live)
          setState((s) =>
            reduce(s, { ...action, now: Date.now(), seed: Math.random() }),
          );
      }}
    />
  );
}

const meta = {
  title: "Screens/Single/AfterMiss",
  component: Fresh,
  parameters: { layout: "fullscreen" },
  args: { dispatch: fn() },
} satisfies Meta<typeof Fresh>;

export default meta;
type Story = StoryObj<typeof meta>;

const use: ActionInput = {
  type: "playCard",
  player: "nina",
  card: "second-chance",
};
const decline: ActionInput = { type: "declineAfterMiss" };
const undos = (dispatch: unknown) =>
  (dispatch as ReturnType<typeof fn>).mock.calls.filter(
    ([action]) => (action as ActionInput).type === "undo",
  ).length;

/** single-screen, "Pausa depois de um erro": Usar by click. */
export const SecondChance: Story = {
  args: { dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Nina errou a letra B")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Usar" }));
    await expect(args.dispatch).toHaveBeenCalledWith(use);
    await expect(args.dispatch).not.toHaveBeenCalledWith(decline);
  },
};

/** Key 1 is Usar. */
export const UseKey: Story = {
  args: { dispatch: fn() },
  play: async ({ args }) => {
    await expect(args.dispatch).not.toHaveBeenCalledWith(use);
    await userEvent.keyboard("1");
    await expect(args.dispatch).toHaveBeenCalledWith(use);
  },
};

export const WrongGuess: Story = {
  args: { miss: wrongGuess, dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    await expect(
      within(canvasElement).getByText("Nina errou o chute"),
    ).toBeVisible();
    await expect(
      within(canvasElement).getByRole("button", { name: "Desfazer chute" }),
    ).toBeEnabled();
    await expect(args.dispatch).not.toHaveBeenCalledWith(decline);
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledWith(decline);
  },
};

/** Desfazer is on the far left, before Usar. The click and both keys each undo once. */
export const Undo: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole("button", {
      name: "Desfazer letra",
    });
    // Alone in the line's left half; the other commands are on the right.
    await expect(button.parentElement!.children).toHaveLength(1);
    const use = within(canvasElement).getByRole("button", { name: "Usar" });
    await expect(button.getBoundingClientRect().right).toBeLessThan(
      use.getBoundingClientRect().left,
    );
    await userEvent.click(button);
    await expect(undos(args.dispatch)).toBe(1);
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(undos(args.dispatch)).toBe(2);
    await userEvent.keyboard("{Meta>}z{/Meta}");
    await expect(undos(args.dispatch)).toBe(3);
  },
};

/** At zero it still waits for the host. */
export const AtZero: Story = {
  args: { agoMs: 6_000, dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const prompt = within(canvasElement).getByRole("region", {
      name: "Pausa depois de um erro",
    });
    await expect(within(prompt).getByRole("timer")).toHaveTextContent(/^0$/);
    await expect(args.dispatch).not.toHaveBeenCalledWith(decline);
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledWith(decline);
  },
};

/** The word peek covers the pause: Esc closes only the peek, and 1 does nothing. */
export const UnderPeek: Story = {
  args: {
    then: [{ type: "setPause", reason: "peek", paused: true }],
    dispatch: fn(),
  },
  play: async ({ args, canvasElement }) => {
    await expect(
      within(canvasElement)
        .getByText("Nina errou a letra B")
        .closest("[inert]"),
    ).not.toBeNull();
    await userEvent.keyboard("1");
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "setPause",
      reason: "peek",
      paused: false,
    });
    await expect(args.dispatch).not.toHaveBeenCalledWith(use);
    await expect(args.dispatch).not.toHaveBeenCalledWith(decline);
  },
};

/** A click on the big card opens its details. */
export const OpenCardDetails: Story = {
  args: { dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const prompt = within(canvasElement).getByRole("region", {
      name: "Pausa depois de um erro",
    });
    await userEvent.click(
      within(prompt).getByRole("button", { name: "Segunda chance" }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "openCardDetails",
      details: { kind: "hand", owner: "nina", index: 1 },
    });
  },
};

/** Runs in the real engine, to play by hand: Usar keeps the turn, Não usar passes it. */
export const Live: Story = { args: { live: true } };
