import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import type { GameState, PauseReason } from "../../../engine/types";
import {
  davi,
  daviDefense,
  fullHand,
  heldCards,
  longest,
  roundOver,
  seven,
  three,
} from "../../../fixtures/fix-last-place-card-wait";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import { AdminScreen } from "../AdminScreen";
import { at, expectPage, viewport } from "../pageCheck";

/** Every action goes through the engine, with the same draw on every run. */
function Live({ start, dispatch }: { start: GameState; dispatch: Dispatch }) {
  const [state, setState] = useState(start);
  return (
    <AdminScreen
      state={state}
      dispatch={(action) => {
        dispatch(action);
        setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }));
      }}
    />
  );
}

const two = [three[1]!, davi];

const meta = {
  title: "Screens/Admin/LastPlaceCards",
  component: Live,
  parameters: { layout: "fullscreen", viewport },
  args: { start: heldCards([davi], "split"), dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

const next = { type: "closeLastPlaceCards" } as const;
const button = (canvasElement: HTMLElement, name: string) =>
  within(canvasElement).getByRole("button", { name });
const goOn = (canvasElement: HTMLElement) =>
  button(canvasElement, t("ui-host-controls.resume"));

const shows = async (
  canvasElement: HTMLElement,
  title: string,
  subtitle: string,
) => {
  const heading = within(canvasElement).getByRole("heading", { name: title });
  await expect(heading).toBeVisible();
  await expect(heading.nextElementSibling).toHaveTextContent(subtitle);
};

/** Clicks only: Enter and Space send nothing. */
export const Held: Story = {
  args: { dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    await shows(
      canvasElement,
      "Davi ganhou uma carta",
      "Carta do último lugar",
    );
    await userEvent.keyboard("{Enter} ");
    await expect(args.dispatch).not.toHaveBeenCalledWith(next);
    await expect(goOn(canvasElement)).toBeEnabled();
  },
};

/** host-panel-last-place-card. */
export const Tie: Story = {
  args: { start: heldCards(two, "split") },
  play: async ({ canvasElement }) => {
    await shows(
      canvasElement,
      "Cartas do último lugar",
      "Leo e Davi empataram",
    );
  },
};

/** Continuar takes Próxima rodada's place, off until the TV's reveal ends. */
export const LiveReveal: Story = {
  args: { start: roundOver(two, "split"), dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const place = (el: HTMLElement) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [x, y, width, height].map(Math.round);
    };
    const old = button(canvasElement, t("screen-single.nextRound"));
    const where = place(old);
    await userEvent.click(old);
    await expect(goOn(canvasElement)).toBeDisabled();
    await expect(place(goOn(canvasElement))).toEqual(where);
    await waitFor(() => expect(goOn(canvasElement)).toBeEnabled(), {
      timeout: 4000,
    });
    await userEvent.click(goOn(canvasElement));
    await expect(args.dispatch).toHaveBeenCalledTimes(2);
    await expect(
      await within(canvasElement).findByRole("button", { name: /^Pausar/ }),
    ).toBeVisible();
  },
};

/** The full hand's choice comes after Continuar, ready at once. */
export const TieFullHand: Story = {
  args: {
    start: heldCards([three[1]!, { ...daviDefense, hand: fullHand }], "split"),
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.queryByText(t("ui-incoming-card.ask"))).toBeNull();
    await userEvent.click(goOn(canvasElement));
    await expect(canvas.getByText(t("ui-incoming-card.ask"))).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: /^Recusar/ }));
    await expect(
      await canvas.findByRole("button", { name: /^Pausar/ }),
    ).toBeVisible();
  },
};

/** After an undo of Continuar: no events, so it is ready. */
export const AfterUndo: Story = {
  args: { start: heldCards(two, "split", { events: [] }) },
  play: async ({ canvasElement }) => {
    await expect(goOn(canvasElement)).toBeEnabled();
  },
};

/** Owner decision 132: it works, with no second Continuar, and the round starts paused. */
export const PausedByHost: Story = {
  args: {
    start: heldCards([davi], "split", { pauseReasons: ["manual"] }),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(goOn(canvasElement));
    // The turn's own Continuar.
    await waitFor(() =>
      expect(within(canvasElement).getByRole("main").dataset.phase).toBe(
        "turn",
      ),
    );
    await expect(
      within(canvasElement).getByRole("button", { name: /^Continuar/ }),
    ).toBeVisible();
  },
};

const covered = (reason: PauseReason): Story => ({
  args: {
    start: heldCards([davi], "split", { pauseReasons: [reason] }),
  },
  play: async ({ canvasElement }) => {
    await expect(goOn(canvasElement)).toBeDisabled();
  },
});
export const UnderMenu = covered("menu");
export const UnderPeek = covered("peek");

/** The details of a face-down defense take the center and name none. */
export const FaceDownDetails: Story = {
  args: { start: heldCards([daviDefense], "split") },
  play: async ({ canvas, canvasElement }) => {
    const list = within(
      canvasElement.querySelector('[data-part="held-card"]')!,
    );
    await userEvent.click(list.getByRole("button"));
    await expect(
      canvas.queryByRole("heading", { name: "Davi ganhou uma carta" }),
    ).toBeNull();
    await expect(canvasElement.innerHTML).not.toContain("shield");
    await userEvent.keyboard("{Escape}");
    await expect(goOn(canvasElement)).toBeEnabled();
  },
};

const page = (size: Parameters<typeof at>[0], last = seven): Story => ({
  args: { start: heldCards(last, "split") },
  globals: at(size),
  play: ({ canvasElement }) => expectPage(canvasElement),
});

/** In a short window the list scrolls and Continuar stays where it was. */
export const ListScrolls: Story = {
  args: { start: heldCards(seven, "split") },
  globals: at("960x600"),
  play: async ({ canvasElement }) => {
    const top = () => goOn(canvasElement).getBoundingClientRect().top;
    const before = top();
    const cards = canvasElement.querySelectorAll('[data-part="held-card"]');
    cards[cards.length - 1]!.scrollIntoView({ block: "end" });
    await expect(cards[0]!.getBoundingClientRect().top).toBeLessThan(before);
    await expect(top()).toBe(before);
  },
};

/** The longest content. */
export const PageOne960x600: Story = page("960x600", [longest]);
export const Page960x600: Story = page("960x600");
export const Page1024x768: Story = page("1024x768");
export const Page1440x900: Story = page("1440x900");
export const Page2560x1080: Story = page("2560x1080");
