import type { Meta, StoryObj } from "@storybook/react-vite";
import { useMemo, useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { reduce } from "../engine/reduce";
import type { ActionInput, GameState } from "../engine/types";
import { hostView } from "../engine/view";
import { doubleGame } from "../fixtures/anim-double";
import type { Cue } from "../sounds/cues";
import { restore } from "../storage/history";
import { useTicks } from "./useTicks";

// Developer text, not game text.

function Listener({
  state,
  play,
}: {
  state: GameState;
  play: (cues: Cue[]) => () => void;
}) {
  const view = useMemo(() => hostView(state), [state]);
  useTicks(view, play);
  return null;
}

const actions: [string, ActionInput][] = [
  ["Letter", { type: "callLetter", letter: "R" }],
  ["Miss", { type: "callLetter", letter: "Z" }],
  ["Attack", { type: "playCard", player: "nina", card: "curse" }],
  ["Davi", { type: "chooseTarget", target: "davi" }],
  ["Reverse", { type: "playDefense", card: "reverse" }],
  ["Off", { type: "setTickSeconds", seconds: 0 }],
  ["5 s", { type: "setTickSeconds", seconds: 5 }],
];

/** Nina's turn, started `ago` ms before with 45 s left, and what the hook asks the player for. */
function Demo({ ago = 0 }: { ago?: number }) {
  const [state, setState] = useState(() =>
    doubleGame(
      { doubles: 0, hand: ["curse", "shield"], defense: "reverse" },
      "split",
      Date.now() - ago,
    ),
  );
  const [saved, setSaved] = useState<{ state: GameState; at: number }>();
  const [mounted, setMounted] = useState(true);
  const [log, setLog] = useState<string[]>([]);

  const play = (cues: Cue[]) => {
    setLog((l) => [
      ...l,
      `${cues.filter((c) => c.name === "timer-tick").length} ticks${cues.some((c) => c.name === "timer-up") ? ", end" : ""}`,
    ]);
    return () => setLog((l) => [...l, "stop"]);
  };
  const act = (action: ActionInput) =>
    setState(reduce(state, { ...action, now: Date.now(), seed: 1 }));

  const buttons: [string, () => void][] = [
    ...actions.map(([name, action]): [string, () => void] => [
      name,
      () => {
        setSaved({ state, at: Date.now() });
        act(action);
      },
    ]),
    [
      "Menu",
      () =>
        act({
          type: "setPause",
          reason: "menu",
          paused: !state.pauseReasons.includes("menu"),
        }),
    ],
    ["Undo", () => saved && setState(restore(saved, state, Date.now()))],
    // As another read of the saved game
    ["Again", () => setState(structuredClone(state))],
    ["Mount", () => setMounted(!mounted)],
  ];
  return (
    <div className="flex flex-col gap-2">
      {mounted && <Listener state={state} play={play} />}
      <div className="flex flex-wrap gap-2">
        {buttons.map(([name, onClick]) => (
          <button
            key={name}
            type="button"
            className="rounded border border-iron-440 px-3 py-1"
            onClick={onClick}
          >
            {name}
          </button>
        ))}
      </div>
      <ol aria-label="Asked" className="list-decimal pl-6">
        {log.map((entry, i) => (
          <li key={i}>{entry}</li>
        ))}
      </ol>
    </div>
  );
}

const meta = {
  title: "Hooks/useTicks",
  component: Demo,
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Clicks a button and checks what it added to the log, which starts with the turn's ticks. */
const steps = async (root: HTMLElement) => {
  const page = within(root);
  const log = () =>
    [...page.getByLabelText("Asked").children].map((el) => el.textContent);
  await expect(log()).toEqual(["10 ticks, end"]);
  return async (button: string, asked: string[]) => {
    const before = log();
    await userEvent.click(page.getByRole("button", { name: button }));
    await expect(log()).toEqual([...before, ...asked]);
  };
};

export const Rules: Story = {
  play: async ({ canvasElement }) => {
    const click = await steps(canvasElement);
    await click("Again", []);
    await click("Menu", ["stop"]);
    await click("Again", []);
    await click("Menu", ["10 ticks, end"]);
    // The letter gives time back.
    await click("Letter", ["stop", "10 ticks, end"]);
    await click("Undo", ["stop", "10 ticks, end"]);
    // The next player's turn.
    await click("Miss", ["stop", "10 ticks, end"]);
    await click("Mount", ["stop"]);
  },
};

/** Only a turn ticks: the defense countdowns are silent (decision 220). */
export const AttackSentBack: Story = {
  play: async ({ canvasElement }) => {
    const click = await steps(canvasElement);
    await click("Attack", []);
    // The turn stops, and Davi's 5 seconds to answer start, silent.
    await click("Davi", ["stop"]);
    // Now Nina has 5 silent seconds.
    await click("Reverse", []);
  },
};

/** The end of a countdown doesn't cut its own buzzer. */
export const EndsAtZero: Story = {
  args: { ago: 44_500 },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    const asked = page.getByLabelText("Asked");
    await expect(asked.children).toHaveLength(1);
    await new Promise((done) => setTimeout(done, 600));
    await userEvent.click(page.getByRole("button", { name: "Mount" }));
    await expect(asked.children).toHaveLength(1);
  },
};

/** A length chosen in the menu counts once the menu closes. */
export const Setting: Story = {
  play: async ({ canvasElement }) => {
    const click = await steps(canvasElement);
    await click("Menu", ["stop"]);
    await click("5 s", []);
    await click("Menu", ["5 ticks, end"]);
    await click("Menu", ["stop"]);
    await click("Off", []);
    // The buzzer stays.
    await click("Menu", ["0 ticks, end"]);
  },
};
