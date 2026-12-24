import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import type { ActionInput } from "../../../engine/types";
import { stealing, type StealSetup } from "../../../fixtures/wire-card-steal";
import { expectPausedLine } from "../../../fixtures/ui-single-paused";
import type { Dispatch } from "../../../storage/useGame";
import { SingleScreen } from "../SingleScreen";

/** Keeps the game in story state; `undo` only reaches the spy, as reduce ignores it. */
function Live({ setup, dispatch }: { setup: StealSetup; dispatch: Dispatch }) {
  const [state, setState] = useState(() =>
    stealing(setup, "single", Date.now()),
  );
  return (
    <SingleScreen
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
  title: "Screens/Single/Steal",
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
const picker = (canvasElement: HTMLElement) =>
  within(
    within(canvasElement).getByRole("region", {
      name: "Escolha da carta roubada",
    }),
  );

/** Cancelar and Escape each send one undo (decision 110). */
async function cancels(canvasElement: HTMLElement, dispatch: unknown) {
  await userEvent.click(
    picker(canvasElement).getByRole("button", { name: /Cancelar/ }),
  );
  await expect(sent(dispatch, "undo")).toBe(1);
  await userEvent.keyboard("{Escape}");
  await expect(sent(dispatch, "undo")).toBe(2);
}

/** Nina already has X-Ray, so only Block and Curse have a key. */
export const Take: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const pick = picker(canvasElement);
    await expect(
      within(canvasElement).getByText("Clique na carta ou digite o número"),
    ).toBeVisible();
    await expect(pick.getByText("Nina já tem")).toBeVisible();
    await expect(
      within(canvasElement).getByRole("button", {
        name: "Desfazer Roubo de carta",
      }),
    ).toBeEnabled();
    await expect(
      pick.queryByRole("button", { name: "Pegar Raio-X" }),
    ).toBeNull();
    await userEvent.keyboard("3");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.keyboard("1");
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

/** Desfazer is last in the line. The click and both keys each undo once. */
export const Undo: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole("button", {
      name: "Desfazer Roubo de carta",
    });
    await expect(button.nextElementSibling).toHaveAccessibleName(
      "Menu da partida",
    );
    await userEvent.click(button);
    await expect(sent(args.dispatch, "undo")).toBe(1);
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(sent(args.dispatch, "undo")).toBe(2);
    await userEvent.keyboard("{Meta>}z{/Meta}");
    await expect(sent(args.dispatch, "undo")).toBe(3);
  },
};

/** Decision 119: Bia's revealed Shield can be taken though Nina holds one face down. */
export const LetThrough: Story = {
  args: { setup: { path: "letThrough" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(
      within(canvasElement).getByRole("button", {
        name: "Desfazer deixar passar",
      }),
    ).toBeEnabled();
    await cancels(canvasElement, args.dispatch);
    await userEvent.click(
      picker(canvasElement).getByRole("button", { name: "Pegar Escudo" }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "chooseSteal",
      from: "bia",
      card: "shield",
    });
    await expect(phaseOf(canvasElement)).toBe("turn");
  },
};

/** Rui reversed it, so he takes one of Nina's cards. */
export const Reversed: Story = {
  args: { setup: { path: "reversed" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const pick = picker(canvasElement);
    await expect(pick.getByText("Rui")).toBeVisible();
    await expect(pick.getByText("rouba")).toBeVisible();
    await expect(pick.getByText("Nina")).toBeVisible();
    await cancels(canvasElement, args.dispatch);
    await userEvent.keyboard("1");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "chooseSteal",
      from: "nina",
      card: "x-ray",
    });
    await expect(phaseOf(canvasElement)).toBe("turn");
    // Davi's and now Rui's, once anim-earn-card has landed it.
    await waitFor(
      () =>
        expect(
          within(canvasElement).getAllByRole("button", { name: "Raio-X" }),
        ).toHaveLength(2),
      { timeout: 5000 },
    );
  },
};

/** Leo deflected it to Davi, so Leo takes the card. */
export const Deflected: Story = {
  args: { setup: { path: "deflected" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const pick = picker(canvasElement);
    await expect(pick.getByText("Leo")).toBeVisible();
    await expect(pick.getByText("rouba")).toBeVisible();
    await expect(pick.getByText("Davi")).toBeVisible();
    await cancels(canvasElement, args.dispatch);
  },
};

/** Undo would bring Rui back instead of cancelling the play. */
export const PlayerLeft: Story = {
  args: { setup: { path: "playerLeft" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(
      picker(canvasElement).queryByRole("button", { name: /Cancelar/ }),
    ).toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};

/** A guard state: the face-down Shield reads "Virada", and nothing names it. */
export const FaceDown: Story = {
  args: { setup: { path: "faceDown" }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    const pick = picker(canvasElement);
    await expect(pick.getByText("Virada")).toBeVisible();
    await expect(pick.getAllByRole("button", { name: /Pegar/ })).toHaveLength(
      1,
    );
    await expect(canvasElement.innerHTML).not.toMatch(/shield|Escudo/i);
  },
};

/** The menu covers the stage: it goes inert, and no key picks or cancels. */
export const MenuOpen: Story = {
  args: { setup: { path: "take", pause: "menu" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(
      canvasElement.querySelector(
        "[inert] [aria-label='Escolha da carta roubada']",
      ),
    ).not.toBeNull();
    await userEvent.keyboard("1");
    await userEvent.keyboard("{Escape}");
    await expect(sent(args.dispatch, "chooseSteal")).toBe(0);
    await expect(sent(args.dispatch, "undo")).toBe(0);
  },
};

/** A pause carried in by undo, as in the X-Ray pick: nothing to pick or cancel, only Continuar and Desfazer. */
export const Paused: Story = {
  args: { setup: { path: "take", pause: "manual" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Jogo pausado")).toBeVisible();
    await expectPausedLine(canvasElement);
    await expect(canvas.getByText("Nina já tem")).toBeVisible();
    // Only Cancelar, grey.
    const buttons = picker(canvasElement).getAllByRole("button");
    await expect(buttons).toHaveLength(1);
    await expect(buttons[0]).toHaveAccessibleName("Cancelar");
    await expect(buttons[0]).toBeDisabled();
    await expect(
      canvas.getByRole("button", { name: "Desfazer Roubo de carta" }),
    ).toBeEnabled();
    await userEvent.keyboard("1");
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.keyboard(" ");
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
