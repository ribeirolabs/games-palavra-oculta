import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fireEvent, fn, userEvent, within } from "storybook/test";

import { nameIsFree } from "../../engine/actions/lobby";
import type { Player } from "../../engine/types";
import { GameMenu } from "./GameMenu";

const names = (...list: string[]) =>
  list.map((name, i) => ({ id: `p${i + 1}`, name }));

// nameIsFree only reads id and name.
const freeIn = (players: Pick<Player, "id" | "name">[]) => (name: string) =>
  nameIsFree(players as Player[], name);

const five = names("Bia", "Leo", "Nina", "Davi", "Rui");
const eight = names("Bia", "Leo", "Nina", "Davi", "Rui", "Ana", "Caio", "Lia");
const two = names("Bia", "Leo");
const long = names(
  "Maria Eduarda Albuquerque",
  "João Pedro Vasconcelos",
  "Ana Beatriz Figueiredo",
);

const meta = {
  title: "Components/GameMenu",
  component: GameMenu,
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      // A 1440×900 notebook; the panel sits above the 90 px control line, as in single-screen.html.
      <div className="relative h-225 w-360 overflow-hidden texture-stone">
        <div className="absolute top-0 right-0 h-202.5">
          <Story />
        </div>
      </div>
    ),
  ],
  args: {
    players: five,
    currentPlayer: "p3",
    canRemove: true,
    isNameFree: freeIn(five),
    screenMode: "single",
    paused: false,
    onTogglePause: fn(),
    onPeek: fn(),
    tickSeconds: 10,
    onTickSeconds: fn(),
    onRemove: fn(),
    onAddPlayer: fn(),
    onSwitchMode: fn(),
    onEndGame: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof GameMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SingleScreenRoundEnd: Story = {};

export const AdminNoPeek: Story = {
  args: { screenMode: "split", onPeek: undefined, showEsc: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText("Esc")).toBeNull();
  },
};

export const AddingOffMidRound: Story = {
  args: { addBlocked: "midRound" },
};

export const AddingOffInShop: Story = {
  args: { addBlocked: "shop" },
};

/** A streak, prize or last-place card is shown, or a full-hand choice waits. */
export const AddingOffWhileCardWaits: Story = {
  args: { addBlocked: "card" },
};

/** The note says what happens once the menu closes: the clock is stopped under it anyway. */
export const Paused: Story = { args: { paused: true } };

/**
 * A mouse click gives the focus back to the panel, so Space doesn't flip the
 * pause. Whoever got to the button with Tab keeps it.
 */
export const TogglesPause: Story = {
  render: function Render(args) {
    const [paused, setPaused] = useState(args.paused);
    return (
      <GameMenu
        {...args}
        paused={paused}
        onTogglePause={() => {
          args.onTogglePause?.();
          setPaused(!paused);
        }}
      />
    );
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Ao fechar, o jogo continua")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Pausar" }));
    await expect(
      canvas.getByText("Ao fechar, o jogo fica pausado"),
    ).toBeVisible();
    await expect(canvas.getByRole("dialog")).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onTogglePause).toHaveBeenCalledOnce();

    await userEvent.tab();
    await userEvent.tab();
    const button = canvas.getByRole("button", { name: "Continuar" });
    await expect(button).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect(args.onTogglePause).toHaveBeenCalledTimes(2);
    await expect(button).toHaveFocus();
    await expect(button).toHaveAccessibleName("Pausar");
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

const ticking = (tickSeconds: number): Story => ({ args: { tickSeconds } });
export const TicksOff: Story = ticking(0);
export const Ticks5: Story = ticking(5);
export const Ticks15: Story = ticking(15);

/** A click changes it at once, and the menu stays open. */
export const ChoosesTicks: Story = {
  render: function Render(args) {
    const [seconds, setSeconds] = useState(args.tickSeconds);
    return (
      <GameMenu
        {...args}
        tickSeconds={seconds}
        onTickSeconds={(next) => {
          args.onTickSeconds(next);
          setSeconds(next);
        }}
      />
    );
  },
  play: async ({ args, canvasElement }) => {
    const group = within(
      within(canvasElement).getByRole("group", {
        name: "Som nos últimos segundos",
      }),
    );
    const button = (name: string) => group.getByRole("button", { name });
    await expect(button("10 s")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button("Desligado"));
    await expect(args.onTickSeconds).toHaveBeenCalledExactlyOnceWith(0);
    await expect(button("Desligado")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(button("15 s"));
    await expect(args.onTickSeconds).toHaveBeenLastCalledWith(15);
    await expect(args.onClose).not.toHaveBeenCalled();
  },
};

/** No word in play. */
export const PeekOff: Story = {
  args: { canPeek: false },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "Ver a palavra" }),
    ).toBeDisabled();
  },
};

export const AtPodium: Story = {
  args: {
    currentPlayer: null,
    onTogglePause: undefined,
    canPeek: false,
    canRemove: false,
    addBlocked: "podium",
    onEndGame: undefined,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const button of [
      ...canvas.getAllByRole("button", { name: /^Tirar / }),
      canvas.getByRole("button", { name: "Pausar" }),
      canvas.getByRole("button", { name: "Adicionar jogador" }),
      canvas.getByRole("button", { name: "Encerrar jogo e ver o pódio" }),
    ])
      await expect(button).toBeDisabled();
    // The next game keeps it.
    for (const button of within(
      canvas.getByRole("group", { name: "Som nos últimos segundos" }),
    ).getAllByRole("button"))
      await expect(button).toBeEnabled();
    await expect(canvas.queryByText(/^Ao fechar/)).toBeNull();
    await expect(canvas.getByText("O jogo acabou")).toBeVisible();
  },
};

/** The panel takes the focus, so no key presses a button by accident. */
export const OpensOnDialog: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("dialog")).toHaveFocus();
    await userEvent.keyboard(" {Enter}");
    for (const call of [
      args.onClose,
      args.onTogglePause,
      args.onPeek,
      args.onRemove,
      args.onAddPlayer,
      args.onSwitchMode,
      args.onEndGame,
    ])
      await expect(call).not.toHaveBeenCalled();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: /^Fechar/ })).toHaveFocus();
  },
};

export const EightPlayers: Story = {
  args: {
    players: eight,
    currentPlayer: "p8",
    isNameFree: freeIn(eight),
    addBlocked: "full",
  },
};

/** A 1024x640 window, less the 90 px control line: how long the clock ticks shows without scrolling. */
export const EightPlayers1024x640: Story = {
  args: EightPlayers.args,
  decorators: [
    (Story) => (
      <div className="h-137.5">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const box = canvas.getByRole("dialog").getBoundingClientRect();
    await expect(box.height).toBe(550);
    await expect(
      canvas
        .getByRole("group", { name: "Som nos últimos segundos" })
        .getBoundingClientRect().bottom,
    ).toBeLessThan(box.bottom);
  },
};

/** In a short box the title and Fechar stay while the rest scrolls. */
export const ShortBox: Story = {
  args: EightPlayers.args,
  decorators: [
    (Story) => (
      <div className="h-100">
        <Story />
      </div>
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const close = canvas.getByRole("button", { name: /^Fechar/ });
    const { top } = close.getBoundingClientRect();
    const end = canvas.getByRole("button", {
      name: "Encerrar jogo e ver o pódio",
    });
    end.scrollIntoView({ block: "nearest" });
    const box = canvas.getByRole("dialog").getBoundingClientRect();
    await expect(box.height).toBe(400);
    await expect(end.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      box.bottom,
    );
    await expect(close.getBoundingClientRect().top).toBe(top);
  },
};

export const TwoPlayers: Story = {
  args: {
    players: two,
    currentPlayer: "p1",
    isNameFree: freeIn(two),
    canRemove: false,
  },
};

export const LongNames: Story = {
  args: { players: long, currentPlayer: "p1", isNameFree: freeIn(long) },
};

export const RemovingAPlayer: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Tirar Leo" }));
    await expect(canvas.getByText("Tirar Leo do jogo?")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Voltar" }));
    await expect(args.onRemove).not.toHaveBeenCalled();
    await expect(canvas.queryByText("Tirar Leo do jogo?")).toBeNull();
    await expect(
      canvas.getByRole("button", { name: "Tirar Leo" }),
    ).toHaveFocus();

    await userEvent.click(canvas.getByRole("button", { name: "Tirar Leo" }));
    await userEvent.click(canvas.getByRole("button", { name: "Tirar" }));
    await expect(args.onRemove).toHaveBeenCalledOnce();
    await expect(args.onRemove).toHaveBeenCalledWith("p2");
  },
};

export const AddingAPlayer: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Adicionar jogador" }),
    );
    const field = canvas.getByRole("textbox", { name: "Nome do jogador" });
    // An unfocused tab fires no focus event for autoFocus, and user-event needs
    // one to track the field, or React never sees the typing.
    await fireEvent.focus(field);
    await userEvent.type(field, " bia ");
    await expect(
      canvas.getByRole("button", { name: "Adicionar" }),
    ).toBeDisabled();
    await expect(canvas.getByText("Já tem alguém com esse nome")).toBeVisible();

    await userEvent.clear(field);
    await userEvent.type(field, "Ana{Enter}");
    await expect(args.onAddPlayer).toHaveBeenCalledOnce();
    await expect(args.onAddPlayer).toHaveBeenCalledWith("Ana");
  },
};

export const EndingTheGame: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Encerrar jogo e ver o pódio" }),
    );
    await expect(canvas.getByText("Encerrar o jogo agora?")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Encerrar" }));
    await expect(args.onEndGame).toHaveBeenCalledOnce();
  },
};
