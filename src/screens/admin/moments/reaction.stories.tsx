import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import type { ActionInput, GameState } from "../../../engine/types";
import {
  down,
  reacting,
  type ReactionSetup,
  up,
} from "../../../fixtures/wire-reaction";
import { restore } from "../../../storage/history";
import type { Dispatch } from "../../../storage/useGame";
import { AdminScreen } from "../AdminScreen";
import { at, expectPage, viewport } from "../pageCheck";

interface LiveProps {
  setup: ReactionSetup;
  dispatch: Dispatch;
}

/** Keeps the game in story state. `undo` goes back to before the last defense, as useGame does. */
function Live({ setup, dispatch }: LiveProps) {
  const [{ state }, setGame] = useState(() => ({
    state: reacting(setup, "split", Date.now()),
    before: null as { state: GameState; at: number } | null,
  }));
  return (
    <AdminScreen
      state={state}
      dispatch={(action) => {
        dispatch(action);
        const now = Date.now();
        setGame((game) => {
          if (action.type === "undo")
            return game.before
              ? { state: restore(game.before, game.state, now), before: null }
              : game;
          const next = reduce(game.state, { ...action, now, seed: 1 });
          return {
            // As useGame keeps it.
            state:
              action.type === "setPause"
                ? { ...next, lastAction: game.state.lastAction }
                : next,
            before:
              action.type === "playDefense"
                ? { state: game.state, at: now }
                : game.before,
          };
        });
      }}
    />
  );
}

const meta = {
  title: "Screens/Admin/Reaction",
  component: Live,
  parameters: { layout: "fullscreen", viewport },
  args: { setup: { path: "countdown" }, dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

const phaseOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector("main")?.dataset.phase;
const button = (canvasElement: HTMLElement, name: string | RegExp) =>
  within(canvasElement).getByRole("button", { name });
const click = (canvasElement: HTMLElement, name: string | RegExp) =>
  userEvent.click(button(canvasElement, name));
/** An answer's button, once every defense of the target is up. */
const answer = (canvasElement: HTMLElement, name: string | RegExp) =>
  waitFor(
    () => {
      const el = button(canvasElement, name);
      expect(el).toBeEnabled();
      return el;
    },
    { timeout: 6_000 },
  );
const seconds = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("timer").textContent;
const heading = (canvasElement: HTMLElement, name: string) =>
  within(canvasElement).getByRole("heading", { name });
/** Disabled, and a click sends nothing. */
async function off(
  canvasElement: HTMLElement,
  dispatch: unknown,
  ...names: (string | RegExp)[]
) {
  for (const name of names) {
    const el = button(canvasElement, name);
    await expect(el).toBeDisabled();
    el.click();
  }
  await expect(dispatch).not.toHaveBeenCalled();
}
const sent = (dispatch: unknown, type: ActionInput["type"]) =>
  (dispatch as ReturnType<typeof fn>).mock.calls.filter(
    ([action]) => (action as ActionInput).type === type,
  ).length;
const countdownRegion = (canvasElement: HTMLElement) =>
  within(canvasElement).queryByRole("region", { name: "Contagem da defesa" });
/** The Block waiting on a player, in their row. */
const blockMarks = (canvasElement: HTMLElement) =>
  within(canvasElement).queryAllByRole("img", { name: "Bloqueio" }).length;

/**
 * Davi deflects to Leo, who reverses. The attack goes back to Davi, not Nina,
 * and his Shield opens a third countdown. Letting it through blocks Davi.
 */
export const Chain: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(heading(canvasElement, "Davi vai se defender?")).toBeVisible();
    await expect(canvas.getByText("Nina jogou Bloqueio em Davi")).toBeVisible();
    await click(canvasElement, /^Usar Desvio/);
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "playDefense",
      card: "deflect",
      by: "davi",
    });
    await click(canvasElement, "Mandar para Leo");
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "chooseRedirectTarget",
      target: "leo",
    });
    await expect(heading(canvasElement, "Leo vai se defender?")).toBeVisible();
    await expect(
      canvas.getByText("Davi desviou o ataque para Leo"),
    ).toBeVisible();
    await userEvent.click(await answer(canvasElement, /^Usar Reverso/));
    await expect(heading(canvasElement, "Davi vai se defender?")).toBeVisible();
    await expect(
      canvas.getByText("Leo devolveu o ataque para Davi"),
    ).toBeVisible();
    await expect(await answer(canvasElement, /^Usar Escudo/)).toBeEnabled();
    await click(canvasElement, /^Deixar passar/);
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "letAttackThrough",
    });
    await expect(phaseOf(canvasElement)).toBe("turn");
    await expect(blockMarks(canvasElement)).toBe(1);
  },
};

/** Davi's cards are still turning up: each has its place, and nothing answers. Then they do. */
export const Revealing: Story = {
  args: { setup: { path: "countdown", sinceMs: 800 }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const choice = heading(canvasElement, "Davi vai se defender?");
    await expect(choice).toBeVisible();
    await expect(canvasElement).not.toHaveTextContent(/Desvio|Escudo/);
    await off(canvasElement, args.dispatch, /^Deixar passar/);
    await expect(await answer(canvasElement, /^Usar Escudo/)).toBeEnabled();
    await expect(button(canvasElement, /^Usar Desvio/)).toBeEnabled();
    await expect(button(canvasElement, /^Deixar passar/)).toBeEnabled();
    await expect(seconds(canvasElement)).toBe("5");
  },
};

/** Davi is blocked, and his defenses stay face up in his row. */
export const LetThrough: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement }) => {
    await click(canvasElement, /^Deixar passar/);
    await expect(phaseOf(canvasElement)).toBe("turn");
    await expect(blockMarks(canvasElement)).toBe(1);
    await expect(button(canvasElement, "Desvio")).toBeVisible();
    await expect(button(canvasElement, "Escudo")).toBeVisible();
  },
};

/** Nothing moves on its own at zero, and both answers still work. */
export const AtZero: Story = {
  args: { setup: { path: "countdown", elapsedMs: 6_000 }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(seconds(canvasElement)).toBe("0");
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    await expect(phaseOf(canvasElement)).toBe("reaction");
    await expect(sent(args.dispatch, "letAttackThrough")).toBe(0);
    await click(canvasElement, /^Usar Escudo/);
    await expect(phaseOf(canvasElement)).toBe("turn");
    // Undone, the countdown is back, still at zero.
    await click(canvasElement, /^Desfazer/);
    await expect(seconds(canvasElement)).toBe("0");
    await click(canvasElement, /^Deixar passar/);
    await expect(phaseOf(canvasElement)).toBe("turn");
    await expect(blockMarks(canvasElement)).toBe(1);
  },
};

/** Nina already carries a Block, so it can't go back to her. */
export const Unplayable: Story = {
  args: {
    setup: {
      path: "countdown",
      hands: { davi: [down("reverse")] },
      blocked: "nina",
    },
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    await off(canvasElement, args.dispatch, /^Usar Reverso/);
    await expect(button(canvasElement, /^Deixar passar/)).toBeEnabled();
  },
};

/** Two Shields, each with its own button. */
export const TwoCopies: Story = {
  args: {
    setup: {
      path: "countdown",
      hands: { davi: [down("shield"), down("shield")] },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getAllByRole("button", { name: /^Usar Escudo/ }),
    ).toHaveLength(2);
  },
};

const three = [down("shield"), down("reverse"), down("capture")];

export const ThreeDefenses: Story = {
  args: { setup: { path: "countdown", hands: { davi: three } } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getAllByRole("button", { name: /^Usar/ }),
    ).toHaveLength(3);
  },
};

/** A click on the attack card opens its details, which take the center. */
export const AttackDetails: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(countdownRegion(canvasElement)!).getByRole("button", {
        name: "Bloqueio",
      }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "openCardDetails",
      details: { kind: "attack" },
    });
    await expect(countdownRegion(canvasElement)).toBeNull();
  },
};

/** Clicks only: Escape, digits and Space send nothing. */
export const NoKeys: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.keyboard("{Escape}12 ");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expect(
      countdownRegion(canvasElement)!.querySelector("[aria-keyshortcuts]"),
    ).toBeNull();
  },
};

/** host-panel, "Desvio: para quem vai o ataque": no ring. Nina, the attacker, and Rui, who is out, can be picked. */
export const DeflectPick: Story = {
  args: { setup: { path: "pick" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(heading(canvasElement, "Desvio para quem?")).toBeVisible();
    await expect(
      canvas.getByText("Davi se defendeu: Bloqueio vai para outro jogador"),
    ).toBeVisible();
    await expect(canvas.getByText("45 vez em pausa")).toBeVisible();
    await expect(canvas.queryByRole("timer")).toBeNull();
    await expect(button(canvasElement, "Mandar para Nina")).toBeEnabled();
    await expect(canvas.queryByText("Não pode ser alvo")).toBeNull();
    await userEvent.keyboard("{Escape}12 ");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await click(canvasElement, "Mandar para Rui");
    await expect(phaseOf(canvasElement)).toBe("turn");
    await expect(blockMarks(canvasElement)).toBe(1);
  },
};

/** Davi sends the Block back to Nina, who can answer with Shield. */
export const BackToAttacker: Story = {
  args: {
    setup: { path: "pick", hands: { nina: [up("block"), down("shield")] } },
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    await click(canvasElement, "Mandar para Nina");
    await expect(heading(canvasElement, "Nina vai se defender?")).toBeVisible();
    await expect(
      within(canvasElement).getByText("Davi desviou o ataque para Nina"),
    ).toBeVisible();
    await expect(await answer(canvasElement, /^Usar Escudo/)).toBeEnabled();
  },
};

/** Cancelar undoes the Deflect: the countdown comes back at 3, not 5. */
export const CancelDeflect: Story = {
  args: { setup: { path: "countdown", elapsedMs: 2_000 }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await click(canvasElement, /^Usar Desvio/);
    await click(canvasElement, "Cancelar");
    await expect(sent(args.dispatch, "undo")).toBe(1);
    await expect(seconds(canvasElement)).toBe("3");
    await expect(button(canvasElement, /^Usar Desvio/)).toBeEnabled();
  },
};

/** Davi left: the turn is back, and so is Nina's Block. */
export const TargetLeft: Story = {
  args: { setup: { path: "countdown", leaves: "davi" } },
  play: async ({ canvasElement }) => {
    await expect(countdownRegion(canvasElement)).toBeNull();
    await expect(phaseOf(canvasElement)).toBe("turn");
    await expect(
      within(canvasElement).getAllByRole("button", { name: "Bloqueio" })[0],
    ).toBeVisible();
  },
};

/** Bia left during the pick, so undo would not undo the Deflect. */
export const BystanderLeft: Story = {
  args: { setup: { path: "pick", leaves: "bia" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(heading(canvasElement, "Desvio para quem?")).toBeVisible();
    await off(canvasElement, args.dispatch, "Cancelar");
    await expect(button(canvasElement, "Mandar para Leo")).toBeEnabled();
  },
};

/** With two players the Deflect goes back to Nina, with no pick. */
export const FallsBack: Story = {
  args: {
    setup: {
      path: "countdown",
      two: true,
      hands: { nina: [up("block"), down("shield")] },
    },
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    await click(canvasElement, /^Usar Desvio/);
    await expect(phaseOf(canvasElement)).toBe("reaction");
    await expect(heading(canvasElement, "Nina vai se defender?")).toBeVisible();
  },
};

const answers = [/^Usar Desvio/, /^Usar Escudo/, /^Deixar passar/];
const picks = ["Mandar para Leo", "Mandar para Bia", "Cancelar"];
const noResume = (canvasElement: HTMLElement) =>
  expect(
    within(canvasElement).queryByRole("button", { name: "Continuar" }),
  ).toBeNull();

/** Held by the menu, which Continuar can't clear. */
export const MenuHeld: Story = {
  args: { setup: { path: "countdown", pause: "menu" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await off(canvasElement, args.dispatch, ...answers);
    await noResume(canvasElement);
  },
};

export const MenuHeldPick: Story = {
  args: { setup: { path: "pick", pause: "menu" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await off(canvasElement, args.dispatch, ...picks);
    await noResume(canvasElement);
  },
};

/** The host's pause: no answers until Continuar. */
export const Paused: Story = {
  args: { setup: { path: "countdown", pause: "manual" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await off(canvasElement, args.dispatch, ...answers);
    await click(canvasElement, "Continuar");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "setPause",
      reason: "manual",
      paused: false,
    });
    for (const name of answers)
      await expect(button(canvasElement, name)).toBeEnabled();
    await noResume(canvasElement);
  },
};

/** The host's pause: nothing to pick or cancel until Continuar. */
export const PausedPick: Story = {
  args: { setup: { path: "pick", pause: "manual" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await off(canvasElement, args.dispatch, ...picks);
    await click(canvasElement, "Continuar");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "setPause",
      reason: "manual",
      paused: false,
    });
    for (const name of picks)
      await expect(button(canvasElement, name)).toBeEnabled();
  },
};

/** The longest content in a window of this size. */
const pageAt = (
  size: Parameters<typeof at>[0],
  setup: ReactionSetup,
): Story => ({
  args: { setup: { ...setup, long: true } },
  globals: at(size),
  play: ({ canvasElement }) => expectPage(canvasElement),
});
const countdown: ReactionSetup = {
  path: "countdown",
  hands: { davi: three },
  pause: "manual",
};
const pausedPick: ReactionSetup = { path: "pick", pause: "manual" };

/** Continuar sits beside the turn's paused time. */
export const Page1024x768: Story = pageAt("1024x768", countdown);
export const Page1440x900: Story = pageAt("1440x900", countdown);
export const Page960x600: Story = pageAt("960x600", countdown);

/** Continuar sits beside Cancelar. */
export const PausedPick1024x768: Story = pageAt("1024x768", pausedPick);
export const PausedPick1440x900: Story = pageAt("1440x900", pausedPick);
export const PausedPick960x600: Story = pageAt("960x600", pausedPick);
