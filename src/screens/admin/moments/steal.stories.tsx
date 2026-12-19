import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import type { ActionInput } from "../../../engine/types";
import { stealing, type StealSetup } from "../../../fixtures/wire-card-steal";
import type { Dispatch } from "../../../storage/useGame";
import { AdminScreen } from "../AdminScreen";

/** Keeps the game in story state; `undo` only reaches the spy, as reduce ignores it. */
function Live({ setup, dispatch }: { setup: StealSetup; dispatch: Dispatch }) {
  const [state, setState] = useState(() =>
    stealing(setup, "split", Date.now()),
  );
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

const meta = {
  title: "Screens/Admin/Steal",
  component: Live,
  parameters: { layout: "fullscreen" },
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
    await expect(canvas.getByText("Qual carta de Davi?")).toBeVisible();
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
    await expect(canvas.getByText("Qual carta de Nina?")).toBeVisible();
    await expect(canvas.getByText("Carta de Rui")).toBeVisible();
    await cancels(canvasElement, args.dispatch);
  },
};

/** Leo deflected it to Davi, so Leo takes the card. */
export const Deflected: Story = {
  args: { setup: { path: "deflected" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Qual carta de Davi?")).toBeVisible();
    await expect(canvas.getByText("Carta de Leo")).toBeVisible();
    await cancels(canvasElement, args.dispatch);
  },
};

/** Undo would bring Rui back instead of cancelling the play. */
export const PlayerLeft: Story = {
  args: { setup: { path: "playerLeft" }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Qual carta de Davi?")).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Cancelar" })).toBeNull();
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
      within(canvasElement).queryByText("Qual carta de Davi?"),
    ).toBeNull();
  },
};

/** A long title is cut before it reaches Cancelar. */
export const LongNames: Story = {
  args: { setup: { path: "take", longNames: true }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const title = canvas.getByText(/^Qual carta de Maria Eduarda/);
    // One line, ending in "…".
    await expect(title.scrollWidth).toBeGreaterThan(title.clientWidth);
    await expect(title.getBoundingClientRect().right).toBeLessThanOrEqual(
      canvas.getByRole("button", { name: "Cancelar" }).getBoundingClientRect()
        .left,
    );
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
