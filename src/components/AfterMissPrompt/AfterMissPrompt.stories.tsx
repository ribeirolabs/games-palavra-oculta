import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import type { PublicTimer, TimerKind } from "../../engine/types";
import { AfterMissPrompt } from "./AfterMissPrompt";

const now = 0;

/** A timer of `total` seconds with `left` to go, read at `now = 0`. */
function timer(
  left: number,
  total: number,
  kind: TimerKind = "afterMiss",
  paused = false,
): PublicTimer {
  return {
    id: kind,
    kind,
    owner: null,
    durationMs: total * 1000,
    endsAt: paused ? null : left * 1000,
    remainingMs: left * 1000,
  };
}

const meta = {
  title: "Components/AfterMissPrompt",
  component: AfterMissPrompt,
  parameters: { layout: "fullscreen" },
  args: {
    layout: "stage",
    playerName: "Nina",
    cards: ["second-chance"],
    miss: { kind: "letter", letter: "B" },
    countdown: timer(4, 5),
    now,
    onOpenCard: fn(),
  },
  decorators: [
    (Story, { args }) =>
      args.layout === "stage" ? (
        // The 1920×1080 stage of the single screen and the TV.
        <div className="relative h-270 w-480 overflow-hidden texture-stone">
          <Story />
        </div>
      ) : (
        // The admin's center column in host-panel.
        <div className="w-250 texture-stone p-8">
          <Story />
        </div>
      ),
  ],
} satisfies Meta<typeof AfterMissPrompt>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The single-screen board. */
export const SecondChance: Story = {};

export const BannedLetter: Story = { args: { cards: ["banned-letter"] } };

export const BothCards: Story = {
  args: { cards: ["second-chance", "banned-letter"] },
};

export const WrongGuess: Story = { args: { miss: { kind: "guess" } } };

export const NoMissGiven: Story = { args: { miss: undefined } };

/** At zero it waits for the host: only the ring changes. */
export const Zero: Story = { args: { countdown: timer(0, 5) } };

/** The host paused the game. */
export const Paused: Story = {
  args: { countdown: timer(3, 5, "afterMiss", true) },
};

export const LongName: Story = {
  args: {
    playerName: "Maria Eduarda Albuquerque",
    miss: { kind: "letter", letter: "W" },
  },
};

const admin = {
  layout: "admin",
  miss: { kind: "letter", letter: "C" },
  turnTimer: timer(45, 60, "turn", true),
  nextPlayerName: "Davi",
  onUse: fn(),
  onDecline: fn(),
  onOpenCard: undefined,
} as const;

/** The host-panel board. */
export const SecondChanceAdmin: Story = { args: admin };

export const BannedLetterAdmin: Story = {
  args: { ...admin, cards: ["banned-letter"] },
};

export const BothCardsAdmin: Story = {
  args: { ...admin, cards: ["second-chance", "banned-letter"] },
};

/** host-panel-after-miss-locked: under the host's pause both choices are grey and off. */
export const LockedAdmin: Story = {
  args: { ...admin, countdown: timer(3, 5, "afterMiss", true), locked: true },
};

export const LongNameAdmin: Story = {
  args: {
    ...admin,
    playerName: "Maria Eduarda Albuquerque",
    miss: { kind: "letter", letter: "W" },
    nextPlayerName: "Maria Eduarda Albuquerque",
  },
};

/** Without the next player's name or the turn timer. */
export const AdminMinimal: Story = {
  args: { ...admin, turnTimer: null, nextPlayerName: null },
};

export const Clicks: Story = {
  args: { ...admin, cards: ["second-chance", "banned-letter"] },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: /Usar Segunda chance/ }),
    );
    await expect(args.onUse).toHaveBeenCalledWith("second-chance");
    await userEvent.click(
      canvas.getByRole("button", { name: /Usar Letra proibida/ }),
    );
    await expect(args.onUse).toHaveBeenCalledWith("banned-letter");
    await expect(args.onUse).toHaveBeenCalledTimes(2);
    await userEvent.click(canvas.getByRole("button", { name: /Não usar/ }));
    await expect(args.onDecline).toHaveBeenCalledOnce();
    // The admin binds none of these keys, so no chip and no shortcut.
    await expect(canvasElement.querySelector("[aria-keyshortcuts]")).toBeNull();
  },
};

/** The widest stage: the title wraps to fit beside both cards. */
export const LongNameBothCards: Story = {
  args: {
    playerName: "Maria Eduarda Albuquerque",
    miss: { kind: "letter", letter: "W" },
    cards: ["second-chance", "banned-letter"],
  },
};
