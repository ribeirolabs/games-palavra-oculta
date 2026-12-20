import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type {
  ActionInput,
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  PauseReason,
  RoundState,
} from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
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
const curse = (id: number, on: string): ActiveEffect => ({
  id,
  card: "curse",
  from: "davi",
  on,
  sinceRound: 1,
  spent: false,
});

const players = [
  makePlayer("bia", {
    name: "Bia",
    score: 14,
    hand: [down("shield"), up("double")],
  }),
  makePlayer("leo", { name: "Leo", score: 9, hand: [up("card-steal")] }),
  makePlayer("nina", {
    name: "Nina",
    score: 17,
    roundPoints: 4,
    streak: 1,
    hand: [up("block"), up("x-ray"), down("reverse")],
  }),
  makePlayer("davi", {
    name: "Davi",
    score: 6,
    hand: [down("shield"), up("cut-in")],
  }),
  makePlayer("rui", {
    name: "Rui",
    score: 12,
    hand: [up("x-ray"), up("curse"), down("shield")],
    out: true,
  }),
];

interface Setup {
  /** Over "aeroporto" with A, O and T shown and the star on T. */
  round?: Partial<RoundState>;
  /** A pause added after the play. */
  pause?: PauseReason;
  /** Applied last. */
  after?: Partial<GameState>;
}

/** Nina plays X-Ray with 38 s left, as in the design frame. */
function picking(setup: Setup, now: number): GameState {
  const turn = startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode: "single" },
      players,
      round: makeRound({
        word: "aeroporto",
        category: "places",
        revealed: [0, 3, 5, 7, 8],
        called: ["A", "O", "T", "M", "N", "S"],
        removed: ["U"],
        prizePosition: 7,
        startingPlayer: "bia",
        ...setup.round,
      }),
      roundNumber: 3,
      turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
      effects: [curse(1, "leo"), curse(2, "nina")],
      nextId: 10,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 22_000,
  );
  const played = reduce(turn, {
    type: "playCard",
    player: "nina",
    card: "x-ray",
    now,
    seed: 1,
  });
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

/** "mais vale um pássaro na mão", with the star on the E, the 8th letter. */
const phrase: Partial<RoundState> = {
  word: "mais vale um pássaro na mão",
  category: "expressions",
  revealed: [1, 2, 6, 14, 17, 19, 22, 25, 26],
  called: ["A", "I", "O", "B", "C", "D"],
  prizePosition: 8,
};

/** Keeps the game in story state; `undo` only reaches the spy, as reduce ignores it. */
function Live({ setup, dispatch }: { setup: Setup; dispatch: Dispatch }) {
  const [state, setState] = useState(() => picking(setup, Date.now()));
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
  title: "Screens/Single/Position",
  component: Live,
  parameters: { layout: "fullscreen" },
  args: { setup: {}, dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

const phaseOf = (canvasElement: HTMLElement) =>
  canvasElement.querySelector("main")?.dataset.phase;
const sent = (dispatch: unknown, type: ActionInput["type"]) =>
  (dispatch as ReturnType<typeof fn>).mock.calls.filter(
    ([action]) => (action as ActionInput).type === type,
  ).length;
const tile = (canvasElement: HTMLElement, n: number) =>
  within(canvasElement).getByRole("button", {
    name: new RegExp(`^Posição ${n}(\\.|$)`),
  });
/** The stage's own tile, hidden until anim-letter has turned it over. */
const shown = (canvasElement: HTMLElement, name: string) =>
  waitFor(
    () =>
      expect(within(canvasElement).getByRole("img", { name })).toBeVisible(),
    { timeout: 5000 },
  );

/** single-screen-x-ray-position: gold tabs on E, R, P and R. */
export const Choosing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Escolha uma posição")).toBeVisible();
    await expect(canvas.getByText("Clique numa letra escondida")).toBeVisible();
    await expect(
      canvas
        .getAllByRole("button", { name: /^Posição/ })
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Posição 2", "Posição 3", "Posição 5", "Posição 7"]);
    await expect(
      canvas.getByRole("button", { name: /Cancelar/ }),
    ).toHaveAttribute("aria-keyshortcuts", "Escape");
  },
};

/** single-screen-x-ray-position-wrapped: two rows, and the star tile's own hint. */
export const Wrapped: Story = {
  args: { setup: { round: phrase } },
  play: async ({ canvasElement }) => {
    await userEvent.hover(tile(canvasElement, 8));
    await expect(
      within(canvasElement).getByText(
        "Se revelar a estrela, a carta dela se perde",
      ),
    ).toBeVisible();
  },
};

/** single-screen-x-ray-position-paused: grey tiles, nothing to pick, only Continuar and Desfazer. */
export const Paused: Story = {
  args: { setup: { pause: "manual" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Jogo pausado")).toBeVisible();
    await expect(canvas.queryByRole("button", { name: /^Posição/ })).toBeNull();
    await expect(canvas.queryByRole("button", { name: /Cancelar/ })).toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect(sent(args.dispatch, "undo")).toBe(0);
    await expect(
      canvas.getByRole("button", { name: /Continuar/ }),
    ).toHaveAttribute("aria-keyshortcuts", "Space");
    await expect(
      canvas.getByRole("button", { name: "Desfazer Raio-X" }),
    ).toBeEnabled();
  },
};

/** The first R shows both: Nina gets 2 points and goes on with her turn. */
export const RevealsChosen: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(tile(canvasElement, 3));
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "choosePosition",
      position: 2,
    });
    await expect(phaseOf(canvasElement)).toBe("turn");
    for (const n of [3, 7]) await shown(canvasElement, `Posição ${n}: R`);
    await expect(await canvas.findByText("19")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /Passar a vez/ }),
    ).toBeVisible();
  },
};

/** E appears once, so it scores nothing. */
export const SingleLetterScoresNothing: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(tile(canvasElement, 2));
    await shown(canvasElement, "Posição 2: E");
    await expect(canvas.getByText("17")).toBeVisible();
    await expect(
      canvas.getByRole("img", { name: "Pontos desta vez: +4" }),
    ).toBeVisible();
  },
};

/** The last hidden letter ends the round. */
export const FinishesWord: Story = {
  args: {
    setup: { round: { revealed: [0, 1, 2, 3, 5, 6, 7, 8] } },
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(tile(canvasElement, 5));
    await expect(phaseOf(canvasElement)).toBe("roundEnd");
  },
};

/** Decision 110: Cancelar and Escape both undo the play. */
export const Cancel: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: /Cancelar/ }),
    );
    await expect(sent(args.dispatch, "undo")).toBe(1);
    await userEvent.keyboard("{Escape}");
    await expect(sent(args.dispatch, "undo")).toBe(2);
  },
};

/** Desfazer is last in the line, after Cancelar. The click and both keys each undo once. */
export const Undo: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole("button", {
      name: "Desfazer Raio-X",
    });
    await expect(button.previousElementSibling).toHaveAccessibleName(
      "Cancelar",
    );
    await expect(button.nextElementSibling).toHaveAccessibleName(
      "Menu da partida",
    );
    await userEvent.click(button);
    await expect(sent(args.dispatch, "undo")).toBe(1);
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(sent(args.dispatch, "undo")).toBe(2);
    await userEvent.keyboard("{Meta>}z{/Meta}");
    await expect(sent(args.dispatch, "undo")).toBe(3);
  },
};

/** The star's hint, the longest text, in a small window: Desfazer shortens before the hint is cut. */
export const UndoBesideTheStarHint: Story = {
  globals: { viewport: { value: "1024x768", isRotated: false } },
  args: { setup: { round: phrase } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.hover(tile(canvasElement, 8));
    const button = await canvas.findByRole("button", { name: "Desfazer" });
    await expect(button).toBeEnabled();
    const menu = canvas.getByRole("button", { name: "Menu da partida" });
    await expect(menu.getBoundingClientRect().right).toBeLessThanOrEqual(
      window.innerWidth,
    );
  },
};

/** Something else was done while picking, so undo would not undo the play. */
export const NoCancelAfterOtherAction: Story = {
  args: {
    setup: {
      after: { lastAction: { type: "playerLeaves", player: "rui" } },
    },
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    await expect(
      within(canvasElement).queryByRole("button", { name: /Cancelar/ }),
    ).toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};

/** Decision 127: Space resumes a manual pause, but never starts one during the pick. */
export const SpaceResumesOnly: Story = {
  args: { setup: { pause: "manual" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.keyboard(" ");
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "setPause",
      reason: "manual",
      paused: false,
    });
    await expect(tile(canvasElement, 2)).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /Cancelar/ }),
    ).toBeVisible();
    await userEvent.keyboard(" ");
    await expect(sent(args.dispatch, "setPause")).toBe(1);
    await expect(canvas.queryByText("Jogo pausado")).toBeNull();
  },
};

/** The menu covers the stage: it goes inert with its tiles grey, Space does nothing and Escape only closes the menu. */
export const MenuOpen: Story = {
  args: { setup: { pause: "menu" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(
      canvasElement.querySelector("[inert] [aria-label='Palavra']"),
    ).not.toBeNull();
    // Dimmed: the hidden tiles are no longer buttons, even inert ones.
    await expect(
      canvasElement.querySelector("button[aria-label^='Posição']"),
    ).toBeNull();
    // The menu's focused button would take Space itself.
    (document.activeElement as HTMLElement).blur();
    await userEvent.keyboard(" ");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    await expect(sent(args.dispatch, "undo")).toBe(0);
  },
};

/** A word with no star: no tile shows the star's hint. */
export const NoStar: Story = {
  args: { setup: { round: { prizePosition: null } } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const n of [2, 3, 5, 7]) {
      await userEvent.hover(tile(canvasElement, n));
      await expect(
        canvas.getByText("Clique numa letra escondida"),
      ).toBeVisible();
    }
  },
};
