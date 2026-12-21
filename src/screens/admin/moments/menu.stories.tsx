import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import { setPauseReason, startTimer } from "../../../engine/timer";
import type { GameState } from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { AdminScreen } from "../AdminScreen";
import { at, viewport } from "../pageCheck";

const NAMES = ["Nina", "Leo", "Bia", "Davi", "Rui"];
const EIGHT = [...NAMES, "Ana", "Caio", "Maria Eduarda Albuquerque"];

/** Nina to play in split mode, 45 s left, with the menu open. */
function game(names = NAMES, overrides?: Partial<GameState>): GameState {
  const base = makeState({
    settings: { ...sampleSettings, screenMode: "split" },
    players: names.map((name, i) =>
      makePlayer(`p${i + 1}`, {
        name,
        score: 4,
        hand: [{ card: "x-ray", faceUp: true, roundsLeft: null }],
      }),
    ),
    round: makeRound({ revealed: [0, 1, 2], called: ["P", "A", "O"] }),
    turn: { player: "p1" },
    nextId: 100,
    ...overrides,
  });
  const now = Date.now();
  const timed = base.turn
    ? startTimer(
        base,
        "turnTimer",
        { kind: "turn", owner: base.turn.player, durationMs: 60_000 },
        now - 15_000,
      )
    : base;
  return setPauseReason(timed, "menu", true, now);
}

const roundEnd: Partial<GameState> = {
  turn: null,
  phase: { kind: "roundEnd", end: { kind: "nobody" } },
};

const meta = {
  title: "Screens/Admin/Menu",
  component: AdminScreen,
  parameters: { layout: "fullscreen", viewport },
  args: { state: game(), dispatch: fn() },
} satisfies Meta<typeof AdminScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

const menuIn = (root: HTMLElement) =>
  within(within(root).getByRole("dialog", { name: "Partida" }));
const header = (root: HTMLElement) =>
  within(root).getByRole("button", { name: "Partida" });

/** No key does anything here, so there is no chip. Each item sends its action. */
export const MidTurn: Story = {
  play: async ({ args, canvasElement }) => {
    const menu = menuIn(canvasElement);
    await expect(menu.queryByText("Esc")).toBeNull();
    await expect(
      menu.queryByRole("button", { name: "Ver a palavra" }),
    ).toBeNull();
    await userEvent.keyboard("{Escape} {Enter}");
    await expect(args.dispatch).not.toHaveBeenCalled();

    await userEvent.click(
      menu.getByRole("button", { name: "Jogar em uma tela só" }),
    );
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "setScreenMode",
      mode: "single",
    });
    await userEvent.click(menu.getByRole("button", { name: "Fechar" }));
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "setPause",
      reason: "menu",
      paused: false,
    });
  },
};

/** An undo brought back the choice after a miss with the host's pause: this is the only way to resume. */
export const PausedAfterMiss: Story = {
  args: {
    state: game(NAMES, {
      players: NAMES.map((name, i) =>
        makePlayer(`p${i + 1}`, {
          name,
          hand: [{ card: "second-chance", faceUp: true, roundsLeft: null }],
        }),
      ),
      phase: { kind: "afterMiss", player: "p1", cards: ["second-chance"] },
      countdown: {
        id: "t1",
        kind: "afterMiss",
        owner: null,
        durationMs: 5000,
        endsAt: null,
        remainingMs: 4000,
      },
      pauseReasons: ["afterMiss", "manual"],
    }),
  },
  play: async ({ args, canvasElement }) => {
    await expect(
      menuIn(canvasElement).getByText("Ao fechar, o jogo fica pausado"),
    ).toBeVisible();
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Continuar" }),
    );
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "setPause",
      reason: "manual",
      paused: false,
    });
    await userEvent.keyboard(" ");
    await expect(args.dispatch).toHaveBeenCalledOnce();
  },
};

/** In the real engine: "Partida" in the header opens the menu and closes it. */
export const HeaderToggles: Story = {
  render: function Render(args) {
    const [state, setState] = useState(args.state);
    return (
      <AdminScreen
        state={state}
        dispatch={(action) =>
          setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }))
        }
      />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(header(canvasElement));
    await expect(canvas.queryByRole("dialog")).toBeNull();
    await userEvent.click(header(canvasElement));
    await expect(canvas.getByRole("dialog")).toHaveFocus();
  },
};

/** How long the clock ticks changes at once, also with the clock stopped. */
export const ChoosesTicks: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      menuIn(canvasElement).getByRole("button", { name: "5 s" }),
    );
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "setTickSeconds",
      seconds: 5,
    });
  },
};

export const TwoPlayers: Story = {
  args: { state: game(["Nina", "Leo"]) },
  play: async ({ canvasElement }) => {
    for (const button of menuIn(canvasElement).getAllByRole("button", {
      name: /^Tirar /,
    }))
      await expect(button).toBeDisabled();
  },
};

/** Someone can join. The next round waits for the menu to close (decision 132). */
export const RoundEnd: Story = {
  args: { state: game(NAMES, roundEnd) },
  play: async ({ args, canvasElement }) => {
    const menu = menuIn(canvasElement);
    await expect(
      within(canvasElement).getByRole("button", { name: /^Próxima rodada/ }),
    ).toBeDisabled();
    await expect(menu.getByRole("button", { name: "Pausar" })).toBeDisabled();
    await userEvent.click(
      menu.getByRole("button", { name: "Adicionar jogador" }),
    );
    const field = menu.getByRole("textbox", { name: "Nome do jogador" });
    // As in GameMenu's AddingAPlayer.
    await fireEvent.focus(field);
    await userEvent.type(field, "Caio{Enter}");
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "playerJoins",
      name: "Caio",
    });
  },
};

/** Esc doesn't close the card under the menu, so its button shows no chip. */
export const OverCardDetails: Story = {
  args: {
    state: game(NAMES, {
      cardDetails: { owner: "p1", index: 0 },
      pauseReasons: ["cardDetails"],
    }),
  },
  play: async ({ args, canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "Fechar na TV" }),
    ).not.toHaveAttribute("aria-keyshortcuts");
    await expect(within(canvasElement).queryByText("Esc")).toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};

/**
 * The drawer starts under the header, however tall it is, and ends at the
 * panel's right edge. Its title stays, and every button can be scrolled to.
 */
const fits: Story["play"] = async ({ canvasElement }) => {
  await document.fonts.ready;
  const menu = menuIn(canvasElement);
  const drawer = menu
    .getByRole("heading")
    .closest("[role=dialog]")!
    .getBoundingClientRect();
  const top = canvasElement.querySelector("header")!.getBoundingClientRect();
  const panel = canvasElement
    .querySelector("main")!
    .lastElementChild!.getBoundingClientRect();
  await expect(drawer.top).toBeCloseTo(top.bottom, 0);
  await expect(drawer.right).toBeCloseTo(panel.right, 0);
  await expect(drawer.bottom).toBeCloseTo(window.innerHeight, 0);
  await expect(drawer.width).toBe(Math.min(400, panel.width));

  const close = menu.getByRole("button", { name: "Fechar" });
  const closeTop = close.getBoundingClientRect().top;
  for (const button of menu.getAllByRole("button")) {
    button.scrollIntoView({ block: "nearest" });
    const r = button.getBoundingClientRect();
    await expect(
      button.contains(
        document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2),
      ),
    ).toBe(true);
    await expect(r.bottom).toBeLessThanOrEqual(window.innerHeight);
  }
  await expect(close.getBoundingClientRect().top).toBe(closeTop);
};

export const EightPlayers480x600: Story = {
  args: { state: game(EIGHT) },
  globals: at("480x600"),
  play: fits,
};
export const EightPlayers1440x900: Story = {
  args: { state: game(EIGHT) },
  globals: at("1440x900"),
  play: fits,
};
export const EightPlayers2560x1080: Story = {
  args: { state: game(EIGHT) },
  globals: at("2560x1080"),
  play: fits,
};
