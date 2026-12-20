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
import { useTvHeartbeat } from "../../../tv/presence";
import { SingleScreen } from "../SingleScreen";

const NAMES = ["Nina", "Leo", "Bia", "Davi", "Rui"];
const EIGHT = [...NAMES, "Ana", "Caio", "Maria Eduarda Albuquerque"];

/** Nina to play on the single screen, 45 s left, with the menu open. */
function game(names = NAMES, overrides?: Partial<GameState>): GameState {
  const base = makeState({
    settings: { ...sampleSettings, screenMode: "single" },
    players: names.map((name, i) =>
      makePlayer(`p${i + 1}`, { name, score: 4 }),
    ),
    round: makeRound({ revealed: [0, 1, 2], called: ["P", "A", "O"] }),
    turn: { player: "p1", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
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
  title: "Screens/Single/Menu",
  component: SingleScreen,
  parameters: { layout: "fullscreen" },
  args: { state: game(), dispatch: fn() },
} satisfies Meta<typeof SingleScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

const menuIn = (root: HTMLElement) =>
  within(within(root).getByRole("dialog", { name: "Partida" }));
const closeMenu = { type: "setPause", reason: "menu", paused: false };

/** Both Fechar buttons, ≡ and Esc close it; Encerrar asks first. */
export const Menu: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("O tempo está parado")).toBeVisible();
    await expect(canvas.getByText("Só no fim da rodada")).toBeVisible();
    const closers = [
      ...canvas.getAllByRole("button", { name: /^Fechar/ }),
      // The stage under the menu has its own, but it is inert.
      canvas
        .getAllByRole("button", { name: "Menu da partida" })
        .find((button) => !button.closest("[inert]"))!,
    ];
    await expect(closers).toHaveLength(3);
    for (const button of closers) await userEvent.click(button);
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledTimes(4);
    for (const [action] of (args.dispatch as ReturnType<typeof fn>).mock.calls)
      await expect(action).toEqual(closeMenu);

    await userEvent.click(
      canvas.getByRole("button", { name: "Encerrar jogo e ver o pódio" }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Encerrar" }));
    await expect(args.dispatch).toHaveBeenCalledTimes(5);
    await expect(args.dispatch).toHaveBeenLastCalledWith({ type: "endGame" });
  },
};

export const MenuTwoPlayers: Story = {
  args: { state: game(["Nina", "Leo"]) },
  play: async ({ canvasElement }) => {
    for (const button of menuIn(canvasElement).getAllByRole("button", {
      name: /^Tirar /,
    }))
      await expect(button).toBeDisabled();
  },
};

export const MenuAtRoundEnd: Story = {
  args: { state: game(NAMES, roundEnd) },
  play: async ({ args, canvasElement }) => {
    const menu = menuIn(canvasElement);
    await expect(
      canvasElement.querySelector('[data-part="round-end"]'),
    ).toBeVisible();
    // No timer, so nothing says it is stopped.
    await expect(
      within(canvasElement).queryByText("O tempo está parado"),
    ).toBeNull();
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

/** The title stays while the rest scrolls. */
export const MenuEightPlayers: Story = {
  args: { state: game(EIGHT) },
  play: async ({ canvasElement }) => {
    const menu = menuIn(canvasElement);
    const title = menu.getByRole("heading");
    const { top } = title.getBoundingClientRect();
    for (const button of menu.getAllByRole("button")) {
      button.scrollIntoView({ block: "nearest" });
      const r = button.getBoundingClientRect();
      await expect(
        button.contains(
          document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2),
        ),
      ).toBe(true);
    }
    await expect(title.getBoundingClientRect().top).toBe(top);
  },
};

export const Pauses: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(
      menuIn(canvasElement).getByRole("button", { name: "Pausar" }),
    );
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "setPause",
      reason: "manual",
      paused: true,
    });
  },
};

export const RemovesCurrentPlayer: Story = {
  play: async ({ args, canvasElement }) => {
    const menu = menuIn(canvasElement);
    const row = menu.getByText("Joga agora").closest("li")!;
    await userEvent.click(
      within(row).getByRole("button", { name: "Tirar Nina" }),
    );
    await userEvent.click(menu.getByRole("button", { name: "Tirar" }));
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "playerLeaves",
      player: "p1",
    });
  },
};

/** In the real engine: closing the peek comes back to the menu, with the clock stopped. */
export const OpensPeek: Story = {
  render: function Render(args) {
    const [state, setState] = useState(args.state);
    return (
      <SingleScreen
        state={state}
        dispatch={(action) => {
          args.dispatch(action);
          setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }));
        }}
      />
    );
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      menuIn(canvasElement).getByRole("button", { name: "Ver a palavra" }),
    );
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "setPause",
      reason: "peek",
      paused: true,
    });
    await expect(
      canvas.getByRole("dialog", { name: "Ver a palavra" }),
    ).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect(
      canvas.queryByRole("dialog", { name: "Ver a palavra" }),
    ).toBeNull();
    await expect(canvas.getByRole("dialog", { name: "Partida" })).toBeVisible();
    await expect(canvas.getByText("O tempo está parado")).toBeVisible();
  },
};

/** One Esc closes the peek, never the menu under it. */
export const UnderPeek: Story = {
  args: { state: setPauseReason(game(), "peek", true, Date.now()) },
  play: async ({ args }) => {
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "setPause",
      reason: "peek",
      paused: false,
    });
  },
};

const peekOff = (overrides: Partial<GameState>): Story => ({
  args: { state: game(NAMES, { turn: null, ...overrides }) },
  play: async ({ canvasElement }) => {
    await expect(
      menuIn(canvasElement).getByRole("button", { name: "Ver a palavra" }),
    ).toBeDisabled();
  },
});

export const PeekOff: Story = peekOff(roundEnd);
export const PeekOffInShop: Story = peekOff({
  settings: { ...sampleSettings, shop: true },
  phase: { kind: "shop", order: ["p1", "p2"], index: 0, option: null },
});
export const PeekOffAtPodium: Story = peekOff({
  phase: { kind: "podium", winners: [] },
});

const openWarning = async (root: HTMLElement) => {
  await userEvent.click(
    within(root).getByRole("button", { name: "Jogar com notebook e TV" }),
  );
  return within(
    within(root).getByRole("dialog", { name: "Só o host olha o notebook" }),
  );
};

/** Esc and Voltar go back to the menu; Enter switches. */
export const SwitchWarning: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await openWarning(canvasElement);
    await userEvent.keyboard("{Escape}");
    const again = await openWarning(canvasElement);
    await userEvent.click(again.getByRole("button", { name: /^Voltar/ }));
    await expect(
      canvas.queryByRole("dialog", { name: "Só o host olha o notebook" }),
    ).toBeNull();
    await expect(canvas.getByRole("dialog", { name: "Partida" })).toHaveFocus();
    await expect(args.dispatch).not.toHaveBeenCalled();

    const warning = await openWarning(canvasElement);
    await expect(
      warning.getByText("Aqui aparece a palavra. A TV ainda não está aberta"),
    ).toBeVisible();
    await expect(
      warning.getByRole("button", { name: "Abrir TV" }),
    ).toBeVisible();
    await expect(
      warning.getByRole("button", { name: /^Trocar assim mesmo/ }),
    ).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "setScreenMode",
      mode: "split",
    });
  },
};

/** The TV opens while the warning is up: "Abrir TV" goes, and Enter still switches. */
export const SwitchWarningTvOpen: Story = {
  render: function Render(args) {
    useTvHeartbeat();
    return <SingleScreen {...args} />;
  },
  play: async ({ args, canvasElement }) => {
    const warning = await openWarning(canvasElement);
    const confirm = await warning.findByRole(
      "button",
      { name: /^Trocar Enter$|^TrocarEnter$/ },
      { timeout: 3000 },
    );
    await expect(confirm).toHaveFocus();
    await expect(warning.getByText("Aqui aparece a palavra")).toBeVisible();
    await expect(
      warning.queryByRole("button", { name: "Abrir TV" }),
    ).toBeNull();
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "setScreenMode",
      mode: "split",
    });
  },
};
