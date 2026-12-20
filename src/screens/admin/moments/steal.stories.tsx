import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import type { ActionInput, GameState } from "../../../engine/types";
import { makeRound } from "../../../fixtures";
import {
  crowd,
  longNames,
  longRound,
} from "../../../fixtures/ui-admin-moments-smaller";
import { stealing, type StealSetup } from "../../../fixtures/wire-card-steal";
import type { Dispatch } from "../../../storage/useGame";
import { AdminScreen } from "../AdminScreen";
import { at, expectPage, viewport } from "../pageCheck";

type Setup = StealSetup & {
  /** What is left of the turn, instead of 38 s. */
  leftMs?: number;
};

function open({ leftMs, ...setup }: Setup, now: number): GameState {
  const state = stealing(setup, "split", now);
  return leftMs === undefined || !state.turnTimer
    ? state
    : { ...state, turnTimer: { ...state.turnTimer, endsAt: now + leftMs } };
}

/** Keeps the game in story state; `undo` only reaches the spy, as reduce ignores it. */
function Live({ setup, dispatch }: { setup: Setup; dispatch: Dispatch }) {
  const [state, setState] = useState(() => open(setup, Date.now()));
  return (
    <AdminScreen
      state={state}
      dispatch={(action) => {
        dispatch(action);
        setState((s) =>
          reduce(s, { ...action, now: Date.now(), seed: Math.random() }),
        );
      }}
    />
  );
}

/** Nina takes from Davi among eight long names and full hands, under the longest phrase. */
const longest: Setup = {
  path: "take",
  after: {
    players: crowd("toll"),
    round: makeRound({ ...longRound, startingPlayer: "nina" }),
  },
};

const meta = {
  title: "Screens/Admin/Steal",
  component: Live,
  parameters: { layout: "fullscreen", viewport },
  args: { setup: { path: "take" }, dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

const phaseOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector("main")?.dataset.phase;
const sent = (dispatch: unknown, type: ActionInput["type"]) =>
  (dispatch as ReturnType<typeof fn>).mock.calls.filter(
    ([action]) => (action as ActionInput).type === type,
  ).length;
const ringArc = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("timer").querySelectorAll("circle")[2];
const title = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("heading", { name: /^Qual carta de/ });
const region = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("region", {
    name: "Escolha da carta roubada",
  });

/** A click on Cancelar sends one undo (decision 110); Escape sends nothing. */
async function cancels(canvasElement: HTMLElement, dispatch: unknown) {
  await userEvent.keyboard("{Escape}");
  await expect(dispatch).not.toHaveBeenCalled();
  await userEvent.click(
    within(canvasElement).getByRole("button", { name: "Cancelar" }),
  );
  await expect(sent(dispatch, "undo")).toBe(1);
}

/** Click only: no keys, so no key chips. */
export const Take: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(title(canvasElement)).toHaveTextContent("Qual carta de Davi?");
    await expect(
      canvas.getByText("Pegue uma carta aberta de outro jogador"),
    ).toBeVisible();
    await expect(canvas.getByText("Nina já tem")).toBeVisible();
    await expect(
      region(canvasElement).querySelector("[aria-keyshortcuts]"),
    ).toBeNull();
    await userEvent.keyboard("1");
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.click(
      canvas.getByRole("button", { name: "Pegar Bloqueio" }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "chooseSteal",
      from: "davi",
      card: "block",
    });
    await expect(phaseOf(canvasElement)).toBe("turn");
  },
};

export const Cancel: Story = {
  args: { dispatch: fn() },
  play: ({ canvasElement, args }) => cancels(canvasElement, args.dispatch),
};

/** Decision 119: Bia's revealed Shield can be taken though Nina holds one face down. */
export const LetThrough: Story = {
  args: { setup: { path: "letThrough" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "Pegar Escudo" }),
    ).toBeVisible();
    await cancels(canvasElement, args.dispatch);
  },
};

/** Rui reversed it, so he takes one of Nina's cards. */
export const Reversed: Story = {
  args: { setup: { path: "reversed" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(title(canvasElement)).toHaveTextContent("Qual carta de Nina?");
    await expect(canvas.getByText("Carta de Rui")).toBeVisible();
    await cancels(canvasElement, args.dispatch);
  },
};

/** Leo deflected it to Davi, so Leo takes the card. */
export const Deflected: Story = {
  args: { setup: { path: "deflected" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(title(canvasElement)).toHaveTextContent("Qual carta de Davi?");
    await expect(canvas.getByText("Carta de Leo")).toBeVisible();
    await cancels(canvasElement, args.dispatch);
  },
};

/** Undo would bring Rui back instead of cancelling the play. */
export const PlayerLeft: Story = {
  args: { setup: { path: "playerLeft" }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(title(canvasElement)).toHaveTextContent("Qual carta de Davi?");
    await expect(
      canvas.getByRole("button", { name: "Cancelar" }),
    ).toBeDisabled();
  },
};

/** A guard state: the face-down Shield reads "Virada", and nothing names it. */
export const FaceDown: Story = {
  args: { setup: { path: "faceDown" }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Virada")).toBeVisible();
    await expect(canvas.getAllByRole("button", { name: /Pegar/ })).toHaveLength(
      1,
    );
    await expect(canvasElement.innerHTML).not.toMatch(/shield|Escudo/i);
  },
};

/** The card details center takes over while a card is open. */
export const CardDetailsOpen: Story = {
  args: {
    setup: {
      path: "take",
      after: { cardDetails: { kind: "hand", owner: "davi", index: 0 } },
    },
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole("heading", { name: /^Qual carta/ }),
    ).toBeNull();
  },
};

/** A long title wraps or cuts its name before it reaches Cancelar. */
export const LongNames: Story = {
  args: { setup: { path: "take", longNames: true }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      title(canvasElement).getBoundingClientRect().right,
    ).toBeLessThanOrEqual(
      canvas.getByRole("button", { name: "Cancelar" }).getBoundingClientRect()
        .left,
    );
  },
};

/** Only the name is cut, with all of it in its title. */
export const LongNameCut: Story = {
  args: { setup: longest },
  globals: at("480x600"),
  play: async ({ canvasElement }) => {
    const name = within(title(canvasElement)).getByTitle(longNames.davi);
    await expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
  },
};

/** Held by the menu, which Continuar can't clear: the cards are dimmed and Cancelar is off. */
export const MenuHeld: Story = {
  args: { setup: { path: "take", pause: "menu" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      within(region(canvasElement)).queryAllByRole("button"),
    ).toHaveLength(0);
    await expect(
      canvas.queryByRole("button", { name: "Continuar" }),
    ).toBeNull();
    const cancel = canvas.getByRole("button", { name: "Cancelar" });
    await expect(cancel).toBeDisabled();
    cancel.click();
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};

/** A pause carried in, as in the X-Ray pick: nothing to pick or cancel, and Continuar resumes. */
export const Paused: Story = {
  args: { setup: { path: "take", pause: "manual" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      within(region(canvasElement)).queryAllByRole("button"),
    ).toHaveLength(0);
    await expect(canvas.getByText("Nina já tem")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Cancelar" }),
    ).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Continuar" }));
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "setPause",
      reason: "manual",
      paused: false,
    });
    await expect(
      canvas.getByRole("button", { name: "Pegar Bloqueio" }),
    ).toBeVisible();
  },
};

/** Red from 15 s on, as in the turn. */
export const LastFifteenSeconds: Story = {
  args: { setup: { path: "take", leftMs: 15_000 } },
  play: async ({ canvasElement }) => {
    await expect(ringArc(canvasElement)).toHaveClass("stroke-wrong-375");
  },
};

/** Still gold at 16 s. */
export const SixteenSeconds: Story = {
  // One second to look before 15.
  args: { setup: { path: "take", leftMs: 16_900 } },
  play: async ({ canvasElement }) => {
    await expect(ringArc(canvasElement)).toHaveClass("stroke-gold-260");
  },
};

/** The longest content in a window of this size. */
const pageAt = (size: Parameters<typeof at>[0]): Story => ({
  args: { setup: longest },
  globals: at(size),
  play: ({ canvasElement }) => expectPage(canvasElement),
});

export const Page1024x768: Story = pageAt("1024x768");
export const Page1440x900: Story = pageAt("1440x900");
export const Page960x600: Story = pageAt("960x600");
