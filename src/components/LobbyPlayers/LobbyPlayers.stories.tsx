import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { LobbyPlayers, type LobbyPlayersProps } from "./LobbyPlayers";

const named = (...names: string[]) =>
  names.map((name, i) => ({ id: `p${i + 1}`, name }));

const meta = {
  title: "Components/LobbyPlayers",
  component: LobbyPlayers,
  args: {
    players: [],
    invalid: [],
    onAdd: fn(),
    onRemove: fn(),
    onMove: fn(),
    onRename: fn(),
  },
  // The column in a 1440 x 900 window: 498 x 696. A grid, as in the lobby, so the panel fills it.
  decorators: (Story, { parameters }) => (
    <div
      className="grid h-174"
      style={{ width: (parameters.width as number) ?? 498 }}
    >
      <Story />
    </div>
  ),
} satisfies Meta<typeof LobbyPlayers>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};

export const TwoPlayers: Story = {
  args: { players: named("Bia", "Leo") },
};

export const FivePlayers: Story = {
  args: { players: named("Bia", "Leo", "Nina", "Davi", "Rui") },
};

export const EightPlayers: Story = {
  args: {
    players: named("Bia", "Leo", "Nina", "Davi", "Rui", "Ana", "Caio", "Lia"),
  },
};

export const LongNames: Story = {
  args: {
    players: named(
      "Maria Eduarda Albuquerque",
      "João Pedro de Oliveira Santos",
      "Ana Carolina Vasconcelos de Albuquerque",
      "Bia",
      "Leo",
      "Nina",
      "Davi",
      "Rui",
    ),
  },
};

/** The column in a 960px window: the rows tighten and the names are cut. */
export const NarrowLongNames: Story = {
  parameters: { width: 332 },
  args: LongNames.args,
};

export const InvalidNames: Story = {
  args: {
    players: named("Bia", "", " bia ", "Leo"),
    invalid: [
      { player: "p2", reason: "blank" },
      { player: "p1", reason: "taken" },
      { player: "p3", reason: "taken" },
    ],
  },
};

function Stateful(props: LobbyPlayersProps) {
  const [players, setPlayers] = useState(props.players);
  const [next, setNext] = useState(players.length + 1);
  return (
    <LobbyPlayers
      {...props}
      players={players}
      onAdd={() => {
        props.onAdd();
        setPlayers((ps) => [
          ...ps,
          { id: `p${next}`, name: `Jogador ${next}` },
        ]);
        setNext(next + 1);
      }}
      onRemove={(id) => {
        props.onRemove(id);
        setPlayers((ps) => ps.filter((p) => p.id !== id));
      }}
      onMove={(id, to) => {
        props.onMove(id, to);
        setPlayers((ps) => {
          const rest = ps.filter((p) => p.id !== id);
          rest.splice(
            to,
            0,
            ps.find((p) => p.id === id)!,
          );
          return rest;
        });
      }}
      onRename={(id, name) => {
        props.onRename(id, name);
        setPlayers((ps) => ps.map((p) => (p.id === id ? { ...p, name } : p)));
      }}
    />
  );
}

export const Playground: Story = {
  args: { players: named("Bia", "Leo") },
  render: (args) => <Stateful {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Adicionar jogador" }),
    );
    const added = canvas.getByRole<HTMLInputElement>("textbox", {
      name: "Nome do jogador 3",
    });
    await expect(added).toHaveFocus();
    await expect(added).toHaveValue("Jogador 3");
    await expect(added.selectionStart).toBe(0);
    await expect(added.selectionEnd).toBe("Jogador 3".length);
    await userEvent.keyboard("Nina");
    await expect(added).toHaveValue("Nina");

    canvas.getByRole("button", { name: "Arrastar Bia" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(
      canvas.getByRole("textbox", { name: "Nome do jogador 2" }),
    ).toHaveValue("Bia");
    await expect(
      canvas.getByRole("button", { name: "Arrastar Bia" }),
    ).toHaveFocus();
  },
};

/** Tab goes from name to name, and Enter in the last one adds a player. */
export const NameKeys: Story = {
  args: { players: named("Bia", "Leo", "Nina", "Davi", "Rui", "Ana") },
  render: Playground.render,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const field = (n: number) =>
      canvas.getByRole<HTMLInputElement>("textbox", {
        name: `Nome do jogador ${n}`,
      });

    field(1).focus();
    await userEvent.keyboard("{Enter}");
    await expect(args.onAdd).not.toHaveBeenCalled();
    await userEvent.tab();
    await expect(field(2)).toHaveFocus();
    await expect(field(2).selectionEnd).toBe("Leo".length);
    await userEvent.tab({ shift: true });
    await expect(
      canvas.getByRole("button", { name: "Arrastar Leo" }),
    ).toHaveFocus();

    field(6).focus();
    await userEvent.tab();
    await expect(
      canvas.getByRole("button", { name: "Adicionar jogador" }),
    ).toHaveFocus();

    field(6).focus();
    await userEvent.keyboard("{Enter}");
    await expect(field(7)).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(field(8)).toHaveFocus();
    // Full: Enter adds no ninth player.
    await userEvent.keyboard("{Enter}");
    await expect(args.onAdd).toHaveBeenCalledTimes(2);
    await expect(field(8)).toHaveFocus();
  },
};
