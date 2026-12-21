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
import { crowd, longRound } from "../../../fixtures/ui-admin-moments-smaller";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import { AdminScreen } from "../AdminScreen";
import { at, expectPage, viewport } from "../pageCheck";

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
const wrongGuess: ActionInput = { type: "judgeGuess", correct: false };

/** Nina, holding Second Chance and a face-down Shield, misses with 45 s left; `then` runs after it. Without `miss`, she doesn't. */
function missed(
  now: number,
  miss: ActionInput | null = letter,
  then: ActionInput[] = [],
  long = false,
  hand: HeldCard[] = [up("x-ray"), up("second-chance"), down("shield")],
) {
  const turn = startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode: "split" },
      players: long
        ? crowd("second-chance")
        : [
            makePlayer("bia", { name: "Bia", score: 14, hand: [up("double")] }),
            makePlayer("leo", { name: "Leo", score: 9 }),
            makePlayer("nina", {
              name: "Nina",
              score: 17,
              roundPoints: 4,
              streak: 1,
              hand,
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
        ...(long && longRound),
      }),
      roundNumber: 3,
      turn: { player: "nina" },
      nextId: 10,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 15_000,
  );
  return [...(miss ? [miss] : []), ...then].reduce<GameState>(
    (state, action) => reduce(state, { ...action, now, seed: 1 }),
    turn,
  );
}

interface FreshProps {
  miss?: ActionInput | null;
  /** Nina's hand, instead of X-Ray, Second Chance and a Shield. */
  hand?: HeldCard[];
  /** After the miss: a pause, an open card. */
  then?: ActionInput[];
  /** Eight players with long names and full hands, and the longest phrase. */
  long?: boolean;
  /** Runs the actions through the engine, instead of only spying on them. */
  live?: boolean;
  dispatch: Dispatch;
}

/** Built at the first render, so the countdown runs from now. */
function Fresh({ miss, hand, then, long, live, dispatch }: FreshProps) {
  const [state, setState] = useState(() =>
    missed(Date.now(), miss, then, long, hand),
  );
  return (
    <AdminScreen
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
  title: "Screens/Admin/AfterMiss",
  component: Fresh,
  parameters: { layout: "fullscreen", viewport },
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

/** host-panel, "Pausa depois de um erro". Clicks only: 1 and Esc send nothing. */
export const SecondChance: Story = {
  args: { dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("heading", { name: "Nina errou a letra B" }),
    ).toBeVisible();
    await expect(canvas.getByText("A vez passa para Davi")).toBeVisible();
    await expect(canvas.getByText(/vez em pausa/)).toBeVisible();
    await userEvent.keyboard("1");
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalledWith(use);
    await expect(args.dispatch).not.toHaveBeenCalledWith(decline);
    await userEvent.click(
      canvas.getByRole("button", { name: /Usar Segunda chance/ }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith(use);
    await userEvent.click(canvas.getByRole("button", { name: /Não usar/ }));
    await expect(args.dispatch).toHaveBeenCalledWith(decline);
  },
};

export const WrongGuess: Story = {
  args: { miss: wrongGuess },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("heading", {
        name: "Nina errou o chute",
      }),
    ).toBeVisible();
  },
};

/** The card details take the center. */
export const UnderDetails: Story = {
  args: {
    then: [
      {
        type: "openCardDetails",
        details: { kind: "hand", owner: "nina", index: 1 },
      },
    ],
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole("region", {
        name: "Pausa depois de um erro",
        hidden: true,
      }),
    ).toBeNull();
  },
};

const lockedPlay: Story["play"] = async ({ args, canvasElement }) => {
  // hidden: the open menu makes what is behind it inert.
  for (const name of [/Usar Segunda chance/, /Não usar/]) {
    const button = within(canvasElement).getByRole("button", {
      name,
      hidden: true,
    });
    await expect(button).toBeDisabled();
    button.click();
  }
  await expect(args.dispatch).not.toHaveBeenCalledWith(use);
  await expect(args.dispatch).not.toHaveBeenCalledWith(decline);
};

/** host-panel-after-miss-locked: under the host's pause the engine refuses both, so they are grey and off. */
export const Locked: Story = {
  args: {
    then: [{ type: "setPause", reason: "manual", paused: true }],
    dispatch: fn(),
  },
  play: lockedPlay,
};

export const LockedByMenu: Story = {
  args: {
    then: [{ type: "setPause", reason: "menu", paused: true }],
    dispatch: fn(),
  },
  play: lockedPlay,
};

export const LockedByPeek: Story = {
  args: {
    then: [{ type: "setPause", reason: "peek", paused: true }],
    dispatch: fn(),
  },
  play: lockedPlay,
};

/** Runs in the real engine, to play by hand: Usar keeps the turn, Não usar passes it. */
export const Live: Story = { args: { live: true } };

/** The moment's moves that run, by the property they move. */
const moving = (el: Element) =>
  el
    .getAnimations()
    .flatMap((move) =>
      move instanceof CSSTransition && move.playState === "running"
        ? [move.transitionProperty]
        : [],
    );

/** Usar: the prompt goes at once, and the turn's controls rise in. */
export const UsesSecondChance: Story = {
  args: { live: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: /Usar Segunda chance/ }),
    );
    await expect(
      canvas.queryByRole("region", { name: "Pausa depois de um erro" }),
    ).toBeNull();
    const turn = canvas
      .getByRole("heading", { name: /Nina/ })
      .closest('[class*="col-start-1"]')!;
    await expect(moving(turn)).toContain("translate");
  },
};

/** Extra Life, from the turn: the number in Nina's row goes up and swells. */
export const PlaysExtraLife: Story = {
  args: { live: true, miss: null, hand: [up("x-ray"), up("extra-life")] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const number = (left: number) =>
      [...canvasElement.querySelectorAll('[data-row="nina"] [role="img"]')]
        .find(
          (el) =>
            el.getAttribute("aria-label") ===
            t("ui-player-panel.guesses", { left, max: left }),
        )
        ?.querySelector("span");
    await expect(number(2)).toBeTruthy();
    await userEvent.click(
      canvas.getByRole("button", { name: "Jogar Vida extra" }),
    );
    const swell = number(3)!.getAnimations()[0];
    await expect(swell).toBeDefined();
    await expect(swell!.playState).toBe("running");
    await swell!.finished;
    await expect(number(3)!.getAnimations()).toHaveLength(0);
  },
};

/** The longest content in a window of this size. */
const pageAt = (size: Parameters<typeof at>[0]): Story => ({
  args: { long: true },
  globals: at(size),
  play: ({ canvasElement }) => expectPage(canvasElement),
});

export const Page1024x768: Story = pageAt("1024x768");
export const Page1440x900: Story = pageAt("1440x900");
export const Page960x600: Story = pageAt("960x600");
