import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { landedAt } from "../../../animations/anim-last-place.timing";
import { reduce } from "../../../engine/reduce";
import type { GameState } from "../../../engine/types";
import {
  davi,
  daviDefense,
  fullHand,
  heldCards,
  roundOver,
  seven,
  three,
} from "../../../fixtures/fix-last-place-card-wait";
import { expectResultsBehind } from "../../../fixtures/round-end-behind";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import { SingleScreen } from "../SingleScreen";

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
  title: "Screens/Single/LastPlaceCards",
  component: Live,
  parameters: { layout: "fullscreen" },
  args: { start: heldCards([davi], "single"), dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

const next = { type: "closeLastPlaceCards" } as const;

/** The cards' own line: the moments under it are inert. */
const button = (canvasElement: HTMLElement, name: RegExp) =>
  within(canvasElement)
    .getAllByRole("button", { name })
    .find((el) => !el.closest("[inert]"))!;
const goOn = (canvasElement: HTMLElement) =>
  button(canvasElement, /^Continuar/);
const phase = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("main").dataset.phase;

/** Over the results. Enter and the button continue; there is an undo. */
export const Held: Story = {
  args: { dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const region = within(canvasElement).getByRole("region", {
      name: "Davi ganhou uma carta",
    });
    await expectResultsBehind(region);
    await expect(goOn(canvasElement)).toBeEnabled();
    await expect(button(canvasElement, /^Desfazer/)).toHaveAccessibleName(
      "Desfazer rodada nova",
    );
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith(next);
    await waitFor(() => expect(phase(canvasElement)).toBe("turn"));
  },
};

export const Tie: Story = {
  args: { start: heldCards(three, "single") },
};
export const SevenTied: Story = {
  args: { start: heldCards(seven, "single") },
};

/** From the round end: Continuar is off, and Enter does nothing, until the last card has landed. */
export const LiveReveal: Story = {
  args: { start: roundOver(three, "single"), dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const pressed = performance.now();
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).toHaveBeenCalledTimes(1);
    await expect(goOn(canvasElement)).toBeDisabled();
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(goOn(canvasElement)).toBeEnabled(), {
      timeout: 4000,
    });
    // Time, not the cards' scale: a slow window draws them late.
    await expect(performance.now() - pressed).toBeGreaterThanOrEqual(
      landedAt(three.length) * 1000,
    );
    await userEvent.click(goOn(canvasElement));
    await expect(args.dispatch).toHaveBeenCalledTimes(2);
    await expect(phase(canvasElement)).toBe("turn");
  },
};

/** A tie with a full hand: the cards, then "Qual carta sai?" at once, then the round. */
export const LiveTieFullHand: Story = {
  args: {
    start: heldCards([three[1]!, { ...daviDefense, hand: fullHand }], "single"),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const choice = { name: t("ui-incoming-card.region") };
    await expect(canvas.queryByRole("region", choice)).toBeNull();
    await userEvent.click(goOn(canvasElement));
    const region = canvas.getByRole("region", choice);
    await expect(region).toHaveTextContent("Davi já tem três cartas");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(phase(canvasElement)).toBe("turn"));
  },
};

/** After an undo of Continuar: no events, so nothing plays and Continuar is ready. */
export const AfterUndo: Story = {
  args: { start: heldCards(three, "single", { events: [] }) },
  play: async ({ canvasElement }) => {
    await expect(goOn(canvasElement)).toBeEnabled();
    await expect(
      canvasElement.querySelector(
        '[aria-hidden="true"] [data-part="held-card"]',
      ),
    ).toBeNull();
  },
};

/** Continuar still works, and the round starts paused. */
export const PausedByHost: Story = {
  args: {
    start: heldCards([davi], "single", { pauseReasons: ["manual"] }),
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(
      canvas.queryByText(t("wire-card-position.gamePaused")),
    ).toBeNull();
    await userEvent.click(goOn(canvasElement));
    await expect(
      await canvas.findByText(t("wire-card-position.gamePaused")),
    ).toBeVisible();
  },
};

/** A click opens the card's details; Enter waits until they close. */
export const CardOpen: Story = {
  args: { start: heldCards(three, "single"), dispatch: fn() },
  play: async ({ args, canvas, canvasElement }) => {
    const cards = within(
      canvas.getByRole("region", { name: "Cartas do último lugar" }),
    );
    await userEvent.click(
      cards.getByRole("button", { name: "Eliminar 1 letra" }),
    );
    await expect(canvas.getByText("Carta de Leo")).toBeVisible();
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).not.toHaveBeenCalledWith(next);
    await userEvent.keyboard("{Escape}");
    await expect(goOn(canvasElement)).toBeEnabled();
  },
};

/** The details of a defense say nothing about which one it is. */
export const FaceDownDetails: Story = {
  args: { start: heldCards([daviDefense], "single") },
  play: async ({ canvas, canvasElement }) => {
    const cards = within(
      canvas.getByRole("region", { name: "Davi ganhou uma carta" }),
    );
    await userEvent.click(cards.getByRole("button"));
    await expect(canvas.getByText("Carta de Davi")).toBeVisible();
    await expect(canvasElement.innerHTML).not.toContain("shield");
  },
};

/** The menu over it: Enter does nothing. */
export const UnderMenu: Story = {
  args: {
    start: heldCards([davi], "single", { pauseReasons: ["menu"] }),
    dispatch: fn(),
  },
  play: async ({ args }) => {
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).not.toHaveBeenCalledWith(next);
  },
};

export const Small1024x768: Story = {
  ...SevenTied,
  globals: { viewport: { value: "1024x768", isRotated: false } },
};
