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
  PauseReason,
  Player,
  PlayerId,
} from "../../../engine/types";
import { makePlayer, makeRound, makeState } from "../../../fixtures";
import { davisPressure } from "../../../fixtures/card-pressure-anytime";
import { crowd, longRound } from "../../../fixtures/ui-admin-moments-smaller";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import { AdminScreen } from "../AdminScreen";
import { at, expectPage, viewport } from "../pageCheck";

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
  /** Davi plays Pressure on Nina's turn instead. */
  byDavi?: boolean;
  /** Over the cast's Leo curse. */
  effects?: ActiveEffect[];
  out?: PlayerId[];
  /** Eight players with long names and full hands, and the longest phrase, instead of the cast. */
  long?: boolean;
  /** What is left of the turn's 60 s. 38 s, as in the design frame. */
  leftMs?: number;
  /** A pause added after the play. */
  pause?: PauseReason;
  /** Builds the phase by hand, for a pick `canPlay` would refuse. */
  byHand?: boolean;
  /** Applied after the play. */
  after?: Partial<GameState>;
}

/**
 * In turn order: Nina (to play, holding `card`), Davi (next, with a face-down
 * Shield), Leo (cursed), Bia, Rui (out of the round).
 */
function cast(card: CardId): Player[] {
  return [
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
}

/** Nina plays `card` on her turn. */
function aiming(setup: Setup, now: number): GameState {
  const { card, out = ["rui"], long = false } = setup;
  const turn = startTimer(
    makeState({
      settings: { ...makeState().settings, screenMode: "split" },
      players: (long ? crowd(card) : cast(card)).map((p) => ({
        ...p,
        out: out.includes(p.id),
      })),
      round: makeRound({
        revealed: [0, 1, 2, 4, 5, 9, 12],
        called: ["P", "A", "O", "D", "E"],
        startingPlayer: "nina",
        ...(long && longRound),
      }),
      turn: { player: "nina" },
      effects: [effect("curse", "leo", 1), ...(setup.effects ?? [])],
      nextId: 10,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 60_000 + (setup.leftMs ?? 38_000),
  );
  const play: ActionInput = { type: "playCard", player: "nina", card };
  const played = setup.byDavi
    ? davisPressure(turn, now)
    : setup.byHand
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
  const paused = setup.pause
    ? {
        ...reduce(played, {
          type: "setPause",
          reason: setup.pause,
          paused: true,
          now,
          seed: 1,
        }),
        // As useGame keeps it.
        lastAction: played.lastAction,
      }
    : played;
  return { ...paused, ...setup.after };
}

/** Keeps the game in story state; `undo` only reaches the spy, as reduce ignores it. */
function Live({ setup, dispatch }: { setup: Setup; dispatch: Dispatch }) {
  const [state, setState] = useState(() => aiming(setup, Date.now()));
  return (
    <AdminScreen
      state={state}
      dispatch={(action) => {
        dispatch(action);
        setState((s) => {
          const next = reduce(s, {
            ...action,
            now: Date.now(),
            seed: Math.random(),
          });
          // As useGame keeps it.
          return action.type === "setPause"
            ? { ...next, lastAction: s.lastAction }
            : next;
        });
      }}
    />
  );
}

const meta = {
  title: "Screens/Admin/Target",
  component: Live,
  parameters: { layout: "fullscreen", viewport },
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
const ringArc = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("timer").querySelectorAll("circle")[2];
const cancelButton = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("button", { name: "Cancelar" });
/** Every tile and Cancelar are off, and clicks send nothing. */
async function allOff(canvasElement: HTMLElement, dispatch: unknown) {
  const tiles = within(canvasElement).getAllByRole("button", {
    name: /^Atacar/,
  });
  for (const button of [...tiles, cancelButton(canvasElement)]) {
    await expect(button).toBeDisabled();
    button.click();
  }
  await expect(dispatch).not.toHaveBeenCalled();
}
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

/** Davi's Pressure on Nina's turn: she can be picked, he isn't listed, and her time is stopped. */
export const OutOfTurn: Story = {
  args: { setup: { card: "block", byDavi: true }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(ringArc(canvasElement)).not.toHaveClass("stroke-gold-260");
    // Decision 199: no limit, so no bar.
    await expect(
      canvasElement.querySelector('[data-part="cancel-bar"]'),
    ).toBeNull();
    await expect(cancelButton(canvasElement)).toBeEnabled();
    await expect(
      canvas.queryByRole("button", { name: "Atacar Davi" }),
    ).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Atacar Nina" }));
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "chooseTarget",
      target: "nina",
    });
    await expect(phaseOf(canvasElement)).toBe("turn");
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

/** Toll needs someone still in the round. */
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
    await expect(marks(canvasElement, "toll")).toBe(1);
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

/** The host's pause: nothing to pick or cancel until Continuar. */
export const Paused: Story = {
  args: { setup: { card: "block", pause: "manual" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await allOff(canvasElement, args.dispatch);
    await expect(
      canvas.getByRole("button", { name: "Continuar" }),
    ).toBeVisible();
  },
};

/** Continuar gives the tiles and Cancelar back. */
export const Resumes: Story = {
  args: { setup: { card: "block", pause: "manual" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Continuar" }));
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "setPause",
      reason: "manual",
      paused: false,
    });
    await expect(
      canvas.getByRole("button", { name: "Atacar Bia" }),
    ).toBeEnabled();
    await expect(cancelButton(canvasElement)).toBeEnabled();
  },
};

/** Held by the menu, which Continuar can't clear. */
export const MenuHeld: Story = {
  args: { setup: { card: "block", pause: "menu" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await allOff(canvasElement, args.dispatch);
    await expect(
      within(canvasElement).queryByRole("button", { name: "Continuar" }),
    ).toBeNull();
  },
};

/** Something else was done while picking, so undo would not undo the play. */
export const NoCancelAfterOtherAction: Story = {
  args: {
    setup: {
      card: "block",
      after: { lastAction: { type: "playerLeaves", player: "rui" } },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(cancelButton(canvasElement)).toBeDisabled();
  },
};

/** Red from 15 s on, as in the turn. */
export const LastFifteenSeconds: Story = {
  args: { setup: { card: "block", leftMs: 15_000 } },
  play: async ({ canvasElement }) => {
    await expect(ringArc(canvasElement)).toHaveClass("stroke-wrong-375");
  },
};

/** Still gold at 16 s. */
export const SixteenSeconds: Story = {
  // One second to look before 15.
  args: { setup: { card: "block", leftMs: 16_900 } },
  play: async ({ canvasElement }) => {
    await expect(ringArc(canvasElement)).toHaveClass("stroke-gold-260");
  },
};

/** Seven tiles and the longest content in a window of this size. */
const pageAt = (size: Parameters<typeof at>[0]): Story => ({
  args: { setup: { card: "block", long: true } },
  globals: at(size),
  play: ({ canvasElement }) => expectPage(canvasElement),
});

export const Page1024x768: Story = pageAt("1024x768");
export const Page1440x900: Story = pageAt("1440x900");
export const Page960x600: Story = pageAt("960x600");
