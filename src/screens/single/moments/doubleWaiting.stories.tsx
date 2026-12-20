import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { toHeldCard } from "../../../engine/hand";
import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type { CardId, GameState } from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import { SingleScreen } from "../SingleScreen";

interface Setup {
  /** Nina's held cards, beside the Doubles played from her first slot. */
  hand?: CardId[];
  doubles?: number;
}

/** Nina's turn, with her played Doubles waiting. */
function game(
  { hand = ["x-ray", "shield"], doubles = 1 }: Setup,
  now: number,
): GameState {
  return startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode: "single" },
      players: [
        makePlayer("bia", { name: "Bia", score: 14 }),
        makePlayer("leo", { name: "Leo", score: 9 }),
        makePlayer("nina", {
          name: "Nina",
          score: 17,
          hand: hand.map((card) => toHeldCard(card)),
        }),
        makePlayer("davi", { name: "Davi", score: 6 }),
        makePlayer("rui", { name: "Rui", score: 12, out: true }),
      ],
      round: makeRound({
        word: "aeroporto",
        category: "places",
        called: ["A", "T", "M", "S"],
        revealed: [0, 7],
        prizePosition: 7,
        startingPlayer: "bia",
      }),
      roundNumber: 3,
      turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 1 },
      effects: Array.from({ length: doubles }, (_, i) => ({
        id: i + 1,
        card: "double",
        from: "nina",
        on: "nina",
        sinceRound: 3,
        spent: false,
        slot: 0,
      })),
      nextId: 100,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 15_000,
  );
}

function Live({ setup, dispatch }: { setup: Setup; dispatch: Dispatch }) {
  const [state, setState] = useState(() => game(setup, Date.now()));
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
  title: "Screens/Single/DoubleWaiting",
  component: Live,
  parameters: { layout: "fullscreen" },
  args: { setup: {}, dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

const button = (root: HTMLElement, name: string | RegExp) =>
  within(root).getByRole("button", { name });
const hand = (root: HTMLElement) =>
  within(root).getByRole("group", { name: t("ui-stage-footer.hand") });
/** Whether the middle of `el` is what a click there would hit. */
const onTop = (el: Element) => {
  const r = el.getBoundingClientRect();
  return el.contains(
    document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
  );
};

/** Dobro lifted with "×2". A played card closes the Cut In offer, so no tab shows. */
export const One: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(hand(canvasElement)).getByText("×2")).toBeVisible();
  },
};

export const Two: Story = {
  args: { setup: { doubles: 2 } },
  play: async ({ canvasElement }) => {
    await expect(within(hand(canvasElement)).getByText("×4")).toBeVisible();
  },
};

/** "Chute": the pile stays lit above the scrim. */
export const Typing: Story = {
  args: { setup: { doubles: 2 } },
  play: async ({ canvasElement }) => {
    await userEvent.keyboard("{Enter}");
    await expect(
      onTop(canvasElement.querySelector('[data-part="waiting-double"]')!),
    ).toBe(true);
  },
};

/** Picking X-Ray's position: the pile is under the backdrop with the rest. */
export const UnderPositionPick: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(button(hand(canvasElement), "Raio-X"));
    await userEvent.click(
      button(canvasElement, t("ui-admin-turn-controls.play")),
    );
    await expect(canvasElement.querySelector("main")).toHaveAttribute(
      "data-phase",
      "choosingPosition",
    );
    const pile = canvasElement.querySelector('[data-part="waiting-double"]')!;
    await expect(onTop(pile)).toBe(false);
  },
};

/** Opens the waiting Double: Jogar is there, but never works. */
const opens: Story["play"] = async ({ args, canvasElement }) => {
  await userEvent.click(
    within(hand(canvasElement)).getAllByRole("button", { name: "Dobro" })[0]!,
  );
  await expect(args.dispatch).toHaveBeenLastCalledWith({
    type: "openCardDetails",
    details: { kind: "waiting", owner: "nina" },
  });
  await expect(
    button(canvasElement, t("ui-admin-turn-controls.play")),
  ).toBeDisabled();
};

export const Details: Story = { args: { dispatch: fn() }, play: opens };

/** Even when another Dobro in hand could be played, which its own details allow. */
export const DetailsWithSecondDouble: Story = {
  args: { setup: { hand: ["double", "block"] }, dispatch: fn() },
  play: async (context) => {
    const { canvasElement } = context;
    await opens(context);
    await userEvent.keyboard("{Escape}");
    await userEvent.click(
      within(hand(canvasElement)).getAllByRole("button", { name: "Dobro" })[1]!,
    );
    await expect(
      button(canvasElement, t("ui-admin-turn-controls.play")),
    ).toBeEnabled();
  },
};
