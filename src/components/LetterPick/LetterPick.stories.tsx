import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import type { RoundState } from "../../engine/types";
import { publicView } from "../../engine/view";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { longNames, longRound } from "../../fixtures/ui-admin-moments-smaller";
import { Stage } from "../Stage/Stage";
import { LetterPick, type LetterPickProps } from "./LetterPick";

/** Nina picks on "aeroporto", with U banned by Bia and 38 s left. */
const view = (round?: Partial<RoundState>, name = "Nina", stopped = false) =>
  publicView(
    makeState({
      players: [makePlayer("nina", { name }), makePlayer("bia")],
      round: makeRound({
        word: "aeroporto",
        category: "places",
        revealed: [0, 3, 5, 7, 8],
        called: ["A", "O", "T", "M", "N", "S"],
        banned: [{ letter: "U", by: "bia" }],
        prizePosition: 7,
        startingPlayer: "bia",
        ...round,
      }),
      turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 1 },
      phase: {
        kind: "choosingLetter",
        play: { player: "nina", card: "banned-letter" },
      },
      turnTimer: {
        id: "1",
        kind: "turn",
        owner: "nina",
        durationMs: 60_000,
        endsAt: stopped ? null : 38_000,
        remainingMs: 38_000,
      },
    }),
  );

const meta = {
  title: "Components/LetterPick",
  component: LetterPick,
  parameters: { layout: "fullscreen" },
  args: { view: view(), now: 0 },
  render: (args: LetterPickProps) => (
    <div className="h-dvh">
      <Stage
        players={null}
        word={null}
        info={null}
        footer={null}
        overlay={<LetterPick {...args} />}
      />
    </div>
  ),
} satisfies Meta<typeof LetterPick>;

export default meta;
type Story = StoryObj<typeof meta>;

const buttons = (root: HTMLElement) => within(root).queryAllByRole("button");

/** `single-screen-banned-letter`: the free letters are buttons, the others are dark. */
export const Open: Story = {
  args: { pick: "open", onLetter: fn() },
  play: async ({ args, canvas, canvasElement }) => {
    await expect(buttons(canvasElement)).toHaveLength(19);
    await userEvent.click(
      canvas.getByRole("button", { name: "Proibir a letra B" }),
    );
    await expect(args.onLetter).toHaveBeenCalledWith("B");
  },
};

/** `single-screen-banned-letter-paused`: everything grey, nothing to pick. */
export const Paused: Story = {
  args: {
    view: view(undefined, undefined, true),
    pick: "paused",
    dimmed: true,
  },
  play: async ({ canvas, canvasElement }) => {
    await expect(buttons(canvasElement)).toHaveLength(0);
    await expect(canvas.getByText("segundos · parado")).toBeVisible();
  },
};

/** `tv-banned-letter`, also what anim-ban-letter draws: no letter is darkened. */
export const Tv: Story = {
  play: async ({ canvasElement }) => {
    await expect(buttons(canvasElement)).toHaveLength(0);
    await expect(
      canvasElement.querySelector('[class*="brightness"]'),
    ).toBeNull();
  },
};

export const LongPhrase: Story = { args: { view: view(longRound) } };

export const LongName: Story = {
  args: { view: view(undefined, longNames.bia) },
};
