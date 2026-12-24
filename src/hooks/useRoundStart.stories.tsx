import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode, useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { reduce } from "../engine/reduce";
import type { ActionInput, GameState } from "../engine/types";
import { makePlayer, makeState, sampleSettings } from "../fixtures";
import type { Cue } from "../sounds/cues";
import { restore } from "../storage/history";
import { useRoundStart } from "./useRoundStart";

// Developer text, not game text.

function Listener({
  state,
  play,
}: {
  state: GameState | null | undefined;
  play: (cues: Cue[]) => () => void;
}) {
  useRoundStart(state, play);
  return null;
}

const lobby = makeState({
  phase: { kind: "lobby" },
  round: null,
  turn: null,
  roundNumber: 0,
});
/** The last buyer of the shop before round 2, with a common card picked. */
const lastBuyer = makeState({
  phase: {
    kind: "shop",
    order: ["ana", "bruno"],
    index: 1,
    option: null,
    bought: "common",
  },
  settings: { ...sampleSettings, shop: true },
  players: [
    makePlayer("ana", { score: 10 }),
    makePlayer("bruno", { score: 10 }),
  ],
  turn: null,
  usedWords: ["pão de queijo"],
  nextId: 100,
});

/** A game as `App` sees it, and what the hook asks the player for. */
function Demo({
  start = lobby,
  tv = false,
}: {
  start?: GameState;
  tv?: boolean;
}) {
  const [state, setState] = useState<GameState | undefined>(start);
  const [saved, setSaved] = useState<{ state: GameState; at: number }[]>([]);
  const [log, setLog] = useState<string[]>([]);

  const play = (cues: Cue[]) => {
    const line = cues.map(({ name, at }) => `${name} ${Number(at.toFixed(2))}`);
    setLog((l) => [...l, line.join(", ")]);
    return () => setLog((l) => [...l, "stop"]);
  };
  const act = (action: ActionInput) => {
    if (!state) return;
    setSaved([...saved, { state, at: Date.now() }]);
    setState(reduce(state, { ...action, now: Date.now(), seed: 1 }));
  };
  const undo = () => {
    const last = saved.at(-1);
    if (!last || !state) return;
    setSaved(saved.slice(0, -1));
    setState(restore(last, state, Date.now()));
  };

  const buttons: [string, () => void][] = [
    ["Start", () => act({ type: "createGame" })],
    [
      "Resume",
      () => act({ type: "setPause", reason: "manual", paused: false }),
    ],
    [
      "Guess",
      () => act({ type: "guessWord", guess: state?.round?.word ?? "" }),
    ],
    ["Next", () => act({ type: "nextRound" })],
    ["Continue", () => act({ type: "closeLastPlaceCards" })],
    ["Leave shop", () => act({ type: "shopContinue" })],
    ["End", () => act({ type: "endGame" })],
    ["Play again", () => act({ type: "playAgain" })],
    ["Undo", undo],
    // As another read of the saved game
    ["Again", () => setState(structuredClone(state))],
    // As the page loading the saved game: nothing, then the game
    [
      "Load",
      () => {
        setState(undefined);
        setTimeout(() => setState(state));
      },
    ],
  ];
  return (
    <div className="flex flex-col gap-2">
      <StrictMode>
        <Listener state={tv ? null : state} play={play} />
      </StrictMode>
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
      <p aria-label="Game">
        {state ? `${state.phase.kind} ${state.roundNumber}` : "loading"}
      </p>
      <ol aria-label="Asked" className="list-decimal pl-6">
        {log.map((entry, i) => (
          <li key={i}>{entry}</li>
        ))}
      </ol>
    </div>
  );
}

const meta = {
  title: "Hooks/useRoundStart",
  component: Demo,
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Clicks a button and checks the game it left and what it added to the log. */
const steps = (root: HTMLElement) => {
  const page = within(root);
  const log = () =>
    [...page.getByLabelText("Asked").children].map((el) => el.textContent);
  return async (button: string, game: string, asked: string[] = []) => {
    const before = log();
    await userEvent.click(page.getByRole("button", { name: button }));
    await page.findByText(game);
    await expect(log()).toEqual([...before, ...asked]);
  };
};

export const Rules: Story = {
  play: async ({ canvasElement }) => {
    const click = steps(canvasElement);
    // The first round sounds as the game starts, not as the host resumes.
    await click("Start", "turn 1", ["round-start 0"]);
    await click("Resume", "turn 1");
    await click("Again", "turn 1");
    await click("Guess", "roundEnd 1");
    // The last-place cards show first.
    await click("Next", "roundEnd 1");
    await click("Continue", "turn 2", ["stop", "round-start 0.3"]);
    // Undo only stops it, and the same round sounds again.
    await click("Undo", "roundEnd 1", ["stop"]);
    await click("Continue", "turn 2", ["round-start 0.3"]);
    await click("End", "podium 2");
    await click("Undo", "turn 2");
    await click("End", "podium 2");
    await click("Play again", "turn 1", ["stop", "round-start 0"]);
  },
};

export const SilentLoad: Story = {
  play: async ({ canvasElement }) => {
    const click = steps(canvasElement);
    await click("Start", "turn 1", ["round-start 0"]);
    await click("Resume", "turn 1");
    await click("Load", "turn 1", ["stop"]);
    await click("Guess", "roundEnd 1");
    await click("Next", "roundEnd 1");
    await click("Continue", "turn 2", ["round-start 0.3"]);
  },
};

export const SilentTv: Story = {
  args: { tv: true },
  play: async ({ canvasElement }) => {
    await steps(canvasElement)("Start", "turn 1");
  },
};

export const UndoStopsIt: Story = {
  args: { start: lastBuyer },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    await userEvent.click(page.getByRole("button", { name: "Leave shop" }));
    await page.findByText("turn 2");
    // It waits for the shop's close.
    await expect(page.getByLabelText("Asked")).toHaveTextContent(
      /^round-start [1-9]/,
    );
    await steps(canvasElement)("Undo", "shop 1", ["stop"]);
  },
};
