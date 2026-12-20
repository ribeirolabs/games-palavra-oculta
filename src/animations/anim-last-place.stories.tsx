import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, waitFor, within } from "storybook/test";

import { lastPlaceHold } from "../engine/getting/last-place";
import { reduce } from "../engine/reduce";
import type { GameState } from "../engine/types";
import { eventually } from "../fixtures/anim-double";
import {
  davi,
  heldCards,
  roundOver,
  seven,
  three,
} from "../fixtures/fix-last-place-card-wait";
import { TvScreen } from "../screens/tv/TvScreen";
import { FIRST_AT, GAP } from "./anim-last-place.timing";

// Developer text, not game text. "Host" presses Próxima rodada, then
// Continuar; "Back" returns to the start, to watch it again.

function Play({ start }: { start: GameState }) {
  const [state, setState] = useState(start);
  return (
    <>
      <TvScreen state={state} />
      <div className="fixed top-0 left-0 z-50 flex gap-2 bg-iron-975 px-2 text-brass-300">
        <button
          type="button"
          onClick={() =>
            setState((s) =>
              reduce(s, {
                type: lastPlaceHold(s) ? "closeLastPlaceCards" : "nextRound",
                now: Date.now(),
                seed: 1,
              }),
            )
          }
        >
          Host
        </button>
        <button
          type="button"
          // As storage-undo does: the state from before, with no events
          onClick={() => setState({ ...start, events: [] })}
        >
          Back
        </button>
      </div>
    </>
  );
}

const meta = {
  title: "Animations/LastPlace",
  component: Play,
  parameters: { layout: "fullscreen" },
  args: { start: roundOver([davi], "split") },
} satisfies Meta<typeof Play>;

export default meta;
type Story = StoryObj<typeof meta>;

const host = (root: HTMLElement) =>
  userEvent.click(within(root).getByRole("button", { name: "Host" }));
/** The scene's cards, not the moment's. */
const cards = (root: HTMLElement) => [
  ...root.querySelectorAll('[aria-hidden="true"] [data-part="held-card"]'),
];

/** The cards pop in one after the other, then the moment takes over. */
const reveal =
  (count: number): Story["play"] =>
  async ({ canvasElement }) => {
    await host(canvasElement);
    await waitFor(() => expect(cards(canvasElement)).toHaveLength(count));
    // Nothing of the moment, nor of anim-earn-card, while they come in.
    await expect(
      within(canvasElement).queryByRole("region", { name: /último|ganhou/ }),
    ).toBeNull();
    // From the animations, not the screen: a slow window can skip a card's start.
    const starts = cards(canvasElement).map((card) =>
      Number(card.getAnimations()[0]?.effect?.getTiming().delay),
    );
    for (const [i, start] of starts.entries())
      await expect(start).toBeCloseTo((FIRST_AT + GAP * i) * 1000);
    await eventually(() => expect(cards(canvasElement)).toHaveLength(0));
    await expect(
      within(canvasElement).getByRole("region", { name: /último|ganhou/ }),
    ).toBeVisible();
  };

export const One: Story = { play: reveal(1) };
export const Three: Story = {
  args: { start: roundOver(three, "split") },
  play: reveal(3),
};
export const Seven: Story = {
  args: { start: roundOver(seven, "split") },
  play: reveal(7),
};

/** Continuar: the cards fade out over the round, which is already there. */
export const Closing: Story = {
  args: { start: heldCards(three, "split") },
  play: async ({ canvasElement }) => {
    await host(canvasElement);
    await waitFor(() => expect(cards(canvasElement)).toHaveLength(3));
    await waitFor(() => expect(cards(canvasElement)).toHaveLength(0));
    await expect(
      within(canvasElement).queryByRole("region", { name: /último/ }),
    ).toBeNull();
  },
};

/** A 21:9 window: the veil reaches its sides. */
export const Wide2560: Story = {
  ...Three,
  globals: { viewport: { value: "2560x1080", isRotated: false } },
};

/** The cards are there at once. Only this query is faked, and only while the story runs. */
export const ReducedMotion: Story = {
  beforeEach: () => {
    const real = window.matchMedia;
    window.matchMedia = (query) =>
      query === "(prefers-reduced-motion: reduce)"
        ? ({ matches: true } as MediaQueryList)
        : real.call(window, query);
    return () => {
      window.matchMedia = real;
    };
  },
  play: async ({ canvasElement }) => {
    await host(canvasElement);
    await expect(
      within(canvasElement).getByRole("region", {
        name: "Davi ganhou uma carta",
      }),
    ).toBeVisible();
    await expect(cards(canvasElement)).toHaveLength(0);
  },
};
