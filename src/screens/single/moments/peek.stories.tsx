import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import { setPauseReason, startTimer } from "../../../engine/timer";
import type { GameState, Letter } from "../../../engine/types";
import { singleView } from "../../../engine/view";
import { positionsOf } from "../../../engine/word";
import { makeRound, makeState, sampleSettings } from "../../../fixtures";
import PeekMoment from "./peek";

/** Ana's turn, 45 s left. By default "aeroporto" with A, O and T on the table and the prize on the T. */
function game(
  word = "aeroporto",
  called: Letter[] = ["A", "O", "T"],
  prizePosition = 7,
): GameState {
  const revealed = called.flatMap((letter) => positionsOf(word, letter));
  const base = makeState({
    settings: { ...sampleSettings, screenMode: "single" },
    round: makeRound({ word, called, revealed, prizePosition }),
  });
  const now = Date.now();
  return startTimer(
    base,
    "turnTimer",
    { kind: "turn", owner: "ana", durationMs: 60_000 },
    now - 15_000,
  );
}

/** As the menu will: the engine stops the turn timer. */
const peeking = (state: GameState) =>
  setPauseReason(state, "peek", true, Date.now());

const holdButton = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("button", { name: /Segure/ });

const meta = {
  title: "Screens/Single/Peek",
  component: PeekMoment,
  parameters: { layout: "fullscreen" },
  args: {
    view: singleView(peeking(game())),
    dispatch: fn(),
    panel: null,
    setPanel: () => {},
  },
} satisfies Meta<typeof PeekMoment>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The warning only: no tile in the DOM. */
export const Warning: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryAllByRole("img")).toHaveLength(0);
  },
};

/** Enter shows the word, letting go hides it, and only Esc resumes the timer. */
export const HoldToSee: Story = {
  args: { dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    // One session, so "{/Enter}" releases the key "{Enter>}" holds.
    const user = userEvent.setup();
    holdButton(canvasElement).focus();
    await user.keyboard("{Enter>}");
    await expect(canvas.getAllByRole("img")).toHaveLength(9);
    await user.keyboard("{/Enter}");
    await expect(canvas.queryAllByRole("img")).toHaveLength(0);
    await expect(args.dispatch).not.toHaveBeenCalled();
    await user.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        type: "setPause",
        reason: "peek",
        paused: false,
      }),
    );
  },
};

/** Without `peek` the moment draws nothing and the view has no word. */
export const NotPeeking: Story = {
  args: { view: singleView(game()) },
  play: async ({ args, canvasElement }) => {
    await expect(args.view.word).toBe("");
    await expect(
      within(canvasElement).queryByRole("dialog"),
    ).not.toBeInTheDocument();
  },
};

/** Held, so the phrase wraps on screen. */
export const LongPhrase: Story = {
  args: {
    view: singleView(
      peeking(game("pão de queijo com café coado", ["A", "E", "O"], 2)),
    ),
  },
  play: async ({ canvasElement }) => {
    holdButton(canvasElement).focus();
    await userEvent.keyboard("{Enter>}");
    await expect(
      within(canvasElement).getAllByRole("img").length,
    ).toBeGreaterThan(0);
  },
};
