import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";

import type {
  CardId,
  HeldCard,
  Player,
  PlayerId,
  PublicTimer,
} from "../../engine/types";
import { publicView } from "../../engine/view";
import { makePlayer, makeRound, makeState } from "../../fixtures";
import { Stage } from "../Stage/Stage";
import { TargetPicker, type TargetPickerProps } from "./TargetPicker";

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

/** The `tv-attack` table: Nina attacks; Leo cursed, Davi next, Rui out. */
const table: Player[] = [
  makePlayer("nina", { name: "Nina", score: 11, hand: [up("block")] }),
  makePlayer("bia", {
    name: "Bia",
    score: 14,
    hand: [down("shield"), up("x-ray")],
  }),
  makePlayer("leo", { name: "Leo", score: 9, hand: [up("curse")] }),
  makePlayer("davi", {
    name: "Davi",
    score: 6,
    hand: [down("deflect"), up("cut-in", 2)],
  }),
  makePlayer("rui", { name: "Rui", score: 12, out: true, hand: [up("toll")] }),
];

interface Setup {
  players?: Player[];
  word?: string;
  revealed?: number[];
  cursed?: PlayerId[];
  blocked?: PlayerId[];
  tolled?: PlayerId[];
  pressured?: PlayerId[];
}

/** Props from the engine's own public view, so face-down cards are masked for real. */
function setup({
  players = table,
  word = "abacaxi",
  revealed = [0, 3],
  cursed = ["leo"],
  blocked = [],
  tolled = [],
  pressured = [],
}: Setup = {}): TargetPickerProps {
  const view = publicView(
    makeState({
      players,
      round: makeRound({ word, revealed, prizePosition: 5 }),
    }),
  );
  return {
    card: "block",
    chooser: "nina",
    players: view.players.map((p) => ({
      ...p,
      cursed: p.cursed || cursed.includes(p.id),
      blocked: p.blocked || blocked.includes(p.id),
      tolled: p.tolled || tolled.includes(p.id),
      pressured: p.pressured || pressured.includes(p.id),
    })),
    nextPlayer: "davi",
    tiles: view.tiles,
    prizePosition: view.prizePosition,
    turnTimer: turn(38),
    now: 0,
  };
}

const turn = (left: number, paused = false): PublicTimer => ({
  id: "turn",
  kind: "turn",
  owner: "nina",
  durationMs: 60_000,
  endsAt: paused ? null : left * 1000,
  remainingMs: left * 1000,
});

const host = { onPick: fn(), onCancel: fn() };

/** A placeholder block, so the overlay is seen over the stage. */
function Block({ width, height }: { width: number; height: number }) {
  return (
    <div
      style={{ width, height }}
      className="shrink-0 border-2 border-dashed border-brass-420 bg-iron-740"
    />
  );
}

/** In `Stage`'s overlay slot, at the TV's 1920×1080. */
function OnStage(props: TargetPickerProps) {
  return (
    <div style={{ width: 1920, height: 1080 }}>
      <Stage
        players={<Block width={1720} height={214} />}
        word={<Block width={1720} height={390} />}
        info={<Block width={1720} height={72} />}
        footer={<Block width={1920} height={296} />}
        overlay={<TargetPicker {...props} />}
      />
    </div>
  );
}

const meta = {
  title: "Components/TargetPicker",
  component: TargetPicker,
  parameters: { layout: "fullscreen" },
  args: setup(),
  render: (args) => <OnStage {...args} />,
} satisfies Meta<typeof TargetPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The top frame of `tv-attack`: no chips, no buttons, no face-down defense. */
export const TvViewOnly: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryAllByRole("button")).toHaveLength(0);
    await expect(canvasElement.innerHTML).not.toMatch(/shield|deflect/i);
    await expect(canvasElement.textContent).not.toMatch(/Escudo|Desvio/);
  },
};

/** `single-screen`: everyone pickable, Rui out but still clickable. */
export const SingleScreen: Story = {
  args: {
    ...setup(),
    ...host,
    pickable: ["bia", "leo", "davi", "rui"],
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Atacar Rui" }));
    await expect(args.onPick).toHaveBeenCalledWith("rui");
    await userEvent.click(canvas.getByRole("button", { name: /Cancelar/ }));
    await expect(args.onCancel).toHaveBeenCalledOnce();
  },
};

/** Block with Davi already blocked: he can't be picked, and the keys renumber. */
export const Unavailable: Story = {
  args: {
    ...setup({ blocked: ["davi"] }),
    ...host,
    pickable: ["bia", "leo", "rui"],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.queryByRole("button", { name: "Atacar Davi" }),
    ).toBeNull();
    await expect(
      canvas.getByRole("button", { name: "Atacar Rui" }),
    ).toHaveAttribute("aria-keyshortcuts", "3");
  },
};

/** The Toll alone, with the Curse, on the next player and on Rui, who is out. */
export const Tolled: Story = {
  args: {
    ...setup({ tolled: ["bia", "leo", "davi", "rui"] }),
    ...host,
    pickable: ["bia", "leo", "davi", "rui"],
  },
};

/** Who is under Pressure can't be picked for another one, the next player and Rui, who is out, included. */
export const Pressured: Story = {
  args: {
    ...setup({ pressured: ["davi", "rui"] }),
    ...host,
    card: "pressure",
    pickable: ["bia", "leo"],
  },
};

const longName = "Maria Eduarda Albuquerque";
const everyone = ["bia", "leo", "davi", "rui"];

/** Four marks, smaller and closer, and all grey on a dimmed row. */
export const AllMarks: Story = {
  args: {
    ...setup({
      players: table.map((p) =>
        p.id === "bia" ? { ...p, name: longName } : p,
      ),
      cursed: everyone,
      blocked: everyone,
      tolled: everyone,
      pressured: everyone,
    }),
    ...host,
    pickable: ["bia", "leo", "davi"],
  },
};

/** "Próximo" shows beside a short name, and is hidden, not the name, beside a long one. */
export const NextGivesWay: Story = {
  args: { ...setup({ tolled: ["davi"] }), ...host, pickable: everyone },
  render: (args) => (
    <>
      <OnStage {...args} />
      <OnStage
        {...args}
        players={args.players.map((p) =>
          p.id === "davi" ? { ...p, name: longName } : p,
        )}
      />
    </>
  ),
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const shown = canvas.getAllByText("Próximo").map((label) => {
      const box = label.parentElement!.getBoundingClientRect();
      return label.getBoundingClientRect().top < box.bottom;
    });
    await expect(shown).toEqual([true, false]);
  },
};

/** "Fora da rodada" gives way too, so Rui's name stays whole beside four marks. */
export const OutGivesWay: Story = {
  args: {
    ...setup({
      cursed: ["rui"],
      blocked: ["rui"],
      tolled: ["rui"],
      pressured: ["rui"],
    }),
    ...host,
    pickable: everyone,
  },
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const name = canvas.getByText("Rui");
    await expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
    const label = canvas.getByText("Fora da rodada");
    await expect(label.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      label.parentElement!.getBoundingClientRect().bottom,
    );
    await expect(
      canvas.getByRole("button", { name: "Atacar Rui" }),
    ).toHaveAttribute("aria-description", "Fora da rodada");
  },
};

/** Owner decision 20: Toll can't target a player who is out. */
export const TollOutPlayer: Story = {
  args: {
    ...setup(),
    ...host,
    card: "toll",
    pickable: ["bia", "leo", "davi"],
  },
};

/** Davi away and blocked, and Rui away and out. */
const awayTable = setup({
  players: table.map((p) =>
    p.id === "davi" || p.id === "rui" ? { ...p, away: true } : p,
  ),
  blocked: ["davi"],
});

/** Both away players are listed, neither can be clicked even if pickable, and "Ausente" is in sight. */
async function awayListed(canvasElement: HTMLElement, stage = true) {
  await document.fonts.ready;
  const canvas = within(canvasElement);
  const words = canvas.getAllByText("Ausente");
  await expect(words).toHaveLength(2);
  for (const word of words) {
    await expect(word.closest("button")).toBeNull();
    const box = word.parentElement!.getBoundingClientRect();
    const own = word.getBoundingClientRect();
    await expect(own.top).toBeLessThan(box.bottom);
    await expect(own.right).toBeLessThanOrEqual(box.right + 1);
    // On the stage, only the score at the row's end: no hand.
    if (stage) {
      const row = word.parentElement!.parentElement!.parentElement!;
      await expect(row.lastElementChild!.children).toHaveLength(1);
    }
  }
  await expect(canvas.queryByText("Fora da rodada")).toBeNull();
  await expect(canvas.queryByText("Não pode ser alvo")).toBeNull();
}

/** The TV: a long name is cut, not "Ausente". */
export const Away: Story = {
  args: {
    ...awayTable,
    players: awayTable.players.map((p) =>
      p.id === "davi" ? { ...p, name: longName } : p,
    ),
  },
  play: ({ canvasElement }) => awayListed(canvasElement),
};

export const SingleAway: Story = {
  args: { ...awayTable, ...host, pickable: everyone },
  play: ({ canvasElement }) => awayListed(canvasElement),
};

/** Nina, who attacked, is an ordinary pick; Rui can't take the attack. */
async function reasons(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await expect(
    canvas.getByRole("button", { name: "Mandar para Nina" }),
  ).toBeEnabled();
  await expect(
    canvas.getByText("Não pode ser alvo").parentElement,
  ).toHaveTextContent("Rui");
}

/** Davi deflects Nina's attack, which can go back to Nina. No number keys, so no chips. */
export const Redirect: Story = {
  args: {
    ...setup(),
    ...host,
    card: "deflect",
    chooser: "davi",
    redirect: true,
    nextPlayer: "bia",
    pickable: ["nina", "bia", "leo"],
  },
  play: async ({ args, canvasElement }) => {
    await reasons(canvasElement);
    const bia = within(canvasElement).getByRole("button", {
      name: "Mandar para Bia",
    });
    await expect(bia).not.toHaveAttribute("aria-keyshortcuts");
    await expect(bia.textContent).toMatch(/^Bia/);
    await userEvent.click(bia);
    await expect(args.onPick).toHaveBeenCalledWith("bia");
  },
};

/** Nothing to cancel: Cancelar stays, greyed out, with its key (decision 133). */
export const RedirectCancelDisabled: Story = {
  args: { ...Redirect.args, cancelDisabled: true },
  play: async ({ args, canvasElement }) => {
    const cancel = within(canvasElement).getByRole("button", {
      name: "Cancelar",
    });
    await expect(cancel).toBeDisabled();
    await expect(cancel).toHaveTextContent("Esc");
    cancel.click();
    await expect(args.onCancel).not.toHaveBeenCalled();
  },
};

const eight: Player[] = [
  makePlayer("nina", { name: "Nina", score: 11 }),
  makePlayer("p1", {
    name: "Maria Eduarda Albuquerque",
    score: 24,
    hand: [down("shield"), up("x-ray"), up("cut-in", 1)],
  }),
  makePlayer("p2", { name: "Ana Beatriz Figueiredo", score: 18 }),
  makePlayer("p3", { name: "Leo", score: 9, hand: [up("curse")] }),
  makePlayer("p4", { name: "Davi", score: 6, hand: [down("deflect")] }),
  makePlayer("p5", { name: "Rui", score: 12, out: true }),
  makePlayer("p6", { name: "João Pedro", score: 3, hand: [up("toll")] }),
  makePlayer("p7", { name: "Cecília", score: 0 }),
];

const eightMarked: Setup = {
  players: eight,
  cursed: ["p3", "p6"],
  blocked: ["p6"],
  tolled: ["p1", "p3", "p5", "p6"],
  pressured: ["p1", "p2", "p6"],
};

export const EightPlayers: Story = {
  args: {
    ...setup(eightMarked),
    ...host,
    nextPlayer: "p1",
    pickable: ["p1", "p2", "p3", "p4", "p5", "p6", "p7"],
  },
};

export const TwoPlayers: Story = {
  args: {
    ...setup({ players: table.slice(0, 2), cursed: [] }),
    nextPlayer: "bia",
  },
};

export const TimerPaused: Story = {
  args: { ...setup(), ...host, pickable: ["bia"], turnTimer: turn(45, true) },
};

export const LongPhrase: Story = {
  args: setup({ word: "cada macaco no seu galho", revealed: [0, 2, 5] }),
};

/** The admin's center, under the moment's head. */
const adminMeta = {
  render: (
    args: TargetPickerProps,
    { parameters }: { parameters: Record<string, unknown> },
  ) => (
    <div
      className="@container texture-stone p-5"
      style={{ width: (parameters.boxWidth as number | undefined) ?? 900 }}
    >
      <TargetPicker {...args} />
    </div>
  ),
};

/** `host-panel`, "Escolhendo o alvo de um ataque". */
export const Admin: Story = {
  ...adminMeta,
  args: {
    ...setup(),
    ...host,
    layout: "admin",
    pickable: ["bia", "leo", "davi"],
  },
  play: async ({ canvasElement }) => {
    // The admin binds none of these keys, so no chip and no shortcut.
    await expect(canvasElement.querySelector("[aria-keyshortcuts]")).toBeNull();
  },
};

export const AdminAway: Story = {
  ...adminMeta,
  args: {
    ...awayTable,
    ...host,
    layout: "admin",
    pickable: everyone,
  },
  play: ({ canvasElement }) => awayListed(canvasElement, false),
};

/** `host-panel`, "Desvio: para quem vai o ataque". */
export const AdminRedirect: Story = {
  ...adminMeta,
  args: {
    ...setup(),
    ...host,
    layout: "admin",
    card: "deflect",
    chooser: "davi",
    redirect: true,
    nextPlayer: "bia",
    pickable: ["nina", "bia", "leo"],
  },
  play: ({ canvasElement }) => reasons(canvasElement),
};

/** One label: Block, then Curse, then Toll, then Pressure, then the next player. */
export const AdminOneMark: Story = {
  ...adminMeta,
  args: {
    ...setup({
      players: eight,
      cursed: ["p3", "p4"],
      blocked: ["p4"],
      tolled: ["p1", "p3", "p4"],
      pressured: ["p1", "p2", "p3", "p4", "p6"],
    }),
    ...host,
    layout: "admin",
    nextPlayer: "p2",
    pickable: ["p1", "p2", "p3", "p4", "p6", "p7"],
  },
  play: async ({ canvas }) => {
    const labels = canvas
      .getAllByRole("button", { name: /^Atacar/ })
      .map((tile) => tile.lastElementChild!.textContent);
    await expect(labels).toEqual([
      "Pedágio",
      "Pressão",
      "Maldição",
      "Bloqueio",
      "Pressão",
      "",
    ]);
  },
};

export const AdminEightPlayers: Story = {
  ...adminMeta,
  args: {
    ...setup(eightMarked),
    ...host,
    layout: "admin",
    nextPlayer: "p1",
    pickable: ["p1", "p2", "p3", "p4", "p6", "p7"],
  },
};

/** A long chooser name wraps inside the card's 134 px column. */
export const AdminLongChooserName: Story = {
  ...adminMeta,
  args: {
    ...setup(eightMarked),
    ...host,
    layout: "admin",
    chooser: "p1",
    nextPlayer: "p2",
    pickable: ["nina", "p2", "p3", "p4", "p7"],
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
  ...AdminLongChooserName,
  parameters: { boxWidth: 640 },
  play: undefined,
};

export const AdminNarrow460: Story = {
  ...AdminLongChooserName,
  parameters: { boxWidth: 460 },
  play: undefined,
};

/** Held by a pause or the menu: every tile that could be picked is a disabled button. */
export const AdminHeld: Story = {
  ...adminMeta,
  args: { ...AdminEightPlayers.args, onPick: undefined },
  play: async ({ canvasElement }) => {
    const tiles = within(canvasElement).getAllByRole("button", {
      name: /^Atacar/,
    });
    await expect(tiles).toHaveLength(6);
    for (const tile of tiles) await expect(tile).toBeDisabled();
  },
};
