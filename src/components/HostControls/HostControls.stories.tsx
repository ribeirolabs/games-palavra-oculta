import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";

import { t } from "../../i18n";
import { HostControls, type HostAction } from "./HostControls";

const NAME = "Nina";
const LONG_NAME = "Maria Eduarda Albuquerque";

const guessWord = (): HostAction => ({
  label: t("ui-host-controls.guessWord"),
  keys: [t("ui-host-controls.keyEnter")],
  shortcut: "Enter",
  tone: "outline",
  onClick: fn(),
});

const cards = (slots: number[]): HostAction => ({
  label: t("ui-host-controls.cards"),
  keys: slots.map(String),
  shortcut: slots.join(" "),
  onClick: fn(),
});

const pause = (): HostAction => ({
  label: t("ui-host-controls.pause"),
  keys: [t("ui-host-controls.keySpace")],
  shortcut: "Space",
  onClick: fn(),
});

const passTurn = (tone?: HostAction["tone"]): HostAction => ({
  label: t("ui-host-controls.passTurn"),
  keys: [t("ui-host-controls.keyPass")],
  shortcut: "Shift+ArrowRight",
  tone,
  onClick: fn(),
});

// Sample only: wire-undo builds the real label from lastAction.
const undo = (): HostAction => ({
  label: "Desfazer letra N",
  keys: [t("ui-host-controls.keyUndo")],
  shortcut: "Ctrl+Z",
  icon: (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
      <path
        d="M9 3L3 9l6 6M4 9h10a6 6 0 0 1 0 12H8"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
      />
    </svg>
  ),
  onClick: fn(),
});

const guessActions = (ready: boolean): HostAction[] => [
  {
    label: t("ui-host-controls.check"),
    keys: [t("ui-host-controls.keyEnter")],
    shortcut: "Enter",
    tone: ready ? "gold" : "outline",
    disabled: !ready,
    onClick: fn(),
  },
  {
    label: t("ui-host-controls.erase"),
    keys: [t("ui-host-controls.keyErase")],
    shortcut: "Backspace",
    onClick: fn(),
  },
  {
    label: t("ui-host-controls.cancel"),
    keys: [t("ui-host-controls.keyEsc")],
    shortcut: "Escape",
    onClick: fn(),
  },
];

const timeUp = (name: string) => ({
  tone: "danger" as const,
  status: {
    text: t("ui-host-controls.timeUp", { name }),
    tone: "danger" as const,
  },
  actions: [
    { ...guessWord(), tone: "accent" as const },
    passTurn("danger"),
    undo(),
  ],
});

const noLetters = (name: string) => ({
  lead: guessWord(),
  status: {
    text: t("ui-host-controls.noLetters", { name }),
    detail: t("ui-host-controls.noLettersHint"),
  },
  actions: [cards([1, 2, 3]), pause(), passTurn()],
});

const meta = {
  title: "Components/HostControls",
  component: HostControls,
  parameters: { layout: "fullscreen", width: 1440 },
  args: { actions: [], onMenu: fn() },
  // The notebook width of single-screen.html, at the bottom of the stone.
  decorators: [
    (Story, { parameters }) => (
      <div
        className="flex h-60 flex-col justify-end texture-stone"
        style={{ width: parameters.width as number }}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof HostControls>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Turn: Story = {
  args: {
    lead: guessWord(),
    actions: [cards([1, 2, 3]), pause(), passTurn(), undo()],
  },
};

export const TurnPaused: Story = {
  args: {
    lead: guessWord(),
    status: { text: t("ui-host-controls.paused"), tone: "quiet" },
    actions: [
      cards([1, 2, 3]),
      { ...pause(), label: t("ui-host-controls.resume") },
      passTurn(),
      undo(),
    ],
  },
};

export const TurnOneCard: Story = {
  args: {
    lead: guessWord(),
    actions: [cards([1]), pause(), passTurn(), undo()],
  },
};

export const TurnSomePlayable: Story = {
  args: {
    lead: guessWord(),
    actions: [cards([1, 3]), pause(), passTurn(), undo()],
  },
};

export const TurnNothingPlayable: Story = {
  args: {
    lead: guessWord(),
    actions: [pause(), passTurn(), undo()],
  },
};

export const TimerAtZero: Story = { args: timeUp(NAME) };

export const Guessing: Story = {
  args: {
    tone: "gold",
    status: {
      text: t("ui-host-controls.guessing", { name: NAME }),
      detail: t("ui-host-controls.lettersLeft", { n: 2 }),
    },
    actions: guessActions(false),
  },
};

export const GuessReady: Story = {
  args: {
    tone: "gold",
    status: {
      text: t("ui-host-controls.guessing", { name: NAME }),
      detail: t("ui-host-controls.ready"),
      detailTone: "gold",
    },
    actions: guessActions(true),
  },
};

export const LetterLimited: Story = { args: noLetters(NAME) };

export const LongNameTimerAtZero: Story = { args: timeUp(LONG_NAME) };

export const LongNameLetterLimited: Story = { args: noLetters(LONG_NAME) };

export const Narrow: Story = {
  ...Turn,
  parameters: { width: 1280 },
};

export const Clicks: Story = {
  args: {
    lead: guessWord(),
    actions: [cards([1, 2, 3]), pause(), passTurn(), undo()],
  },
  play: async ({ args, canvas, userEvent }) => {
    for (const action of [args.lead!, ...args.actions]) {
      await userEvent.click(
        canvas.getByRole("button", { name: new RegExp(`^${action.label}`) }),
      );
      await expect(action.onClick).toHaveBeenCalledOnce();
    }
    await userEvent.click(
      canvas.getByRole("button", { name: t("ui-host-controls.menu") }),
    );
    await expect(args.onMenu).toHaveBeenCalledOnce();
  },
};

export const ClicksDisabled: Story = {
  ...Guessing,
  play: async ({ args, canvas, userEvent }) => {
    const check = canvas.getByRole("button", {
      name: new RegExp(`^${t("ui-host-controls.check")}`),
    });
    await expect(check).toBeDisabled();
    await userEvent.click(check);
    await expect(args.actions[0]!.onClick).not.toHaveBeenCalled();
  },
};
