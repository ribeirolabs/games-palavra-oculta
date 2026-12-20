import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  Player,
  PlayerId,
} from "../../../engine/types";
import { makePlayer, makeRound, makeState } from "../../../fixtures";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import { AdminScreen } from "../AdminScreen";

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});
const effect = (card: CardId, on: PlayerId, id: number): ActiveEffect => ({
  id,
  card,
  from: "bia",
  on,
  sinceRound: 1,
  spent: false,
});

interface Setup {
  card: CardId;
  /** Over the cast's Leo curse. */
  effects?: ActiveEffect[];
  out?: PlayerId[];
  /** Eight players instead of the cast. */
  eight?: boolean;
  /** Builds the phase by hand, for a pick `canPlay` would refuse. */
  byHand?: boolean;
  /** Applied after the play. */
  after?: Partial<GameState>;
}

/**
 * In turn order: Nina (to play, holding `card`), Davi (next, with a face-down
 * Shield), Leo (cursed), Bia, Rui (out of the round).
 */
function cast(card: CardId, out: PlayerId[], eight: boolean): Player[] {
  const players = [
    makePlayer("nina", { name: "Nina", score: 8, hand: [up(card)] }),
    makePlayer("davi", {
      name: "Davi",
      score: 4,
      hand: [down("shield"), up("double")],
    }),
    makePlayer("leo", { name: "Leo", score: 2 }),
    makePlayer("bia", { name: "Bia", score: 6, hand: [up("x-ray")] }),
    makePlayer("rui", { name: "Rui", score: 3 }),
  ];
  if (eight)
    players.push(
      makePlayer("maria", { name: "Maria Eduarda Albuquerque", score: 5 }),
      makePlayer("caio", { name: "Caio", score: 1 }),
      makePlayer("lia", { name: "Lia", score: 7 }),
    );
  return players.map((p) => ({ ...p, out: out.includes(p.id) }));
}

/** Nina plays `card` with 38 s left, as in the design frame. */
function aiming(setup: Setup, now: number): GameState {
  const { card, out = ["rui"], eight = false } = setup;
  const turn = startTimer(
    makeState({
      settings: { ...makeState().settings, screenMode: "split" },
      players: cast(card, out, eight),
      round: makeRound({
        revealed: [0, 1, 2, 4, 5, 9, 12],
        called: ["P", "A", "O", "D", "E"],
        startingPlayer: "nina",
      }),
      turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
      effects: [effect("curse", "leo", 1), ...(setup.effects ?? [])],
      nextId: 10,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 22_000,
  );
  const play: ActionInput = { type: "playCard", player: "nina", card };
  const played = setup.byHand
    ? {
        ...turn,
        phase: {
          kind: "choosingTarget" as const,
          play: { player: "nina", card },
        },
        players: turn.players.map((p) =>
          p.id === "nina" ? { ...p, hand: [] } : p,
        ),
        lastAction: { ...play, now, seed: 1 },
      }
    : reduce(turn, { ...play, now, seed: 1 });
  return { ...played, ...setup.after };
}

/** Keeps the game in story state; `undo` only reaches the spy, as reduce ignores it. */
function Live({ setup, dispatch }: { setup: Setup; dispatch: Dispatch }) {
  const [state, setState] = useState(() => aiming(setup, Date.now()));
  return (
    <AdminScreen
      state={state}
      dispatch={(action) => {
        dispatch(action);
        setState((s) =>
          reduce(s, { ...action, now: Date.now(), seed: Math.random() }),
        );
      }}
    />
  );
}

const meta = {
  title: "Screens/Admin/Target",
  component: Live,
  parameters: { layout: "fullscreen" },
  args: { setup: { card: "block" }, dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

const phaseOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector("main")?.dataset.phase;
const marks = (canvasElement: HTMLElement, card: CardId) =>
  within(canvasElement).queryAllByRole("img", {
    name: t(`i18n-cards.${card}.name`),
  }).length;
const picks = (dispatch: unknown) =>
  (dispatch as ReturnType<typeof fn>).mock.calls.filter(
    ([action]) => (action as ActionInput).type === "chooseTarget",
  ).length;
const undos = (dispatch: unknown) =>
  (dispatch as ReturnType<typeof fn>).mock.calls.filter(
    ([action]) => (action as ActionInput).type === "undo",
  ).length;

/** host-panel, "Escolhendo o alvo de um ataque": a click on Bia blocks her. */
export const Block: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Bloqueio em quem?")).toBeVisible();
    await expect(canvas.getByText("O alvo perde a próxima vez")).toBeVisible();
    // The admin moment binds no keys, so it draws no key chips.
    await expect(
      canvas
        .getByRole("region", { name: "Escolha do alvo" })
        .querySelector("[aria-keyshortcuts]"),
    ).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Atacar Bia" }));
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "chooseTarget",
      target: "bia",
    });
    await expect(phaseOf(canvasElement)).toBe("turn");
    await expect(marks(canvasElement, "block")).toBe(1);
  },
};

/** Davi is already blocked: his tile is dimmed and says "Não pode ser alvo". */
export const BlockUnavailable: Story = {
  args: {
    setup: { card: "block", effects: [effect("block", "davi", 2)] },
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Não pode ser alvo")).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Atacar Davi" }),
    ).toBeNull();
    // No number keys in the admin: the host clicks.
    await userEvent.keyboard("1");
    await expect(picks(args.dispatch)).toBe(0);
    await userEvent.click(canvas.getByRole("button", { name: "Atacar Leo" }));
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "chooseTarget",
      target: "leo",
    });
  },
};

/** Rui is out but can still be cursed (decision 20). */
export const CurseOnOutPlayer: Story = {
  args: { setup: { card: "curse" }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Maldição em quem?")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Atacar Rui" }));
    await expect(phaseOf(canvasElement)).toBe("turn");
    // Leo's row and now Rui's.
    await expect(marks(canvasElement, "curse")).toBe(2);
  },
};

/** Toll needs someone still in the round. Toll leaves no mark. */
export const TollOutPlayer: Story = {
  args: { setup: { card: "toll" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Não pode ser alvo")).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Atacar Rui" }),
    ).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Atacar Bia" }));
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "chooseTarget",
      target: "bia",
    });
    await expect(phaseOf(canvasElement)).toBe("turn");
  },
};

/** A guard state Toll's canPlay prevents: no tile can be picked, only Cancelar. */
export const TollNobodyPickable: Story = {
  args: {
    setup: {
      card: "toll",
      out: ["davi", "leo", "bia", "rui"],
      byHand: true,
    },
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: /Atacar/ })).toBeNull();
    await userEvent.keyboard("1");
    await expect(picks(args.dispatch)).toBe(0);
    await expect(
      canvas.getByRole("button", { name: /Cancelar/ }),
    ).toBeVisible();
  },
};

/** Davi holds a face-down defense, so the pick opens the countdown. */
export const IntoCountdown: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Atacar Davi" }),
    );
    await expect(phaseOf(canvasElement)).toBe("reaction");
  },
};

/** Decision 110: Cancelar undoes the play. Click only: Escape sends nothing. */
export const Cancel: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Cancelar" }),
    );
    await expect(undos(args.dispatch)).toBe(1);
  },
};

/** A click on the attack card opens its details, which take the center. */
export const OpenCardDetails: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      within(canvas.getByRole("region", { name: "Escolha do alvo" })).getByRole(
        "button",
        { name: "Bloqueio" },
      ),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "openCardDetails",
      details: { kind: "attack" },
    });
    await expect(canvas.queryByText("Bloqueio em quem?")).toBeNull();
  },
};

/** The card details center takes over while a card is open. */
export const CardDetailsOpen: Story = {
  args: {
    setup: {
      card: "block",
      after: { cardDetails: { kind: "attack" } },
    },
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    await expect(
      within(canvasElement).queryByText("Bloqueio em quem?"),
    ).toBeNull();
    await userEvent.keyboard("3");
    await expect(picks(args.dispatch)).toBe(0);
  },
};
