import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn, userEvent, within } from "storybook/test";

import { nameIsFree } from "../../engine/actions/lobby";
import type { Player } from "../../engine/types";
import { t } from "../../i18n";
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
    onPeek: fn(),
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
  args: { screenMode: "split", onPeek: undefined },
};

export const AddingOffMidRound: Story = {
  args: { addBlocked: "midRound" },
};

export const AddingOffInShop: Story = {
  args: { addBlocked: "shop" },
};

/** The single screen's fallback until the switch gets its warning. */
export const SwitchBlocked: Story = {
  args: {
    addBlocked: "midRound",
    onSwitchMode: undefined,
    switchBlocked: t("single-fallbacks.switchLater"),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("button", { name: "Jogar com notebook e TV" }),
    ).toBeDisabled();
    await expect(
      canvas.getByText("Troca de tela no meio da partida chega em breve"),
    ).toBeVisible();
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
