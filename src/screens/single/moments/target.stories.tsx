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
import { expectPausedLine } from "../../../fixtures/ui-single-paused";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import { SingleScreen } from "../SingleScreen";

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
  /** Eight players instead of the cast. */
  eight?: boolean;
  /** Builds the phase by hand, for a pick `canPlay` would refuse. */
  byHand?: boolean;
  /** A pause added after the play. */
  pause?: PauseReason;
  /** Applied last. */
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
      settings: { ...makeState().settings, screenMode: "single" },
      players: cast(card, out, eight),
      round: makeRound({
        revealed: [0, 1, 2, 4, 5, 9, 12],
        called: ["P", "A", "O", "D", "E"],
        startingPlayer: "nina",
      }),
      turn: { player: "nina" },
      effects: [effect("curse", "leo", 1), ...(setup.effects ?? [])],
      nextId: 10,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 22_000,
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
    <SingleScreen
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
  title: "Screens/Single/Target",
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
const pauses = (dispatch: unknown) =>
  (dispatch as ReturnType<typeof fn>).mock.calls.filter(
    ([action]) => (action as ActionInput).type === "setPause",
  ).length;
const undos = (dispatch: unknown) =>
  (dispatch as ReturnType<typeof fn>).mock.calls.filter(
    ([action]) => (action as ActionInput).type === "undo",
  ).length;

/** single-screen, "Escolhendo o alvo de um ataque": key 3 is Bia, who gets blocked. */
export const Block: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByText("Clique no jogador ou digite o número"),
    ).toBeVisible();
    await userEvent.keyboard("3");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "chooseTarget",
      target: "bia",
    });
    await expect(phaseOf(canvasElement)).toBe("turn");
    await expect(marks(canvasElement, "block")).toBe(1);
  },
};

/** Davi is already blocked: dimmed, "Não pode ser alvo", and the keys skip him. */
export const BlockUnavailable: Story = {
  args: {
    setup: { card: "block", effects: [effect("block", "davi", 2)] },
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Não pode ser alvo")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: "Atacar Leo" }),
    ).toHaveAttribute("aria-keyshortcuts", "1");
    await userEvent.keyboard("1");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "chooseTarget",
      target: "leo",
    });
  },
};

/** Davi's Pressure on Nina's turn: she can be picked, he isn't listed, and her time is stopped. */
export const OutOfTurn: Story = {
  args: { setup: { card: "block", byDavi: true }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("vez em pausa")).toBeVisible();
    // Decision 199: no limit, so no pill.
    await expect(
      canvasElement.querySelector('[data-part="cancel-pill"]'),
    ).toBeNull();
    await expect(
      canvas.getByRole("button", { name: /Cancelar/ }),
    ).toBeEnabled();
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

/** Rui is out but can still be cursed (decision 20). */
export const CurseOnOutPlayer: Story = {
  args: { setup: { card: "curse" }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Atacar Rui" }),
    );
    await expect(phaseOf(canvasElement)).toBe("turn");
    // Leo's panel and now Rui's.
    await expect(marks(canvasElement, "curse")).toBe(2);
  },
};

/** Toll needs someone still in the round: Rui can't be picked, so Bia is key 3. */
export const TollOutPlayer: Story = {
  args: { setup: { card: "toll" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Não pode ser alvo")).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Atacar Rui" }),
    ).toBeNull();
    await userEvent.keyboard("4");
    await expect(picks(args.dispatch)).toBe(0);
    await userEvent.keyboard("3");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "chooseTarget",
      target: "bia",
    });
    await expect(phaseOf(canvasElement)).toBe("turn");
    await expect(marks(canvasElement, "toll")).toBe(1);
  },
};

/** A guard state Toll's canPlay prevents: nobody can be picked, and Cancelar is the only way out. */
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
    await userEvent.keyboard("1");
    await expect(phaseOf(canvasElement)).toBe("reaction");
  },
};

/** Decision 110: Escape and Cancelar both undo the play. */
export const Cancel: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.keyboard("{Escape}");
    await expect(undos(args.dispatch)).toBe(1);
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: /Cancelar/ }),
    );
    await expect(undos(args.dispatch)).toBe(2);
  },
};

/** Desfazer is last in the line. The click and both keys each undo once. */
export const Undo: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole("button", {
      name: "Desfazer Bloqueio",
    });
    await expect(button.nextElementSibling).toHaveAccessibleName(
      "Menu da partida",
    );
    await userEvent.click(button);
    await expect(undos(args.dispatch)).toBe(1);
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(undos(args.dispatch)).toBe(2);
    await userEvent.keyboard("{Meta>}z{/Meta}");
    await expect(undos(args.dispatch)).toBe(3);
  },
};

/** Something else was done while picking, so undo would not undo the play. */
export const NoCancelAfterOtherAction: Story = {
  args: {
    setup: {
      card: "block",
      after: {
        lastAction: { type: "playerLeaves", player: "rui" },
      },
    },
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    await expect(
      within(canvasElement).queryByRole("button", { name: /Cancelar/ }),
    ).toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect(undos(args.dispatch)).toBe(0);
    await expect(
      within(canvasElement).getByRole("button", {
        name: "Desfazer saída de jogador",
      }),
    ).toBeEnabled();
  },
};

/** The menu covers the stage: it goes inert and the number keys do nothing. */
export const MenuOpen: Story = {
  args: {
    setup: { card: "block", pause: "menu" },
    dispatch: fn(),
  },
  play: async ({ args }) => {
    await userEvent.keyboard("3");
    await expect(picks(args.dispatch)).toBe(0);
  },
};

/** A pause carried in by undo: no pick or key, a grey Cancelar, and only Continuar and Desfazer in the line. */
export const Paused: Story = {
  args: {
    setup: { card: "block", pause: "manual" },
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Jogo pausado")).toBeVisible();
    await expect(canvas.queryByRole("button", { name: /Atacar/ })).toBeNull();
    await expect(
      canvas.getByRole("button", { name: /Cancelar/ }),
    ).toBeDisabled();
    await userEvent.keyboard("3");
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expectPausedLine(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Desfazer Bloqueio" }),
    );
    await expect(undos(args.dispatch)).toBe(1);
    // The click leaves no focus behind, so Space resumes instead of undoing again.
    await userEvent.keyboard(" ");
    await expect(undos(args.dispatch)).toBe(1);
    await expect(pauses(args.dispatch)).toBe(1);
  },
};

/** Decision 127: Space resumes a manual pause, but never starts one during the pick. */
export const SpaceResumesOnly: Story = {
  args: {
    setup: { card: "block", pause: "manual" },
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.keyboard(" ");
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "setPause",
      reason: "manual",
      paused: false,
    });
    await expect(
      canvas.getByRole("button", { name: "Atacar Bia" }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /Cancelar/ }),
    ).toBeVisible();
    await userEvent.keyboard(" ");
    await expect(pauses(args.dispatch)).toBe(1);
    await expect(canvas.queryByText("Jogo pausado")).toBeNull();
  },
};

/** Seven rows shrink together to fit beside the card. */
export const EightPlayers: Story = {
  args: { setup: { card: "block", eight: true }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("button", { name: "Atacar Lia" }),
    ).toHaveAttribute("aria-keyshortcuts", "7");
  },
};

/** A click on the attack card opens its details over the stage. */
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
    // The stage under the details goes inert: its keys stop.
    await userEvent.keyboard("3");
    await expect(picks(args.dispatch)).toBe(0);
  },
};
