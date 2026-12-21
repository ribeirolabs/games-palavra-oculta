import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn } from "storybook/test";

import { expectReason } from "../../fixtures/all-or-nothing-closed";
import { t } from "../../i18n";
import { ClosedReason } from "../AdminTurn/ClosedReason";
import {
  HostControls,
  type HostAction,
  type HostControlsProps,
} from "./HostControls";
import { UndoIcon } from "./UndoIcon";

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

const undo = (): HostAction => ({
  label: t("wire-undo.undoWhat", { what: t("wire-undo.callLetter") }),
  shortLabel: t("wire-undo.undo"),
  keys: [t("ui-host-controls.keyUndo")],
  shortcut: "Ctrl+Z",
  icon: <UndoIcon />,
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

// As turn.tsx draws it: no name, and "Chutar a palavra" joins the commands.
const noLetters = (last: HostAction = undo()) => ({
  status: { text: t("ui-host-controls.noLetters") },
  actions: [guessWord(), cards([1, 2, 3]), pause(), passTurn(), last],
});

/** The turn under the host's pause: "Continuar" beside the status, only `last` on the right. */
const paused = (last: HostAction = undo()) => ({
  status: {
    text: t("wire-card-position.gamePaused"),
    action: {
      label: t("ui-host-controls.resume"),
      keys: [t("ui-host-controls.keySpace")],
      shortcut: "Space",
      tone: "gold" as const,
      onClick: fn(),
    },
  },
  actions: [last],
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
  args: paused(),
  play: async ({ args, canvas, userEvent }) => {
    const resume = canvas.getByRole("button", {
      name: t("ui-host-controls.resume"),
    });
    await expect(resume.previousElementSibling).toHaveTextContent(
      t("wire-card-position.gamePaused"),
    );
    await userEvent.click(resume);
    await expect(args.status!.action!.onClick).toHaveBeenCalledOnce();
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

/** X-Ray's pick, hovering the star. */
export const PrizeDetail: Story = {
  args: {
    tone: "gold",
    status: {
      text: "Escolha uma posição",
      detail: "Se revelar a estrela, a carta dela se perde",
      detailTone: "prize",
    },
    actions: [
      {
        label: t("ui-host-controls.cancel"),
        keys: [t("ui-host-controls.keyEsc")],
        shortcut: "Escape",
        onClick: fn(),
      },
    ],
  },
};

export const LetterLimited: Story = { args: noLetters() };

/** The small status of the incoming-card choice. */
export const Quiet: Story = {
  args: {
    status: { text: t("ui-incoming-card.ask"), tone: "quiet" },
    actions: [
      {
        label: t("ui-incoming-card.refuse"),
        keys: [t("ui-host-controls.keyEsc")],
        shortcut: "Escape",
        tone: "outline",
        onClick: fn(),
      },
      undo(),
    ],
  },
};

export const LongNameTimerAtZero: Story = { args: timeUp(LONG_NAME) };

/** Nothing overlaps and nothing spills: every command sits right of the lead and the status. */
const fits: Story["play"] = async ({ canvasElement }) => {
  await document.fonts.ready;
  // The line measures again once the fonts are in, and may redraw its labels.
  for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
  const line = canvasElement.querySelector(".\\@container")!.firstElementChild!;
  const [left, right] = [line.firstElementChild!, line.lastElementChild!];
  const leftEdge = Math.max(
    ...[...left.children].map((el) => el.getBoundingClientRect().right),
  );
  for (const button of right.children) {
    await expect(button.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      leftEdge,
    );
  }
  await expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth);
};

/** The status text, cut with an ellipsis or not. */
const truncated = (canvasElement: HTMLElement, text: string) => {
  const status = [...canvasElement.querySelectorAll("[data-status]")].find(
    (el) => el.textContent === text,
  )!;
  return status.scrollWidth > status.clientWidth;
};

// The six widest lines of single-screen-control-line.html.
const lines = {
  turn: {
    lead: guessWord(),
    actions: [cards([1, 2, 3]), pause(), passTurn(), undo()],
  },
  timeUp: timeUp(NAME),
  secondChance: {
    lead: undo(),
    actions: [
      {
        label: t("ui-after-miss-prompt.use", {
          card: t("i18n-cards.second-chance.name"),
        }),
        keys: ["1"],
        shortcut: "1",
        tone: "gold" as const,
        onClick: fn(),
      },
      {
        label: t("ui-after-miss-prompt.decline"),
        keys: [t("ui-host-controls.keyEsc")],
        shortcut: "Escape",
        tone: "neutral" as const,
        onClick: fn(),
      },
    ],
  },
  cardOpen: {
    status: {
      text: t("i18n-cards.x-ray.name"),
      detail: t("ui-host-controls.paused"),
    },
    actions: [
      {
        label: t("ui-admin-turn-controls.play"),
        tone: "gold" as const,
        onClick: fn(),
      },
      {
        label: t("wire-card-details.close"),
        keys: [t("ui-host-controls.keyEsc")],
        shortcut: "Escape",
        onClick: fn(),
      },
    ],
  },
  cutInTyping: {
    tone: "gold" as const,
    status: {
      text: t("wire-cut-in.isGuessing", { name: "Davi" }),
      detail: t("ui-host-controls.lettersLeft", { n: 4 }),
    },
    actions: [
      ...guessActions(false).slice(0, 2),
      {
        ...undo(),
        label: t("wire-undo.undoWhat", { what: t("i18n-cards.cut-in.name") }),
      },
    ],
  },
  roundEnd: {
    actions: [
      {
        label: t("screen-single.nextRound"),
        keys: [t("ui-host-controls.keyEnter")],
        shortcut: "Enter",
        tone: "gold" as const,
        onClick: fn(),
      },
      {
        ...undo(),
        label: t("wire-undo.undoWhat", { what: t("wire-undo.playerJoins") }),
      },
    ],
  },
};

const at = (width: number, args: Story["args"]): Story => ({
  args,
  parameters: { width },
  play: fits,
});

export const Turn1200 = at(1200, lines.turn);
export const TimeUp1200: Story = {
  ...at(1200, lines.timeUp),
  play: async (context) => {
    await fits(context);
    await expect(
      truncated(context.canvasElement, lines.timeUp.status.text),
    ).toBe(false);
  },
};
export const SecondChance1200 = at(1200, lines.secondChance);
export const CardOpen1200 = at(1200, lines.cardOpen);
export const CutInTyping1200 = at(1200, lines.cutInTyping);
export const RoundEnd1200 = at(1200, lines.roundEnd);

export const Turn1024 = at(1024, lines.turn);
// The reference cuts "Nina" here with "Desfazer letra N"; "Desfazer letra" leaves room.
export const TimeUp1024 = at(1024, lines.timeUp);
export const SecondChance1024 = at(1024, lines.secondChance);
export const CardOpen1024 = at(1024, lines.cardOpen);
export const CutInTyping1024 = at(1024, lines.cutInTyping);
export const RoundEnd1024 = at(1024, lines.roundEnd);

// The longest undo label.
const undoJoin = (): HostAction => ({
  ...undo(),
  label: t("wire-undo.undoWhat", { what: t("wire-undo.playerJoins") }),
});
const undoJoinLabel = undoJoin().label;

/** The status shows whole, and the undo shows only "Desfazer" or its full label. */
const givesWay =
  (undoLabel: string, text = t("ui-host-controls.noLetters")): Story["play"] =>
  async (context) => {
    await context.canvas.findByRole("button", { name: undoLabel });
    await fits(context);
    await expect(truncated(context.canvasElement, text)).toBe(false);
    await expect(
      context.canvas.getByRole("button", { name: undoLabel }),
    ).toBeInTheDocument();
  };

const pausedKeepsUndo = givesWay(
  undoJoinLabel,
  t("wire-card-position.gamePaused"),
);
export const Paused1200: Story = {
  ...at(1200, paused(undoJoin())),
  play: pausedKeepsUndo,
};
export const Paused1024: Story = {
  ...at(1024, paused(undoJoin())),
  play: pausedKeepsUndo,
};

const noLettersJoin = noLetters(undoJoin());

/** Room enough: the undo keeps its full label. */
export const NoLetters1200: Story = {
  ...at(1200, noLettersJoin),
  play: givesWay(undoJoinLabel),
};
export const NoLetters1024: Story = {
  ...at(1024, noLettersJoin),
  play: givesWay(t("wire-undo.undo")),
};

/** "Pausar" here only drops the status. */
function DropsStatus(args: HostControlsProps) {
  const [dropped, setDropped] = useState(false);
  return (
    <HostControls
      {...args}
      status={dropped ? undefined : args.status}
      actions={args.actions.map((a) =>
        a.label === t("ui-host-controls.pause")
          ? { ...a, onClick: () => setDropped(true) }
          : a,
      )}
    />
  );
}

/** The undo gave way to the status; with the status gone it shows whole again. */
export const StatusGoneRestoresUndo: Story = {
  ...at(1024, noLettersJoin),
  render: (args) => <DropsStatus {...args} />,
  play: async ({ canvas, userEvent }) => {
    await document.fonts.ready;
    await canvas.findByRole("button", { name: t("wire-undo.undo") });
    await userEvent.click(
      canvas.getByRole("button", { name: t("ui-host-controls.pause") }),
    );
    await expect(
      await canvas.findByRole("button", { name: undoJoinLabel }),
    ).toBeInTheDocument();
  },
};

export const LongNameTimeUp1024: Story = {
  ...at(1024, timeUp(LONG_NAME)),
  play: async (context) => {
    await fits(context);
    await expect(
      truncated(
        context.canvasElement,
        t("ui-host-controls.timeUp", { name: LONG_NAME }),
      ),
    ).toBe(true);
  },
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

/** A narrow bar: the status gives way, and the line beside the button stays whole. */
export const NoteBesideAction: Story = {
  parameters: { width: 700 },
  args: {
    status: { text: "Tudo ou nada", detail: "O tempo está parado" },
    actions: [
      {
        label: "Jogar",
        tone: "gold",
        disabled: true,
        note: <ClosedReason place="beside" reason="half" />,
        onClick: fn(),
      },
      { label: "Fechar", keys: ["Esc"], tone: "neutral", onClick: fn() },
    ],
  },
  play: async ({ canvas, canvasElement }) => {
    await document.fonts.ready;
    await expectReason(canvasElement, "half");
    const status = canvas.getByText("Tudo ou nada");
    await expect(status.scrollWidth).toBeGreaterThan(status.clientWidth);
    const bar = canvasElement.querySelector('[data-part="host-controls"]')!;
    await expect(bar.scrollWidth).toBeLessThanOrEqual(bar.clientWidth);
    const reason = canvasElement.querySelector('[data-part="closed-reason"]')!;
    await expect(reason.getBoundingClientRect().left).toBeGreaterThan(
      canvas.getByText("O tempo está parado").getBoundingClientRect().right,
    );
  },
};
