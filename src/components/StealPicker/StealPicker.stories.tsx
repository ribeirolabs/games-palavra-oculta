import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import type { CardId, HeldCard, Player, PublicTimer } from "../../engine/types";
import { publicView } from "../../engine/view";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { StealPicker, type StealPickerProps } from "./StealPicker";

const up = (card: CardId, roundsLeft: number | null = null): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft,
});
const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

/** Nina steals from Davi: Block, a face-down Shield and X-Ray. */
const table: Player[] = [
  makePlayer("nina", { name: "Nina", score: 11 }),
  makePlayer("davi", {
    name: "Davi",
    score: 6,
    hand: [up("block"), down("shield"), up("x-ray")],
  }),
  makePlayer("bia", { name: "Bia", score: 14 }),
];

/** Props from the engine's own public view, so face-down cards are masked for real. */
function setup(players: Player[] = table): StealPickerProps {
  const view = publicView(
    makeState({
      players,
      round: makeRound({ word: "abacaxi", revealed: [0, 3], prizePosition: 5 }),
    }),
  );
  return {
    thief: "nina",
    target: "davi",
    players: view.players,
    tiles: view.tiles,
    prizePosition: view.prizePosition,
  };
}

const host = { onPick: fn(), onCancel: fn() };

/** Nina already holds X-Ray, so Davi's can't be taken. */
const ninaHoldsXRay = table.map((p) =>
  p.id === "nina" ? { ...p, hand: [up("x-ray")] } : p,
);
const nothingToTake = [
  makePlayer("nina", { name: "Nina", hand: [up("x-ray")] }),
  makePlayer("davi", { name: "Davi", hand: [down("shield"), up("x-ray")] }),
];

const meta = {
  title: "Components/StealPicker",
  component: StealPicker,
  parameters: { layout: "fullscreen" },
  args: setup(),
  render: (args) => (
    <div style={{ width: 1920, height: 1080 }} className="texture-stone">
      <StealPicker {...args} />
    </div>
  ),
} satisfies Meta<typeof StealPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The face-down defense reads "Virada", and nothing names it. */
export const FaceDownDefense: Story = {
  args: { ...setup(), ...host, pickable: ["block", "x-ray"] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Virada")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Pegar Raio-X" }),
    ).toHaveAttribute("aria-keyshortcuts", "2");
    await expect(canvasElement.innerHTML).not.toMatch(/shield/i);
    await expect(canvasElement.textContent).not.toMatch(/Escudo/);
  },
};

export const AlreadyHeld: Story = {
  args: { ...setup(ninaHoldsXRay), ...host, pickable: ["block"] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("Nina já tem")).toBeVisible();
  },
};

const turn = (paused: boolean): PublicTimer => ({
  id: "turn",
  kind: "turn",
  owner: "nina",
  durationMs: 60_000,
  endsAt: paused ? null : 38_000,
  remainingMs: 38_000,
});

/** The single screen's turn clock, in the word band. */
export const TurnClock: Story = {
  args: {
    ...setup(),
    ...host,
    pickable: ["block", "x-ray"],
    turnTimer: turn(false),
    now: 0,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("38")).toBeVisible();
    await expect(canvas.getByText("segundos")).toBeVisible();
  },
};

export const TurnClockPaused: Story = {
  args: { ...TurnClock.args, turnTimer: turn(true) },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("38")).toBeVisible();
    await expect(canvas.getByText("vez em pausa")).toBeVisible();
  },
};

/** `pickable` without `onPick`: all dimmed, the reasons kept, no chips or buttons. */
export const PausedPick: Story = {
  args: {
    ...setup(ninaHoldsXRay),
    pickable: ["block"],
    turnTimer: turn(true),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Nina já tem")).toBeVisible();
    await expect(canvas.getByText("Virada")).toBeVisible();
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
  },
};

/** A rare card keeps its rounds left, shown as pips. */
export const RareCard: Story = {
  args: {
    ...setup([
      table[0]!,
      makePlayer("davi", { name: "Davi", hand: [up("toll", 2)] }),
    ]),
    ...host,
    pickable: ["toll"],
  },
};

export const EmptyChoice: Story = {
  args: { ...setup(nothingToTake), ...host, pickable: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText("Davi não tem carta para roubar"),
    ).toBeVisible();
    await expect(
      canvas.queryAllByRole("button", { name: /Pegar/ }),
    ).toHaveLength(0);
  },
};

/** The TV: no buttons, chips or labels. */
export const TvViewOnly: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
    await expect(canvas.queryByText("Virada")).toBeNull();
    await expect(canvasElement.innerHTML).not.toMatch(/shield/i);
  },
};

const longNames = [
  makePlayer("nina", {
    name: "Maria Eduarda Albuquerque",
    hand: [up("block")],
  }),
  makePlayer("davi", {
    name: "Maria Eduarda Albuquerque",
    hand: [up("block"), down("shield"), up("cut-in", 1)],
  }),
];

export const LongNames: Story = {
  args: { ...setup(longNames), ...host, pickable: ["cut-in"] },
};

export const Clicks: Story = {
  args: { ...setup(), ...host, pickable: ["block", "x-ray"] },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Pegar Bloqueio" }),
    );
    await expect(args.onPick).toHaveBeenCalledWith("block");
    await userEvent.click(canvas.getByRole("button", { name: /Cancelar/ }));
    await expect(args.onCancel).toHaveBeenCalledOnce();
    // Block, X-Ray and Cancelar: the face-down card is no button.
    await expect(canvas.getAllByRole("button")).toHaveLength(3);
  },
};

/** The admin's center, under the moment's head. */
const adminMeta = {
  render: (
    args: StealPickerProps,
    { parameters }: { parameters: Record<string, unknown> },
  ) => (
    <div
      className="@container texture-stone p-5"
      style={{ width: (parameters.boxWidth as number | undefined) ?? 900 }}
    >
      <StealPicker {...args} />
    </div>
  ),
};

export const Admin: Story = {
  ...adminMeta,
  args: { ...setup(), ...host, layout: "admin", pickable: ["block", "x-ray"] },
  play: async ({ canvasElement }) => {
    // The admin binds none of these keys, so no chip and no shortcut.
    await expect(canvasElement.querySelector("[aria-keyshortcuts]")).toBeNull();
  },
};

export const AdminAlreadyHeld: Story = {
  ...adminMeta,
  args: {
    ...setup(ninaHoldsXRay),
    ...host,
    layout: "admin",
    pickable: ["block"],
  },
};

export const AdminEmptyChoice: Story = {
  ...adminMeta,
  args: { ...setup(nothingToTake), ...host, layout: "admin", pickable: [] },
};

/** A long thief name wraps inside the card's 134 px column. */
export const AdminLongNames: Story = {
  ...adminMeta,
  args: {
    ...setup(longNames),
    ...host,
    layout: "admin",
    pickable: ["cut-in"],
  },
  play: async ({ canvasElement }) => {
    const owner = within(canvasElement).getByText(
      "Carta de Maria Eduarda Albuquerque",
    );
    await expect(owner.offsetWidth).toBe(134);
    await expect(owner.scrollWidth).toBeLessThanOrEqual(owner.clientWidth);
  },
};

export const AdminNarrow640: Story = {
  ...AdminLongNames,
  parameters: { boxWidth: 640 },
  play: undefined,
};

export const AdminNarrow460: Story = {
  ...AdminLongNames,
  parameters: { boxWidth: 460 },
  play: undefined,
};
