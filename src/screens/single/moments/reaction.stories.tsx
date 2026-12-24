import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import type { ActionInput, GameState } from "../../../engine/types";
import {
  down,
  reacting,
  type ReactionSetup,
  up,
} from "../../../fixtures/wire-reaction";
import { expectPausedLine } from "../../../fixtures/ui-single-paused";
import { restore } from "../../../storage/history";
import type { Dispatch } from "../../../storage/useGame";
import { SingleScreen } from "../SingleScreen";

interface LiveProps {
  setup: ReactionSetup;
  dispatch: Dispatch;
}

/** Keeps the game in story state. `undo` goes back to before the last answer, as useGame does. */
function Live({ setup, dispatch }: LiveProps) {
  const [{ state }, setGame] = useState(() => ({
    state: reacting(setup, "single", Date.now()),
    before: null as { state: GameState; at: number } | null,
  }));
  return (
    <SingleScreen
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
  title: "Screens/Single/Reaction",
  component: Live,
  parameters: { layout: "fullscreen" },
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
  within(canvasElement).findByRole("button", { name }, { timeout: 6_000 });
const region = (canvasElement: HTMLElement) =>
  within(canvasElement).queryByRole("region", { name: "Contagem da defesa" });
const seconds = (canvasElement: HTMLElement) =>
  within(region(canvasElement)!).getByRole("timer").textContent;
/** The Block waiting on a player, in their panel. */
const blockMarks = (canvasElement: HTMLElement) =>
  within(canvasElement).queryAllByRole("img", { name: "Bloqueio" }).length;
const sent = (dispatch: unknown, type: ActionInput["type"]) =>
  (dispatch as ReturnType<typeof fn>).mock.calls.filter(
    ([action]) => (action as ActionInput).type === type,
  ).length;

/** The control line's buttons, left to right. */
const lineButtons = (canvasElement: HTMLElement) => {
  const menu = button(canvasElement, "Menu da partida");
  const line = menu.parentElement!.parentElement!;
  return { line, buttons: [...line.querySelectorAll("button")] };
};
/** Every button is whole, on one row, with a gap to the next. */
async function lineFits(canvasElement: HTMLElement) {
  await document.fonts.ready;
  const { line, buttons } = lineButtons(canvasElement);
  await expect(line.scrollWidth).toBeLessThanOrEqual(line.clientWidth);
  const boxes = buttons.map((b) => b.getBoundingClientRect());
  for (const [i, b] of buttons.entries()) {
    await expect(b.scrollWidth).toBeLessThanOrEqual(b.clientWidth);
    const text = document.createRange();
    text.selectNodeContents(b.querySelector("span span") ?? b);
    const rows = new Set([...text.getClientRects()].map((r) => r.top));
    await expect(rows.size).toBeLessThanOrEqual(1);
    if (i > 0)
      await expect(boxes[i]!.left - boxes[i - 1]!.right).toBeGreaterThan(8);
  }
}

/**
 * Davi deflects to Leo, who reverses. The attack goes back to Davi, not Nina,
 * and his Shield opens a third countdown. Letting it through blocks Davi.
 */
export const Chain: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const duel = () => within(region(canvasElement)!);
    await expect(duel().getByText("ataca")).toBeInTheDocument();
    await click(canvasElement, "Usar Desvio");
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
    const reverse = await answer(canvasElement, "Usar Reverso");
    await expect(duel().getByText("desviou!")).toBeInTheDocument();
    await expect(duel().getByText("Leo")).toBeInTheDocument();
    await userEvent.click(reverse);
    await expect(await answer(canvasElement, "Usar Escudo")).toBeEnabled();
    await click(canvasElement, "Deixar passar");
    await expect(phaseOf(canvasElement)).toBe("turn");
    await expect(blockMarks(canvasElement)).toBe(1);
  },
};

/** single-screen, "Ataque esperando a defesa": Davi is blocked, and his defenses stay face up. */
export const LetThrough: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(
      lineButtons(canvasElement).buttons.map((b) => b.textContent),
    ).toEqual([
      "Desfazer BloqueioCtrl Z",
      "Usar Desvio",
      "Usar Escudo",
      "Deixar passarEsc",
      "",
    ]);
    await click(canvasElement, "Deixar passar");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "letAttackThrough",
    });
    await expect(phaseOf(canvasElement)).toBe("turn");
    await expect(blockMarks(canvasElement)).toBe(1);
    await expect(button(canvasElement, "Desvio")).toBeVisible();
    await expect(button(canvasElement, "Escudo")).toBeVisible();
  },
};

/** Davi's cards are still turning up: only Desfazer works, and no key answers. Then they do. */
export const Revealing: Story = {
  args: { setup: { path: "countdown", sinceMs: 800 }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(
      lineButtons(canvasElement).buttons.map((b) => [
        b.textContent,
        b.disabled,
      ]),
    ).toEqual([
      ["Desfazer BloqueioCtrl Z", false],
      ["Deixar passarEsc", true],
      ["", false],
    ]);
    await expect(
      within(region(canvasElement)!).queryByRole("timer"),
    ).toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expect(await answer(canvasElement, "Usar Desvio")).toBeEnabled();
    await expect(button(canvasElement, "Usar Escudo")).toBeEnabled();
    await expect(seconds(canvasElement)).toBe("5");
    await userEvent.keyboard("{Escape}");
    await expect(phaseOf(canvasElement)).toBe("turn");
  },
};

/** No number keys (decision 141), and Space never starts a pause. Esc lets the attack through. */
export const Keys: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.keyboard("12 ");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "letAttackThrough",
    });
    await expect(phaseOf(canvasElement)).toBe("turn");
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
    await click(canvasElement, "Usar Escudo");
    await expect(phaseOf(canvasElement)).toBe("turn");
    // Undone, the countdown is back, still at zero.
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(seconds(canvasElement)).toBe("0");
    await click(canvasElement, "Deixar passar");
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
    const reverse = button(canvasElement, "Usar Reverso");
    await expect(reverse).toBeDisabled();
    reverse.click();
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expect(button(canvasElement, "Deixar passar")).toBeEnabled();
  },
};

/** Two Shields share one button. */
export const TwoCopies: Story = {
  args: {
    setup: {
      path: "countdown",
      hands: { davi: [down("shield"), down("shield")] },
    },
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getAllByRole("button", { name: "Usar Escudo" }),
    ).toHaveLength(1);
    await expect(
      within(region(canvasElement)!).getAllByRole("button", { name: "Escudo" }),
    ).toHaveLength(2);
  },
};

const three = [down("shield"), down("reverse"), down("capture")];
/** Card Steal has the longest name of the attacks. */
const longest: ReactionSetup = {
  path: "countdown",
  card: "card-steal",
  hands: { davi: three },
};
const fitsAt = (
  size: "1024x768" | "1440x900" | "2560x1080",
  setup: ReactionSetup,
): Story => ({
  args: { setup },
  globals: { viewport: { value: size, isRotated: false } },
  play: ({ canvasElement }) => lineFits(canvasElement),
});

/** single-screen-control-line, "Defesa com três cartas diferentes": only the cards' names. */
export const ThreeDefenses: Story = {
  ...fitsAt("1440x900", longest),
  play: async ({ canvasElement }) => {
    await expect(
      lineButtons(canvasElement).buttons.map((b) => b.textContent),
    ).toEqual([
      "Desfazer Roubo de cartaCtrl Z",
      "Escudo",
      "Reverso",
      "Captura",
      "Deixar passarEsc",
      "",
    ]);
    await lineFits(canvasElement);
  },
};
export const ThreeDefenses1024x768: Story = fitsAt("1024x768", longest);
export const ThreeDefenses2560x1080: Story = fitsAt("2560x1080", longest);
/** A player left during the countdown: a longer Desfazer than any attack's. */
export const ThreeDefensesPlayerLeft1024x768: Story = fitsAt("1024x768", {
  ...longest,
  leaves: "bia",
});
/** single-screen-control-line, "Defesa com duas cartas diferentes". */
export const TwoDefenses1024x768: Story = fitsAt("1024x768", {
  ...longest,
  hands: { davi: [down("shield"), down("deflect")] },
});

/** The longest names and phrase. */
export const Long: Story = fitsAt("1440x900", { ...longest, long: true });

/** The attack card opens its details, and the moment's keys stop. */
export const AttackDetails: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(region(canvasElement)!).getByRole("button", { name: "Bloqueio" }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "openCardDetails",
      details: { kind: "attack" },
    });
    // Esc only closes the details.
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "closeCardDetails",
    });
    await expect(sent(args.dispatch, "letAttackThrough")).toBe(0);
    await expect(phaseOf(canvasElement)).toBe("reaction");
  },
};

/** A defense opens its own details, by its place in the hand. */
export const DefenseDetails: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(region(canvasElement)!).getByRole("button", { name: "Escudo" }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "openCardDetails",
      details: { kind: "hand", owner: "davi", index: 1 },
    });
  },
};

/** Davi left: the turn is back, and so is Nina's Block. */
export const TargetLeft: Story = {
  args: { setup: { path: "countdown", leaves: "davi" } },
  play: async ({ canvasElement }) => {
    await expect(region(canvasElement)).toBeNull();
    await expect(phaseOf(canvasElement)).toBe("turn");
    await expect(
      within(canvasElement).getAllByRole("button", { name: "Bloqueio" })[0],
    ).toBeVisible();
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
    await click(canvasElement, "Usar Desvio");
    await expect(phaseOf(canvasElement)).toBe("reaction");
    await expect(await answer(canvasElement, "Usar Escudo")).toBeEnabled();
    await expect(button(canvasElement, "Desfazer defesa")).toBeEnabled();
  },
};

/** The menu covers the stage: it goes inert, and the moment's keys stop. */
export const MenuHeld: Story = {
  args: { setup: { path: "countdown", pause: "menu" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(
      canvasElement.querySelector("[inert] [role=region]"),
    ).not.toBeNull();
    await userEvent.keyboard("1{Escape}");
    await expect(sent(args.dispatch, "letAttackThrough")).toBe(0);
    await expect(sent(args.dispatch, "playDefense")).toBe(0);
  },
};

/** Only Continuar and Desfazer under the host's pause. Space resumes, and never starts one. */
const pausedPlay =
  (answer: string): Story["play"] =>
  async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Jogo pausado")).toBeVisible();
    await expectPausedLine(canvasElement);
    await expect(canvas.queryByRole("button", { name: answer })).toBeNull();
    await userEvent.keyboard("1{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.keyboard(" ");
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "setPause",
      reason: "manual",
      paused: false,
    });
    await expect(button(canvasElement, answer)).toBeEnabled();
    await userEvent.keyboard(" ");
    await expect(sent(args.dispatch, "setPause")).toBe(1);
  };

export const Paused: Story = {
  args: { setup: { path: "countdown", pause: "manual" }, dispatch: fn() },
  play: pausedPlay("Usar Desvio"),
};

/** Cancelar stays, greyed out, with its key (decision 133). */
async function cancelOff(canvasElement: HTMLElement) {
  const cancel = button(canvasElement, "Cancelar");
  await expect(cancel).toBeDisabled();
  await expect(cancel).toHaveTextContent("Esc");
  cancel.click();
}

export const PausedPick: Story = {
  args: { setup: { path: "pick", pause: "manual" }, dispatch: fn() },
  play: async (context) => {
    await cancelOff(context.canvasElement);
    await pausedPlay("Mandar para Leo")!(context);
    await expect(button(context.canvasElement, "Cancelar")).toBeEnabled();
  },
};

/** Nina, the attacker, and Rui, who is out, can be picked. No number keys or chips (decision 141). */
export const DeflectPick: Story = {
  args: { setup: { path: "pick" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Clique no jogador")).toBeVisible();
    await expect(
      lineButtons(canvasElement).buttons.map((b) => b.textContent),
    ).toEqual(["Desfazer defesaCtrl Z", ""]);
    await expect(button(canvasElement, "Mandar para Nina")).toBeEnabled();
    await expect(canvas.queryByText("Não pode ser alvo")).toBeNull();
    const rui = button(canvasElement, "Mandar para Rui");
    await expect(rui).not.toHaveAttribute("aria-keyshortcuts");
    await expect(canvas.queryByRole("button", { name: "Desvio" })).toBeNull();
    await userEvent.keyboard("123 ");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.click(rui);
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
    await expect(await answer(canvasElement, "Usar Escudo")).toBeEnabled();
    const duel = within(region(canvasElement)!);
    await expect(duel.getByText("desviou!")).toBeInTheDocument();
    await expect(duel.getByText("Nina")).toBeInTheDocument();
  },
};

/** Cancelar and Esc undo the Deflect: the countdown comes back at 3, not 5. */
const cancelWith = (
  cancel: (canvasElement: HTMLElement) => Promise<unknown>,
): Story => ({
  args: { setup: { path: "countdown", elapsedMs: 2_000 }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await click(canvasElement, "Usar Desvio");
    await expect(phaseOf(canvasElement)).toBe("choosingRedirectTarget");
    await cancel(canvasElement);
    await expect(sent(args.dispatch, "undo")).toBe(1);
    await expect(phaseOf(canvasElement)).toBe("reaction");
    await expect(button(canvasElement, "Usar Desvio")).toBeEnabled();
    await expect(seconds(canvasElement)).toBe("3");
  },
});
export const CancelDeflect: Story = cancelWith((el) => click(el, "Cancelar"));
export const EscCancelsDeflect: Story = cancelWith(() =>
  userEvent.keyboard("{Escape}"),
);

/** Bia left during the pick, so undo would not undo the Deflect. */
export const BystanderLeft: Story = {
  args: { setup: { path: "pick", leaves: "bia" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await cancelOff(canvasElement);
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expect(button(canvasElement, "Mandar para Leo")).toBeEnabled();
    await expect(
      button(canvasElement, "Desfazer saída de jogador"),
    ).toBeEnabled();
  },
};

export const MenuHeldPick: Story = {
  args: { setup: { path: "pick", pause: "menu" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(
      canvasElement.querySelector("[inert] [role=region]"),
    ).not.toBeNull();
    await userEvent.keyboard("1{Escape}");
    await expect(sent(args.dispatch, "undo")).toBe(0);
    await expect(sent(args.dispatch, "chooseRedirectTarget")).toBe(0);
  },
};

/** Seven rows and the longest names and phrase. */
export const LongPick1024x768: Story = fitsAt("1024x768", {
  path: "pick",
  long: true,
});
