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
  Player,
  RoundState,
} from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { crowd, longRound } from "../../../fixtures/ui-admin-moments-smaller";
import type { Dispatch } from "../../../storage/useGame";
import { undoAria } from "../../undo";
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
  /** Instead of the five above. */
  players?: Player[];
  /** What is left of the turn's 60 s. 38 s, as in the design frame. */
  leftMs?: number;
  /** A pause added after the play. */
  pause?: PauseReason;
  /** Applied last. */
  after?: Partial<GameState>;
}

/** Nina plays X-Ray on her turn. */
function picking(setup: Setup, now: number): GameState {
  const turn = startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode: "split" },
      players: setup.players ?? players,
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
      turn: { player: "nina" },
      effects: [curse(1, "leo"), curse(2, "nina")],
      nextId: 10,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 60_000 + (setup.leftMs ?? 38_000),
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
  title: "Screens/Admin/Position",
  component: Live,
  parameters: { layout: "fullscreen", viewport },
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
const ringArc = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("timer").querySelectorAll("circle")[2];
const cancelButton = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("button", { name: "Cancelar" });

/** host-panel-x-ray-position: the top word is the picker. No keys but Desfazer's. */
export const Choosing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Raio-X: qual posição?")).toBeVisible();
    await expect(canvas.getByText("Carta de Nina")).toBeVisible();
    await expect(
      canvas
        .getAllByRole("button", { name: /^Posição/ })
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Posição 2", "Posição 3", "Posição 5", "Posição 7"]);
    await expect(cancelButton(canvasElement)).toBeEnabled();
    await expect(
      [...canvasElement.querySelectorAll("[aria-keyshortcuts]")].map((el) =>
        el.getAttribute("aria-keyshortcuts"),
      ),
    ).toEqual([undoAria]);
  },
};

/** A pause carried in from the single screen: grey word, no Cancelar, Continuar resumes. */
export const Paused: Story = {
  args: { setup: { pause: "manual" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: /^Posição/ })).toBeNull();
    await expect(cancelButton(canvasElement)).toBeDisabled();
    // The admin binds no Space here.
    await userEvent.keyboard(" ");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expect(
      canvas.getByRole("button", { name: "Continuar" }),
    ).toBeVisible();
  },
};

/** Held by the menu, which Continuar can't clear: nothing to click but Desfazer. */
export const MenuHeld: Story = {
  args: { setup: { pause: "menu" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: /^Posição/ })).toBeNull();
    await expect(
      canvas.queryByRole("button", { name: "Continuar" }),
    ).toBeNull();
    await expect(cancelButton(canvasElement)).toBeDisabled();
    cancelButton(canvasElement).click();
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};

/** Continuar gives the tiles back. */
export const Resumes: Story = {
  args: { setup: { pause: "manual" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Continuar" }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "setPause",
      reason: "manual",
      paused: false,
    });
    await expect(tile(canvasElement, 2)).toBeVisible();
  },
};

/** The first R shows both: Nina gets 2 points and the turn's center is back. */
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
    await expect(
      canvas.getAllByRole("img", { name: "R, na mesa" }),
    ).toHaveLength(2);
    await expect(canvas.getByText("19")).toBeVisible();
    await expect(canvas.queryByText("Raio-X: qual posição?")).toBeNull();
    await expect(canvas.getByRole("button", { name: "Acertou" })).toBeVisible();
  },
};

/** Decision 110: Cancelar undoes the play. Click only: Escape sends nothing. */
export const Cancel: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.click(cancelButton(canvasElement));
    await expect(sent(args.dispatch, "undo")).toBe(1);
  },
};

/** Something else was done while picking, so undo would not undo the play. */
export const NoCancelAfterOtherAction: Story = {
  args: {
    setup: { after: { lastAction: { type: "playerLeaves", player: "rui" } } },
  },
  play: async ({ canvasElement }) => {
    await expect(cancelButton(canvasElement)).toBeDisabled();
  },
};

/** Decision 111: the cards in the player rows don't open during the pick. */
export const NoDetailsDuringPick: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole("group", { name: "Dobro" }),
    );
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};

/** Outside the pick, a card in a player row opens its details. */
export const RowCardOpensDetails: Story = {
  args: { setup: { after: { phase: { kind: "turn" } } }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Dobro" }),
    );
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "openCardDetails",
      details: { kind: "hand", owner: "bia", index: 1 },
    });
    // It rises in.
    await waitFor(() =>
      expect(
        within(canvasElement).getByRole("heading", { name: "Dobro na TV" }),
      ).toBeVisible(),
    );
  },
};

/** A tile lifts 6 px, with nothing over it. */
export const LiftNotClipped: Story = {
  play: async ({ canvasElement }) => {
    const button = tile(canvasElement, 2);
    const body = button.firstElementChild as HTMLElement;
    for (let i = 0; i < 40 && document.activeElement !== button; i++)
      await userEvent.tab();
    await expect(button).toHaveFocus();
    await expect(button).toHaveClass("group/pick");
    await expect(body).toHaveClass(
      "group-focus-visible/pick:z-10",
      "group-focus-visible/pick:-translate-y-1.5",
    );
    // Lifted by hand: an unfocused window, as a test run's, draws no focus styles.
    body.style.translate = "0 -6px";
    body.style.zIndex = "10";
    const { left, width, top } = body.getBoundingClientRect();
    await expect(body).toContainElement(
      document.elementFromPoint(left + width / 2, top + 1) as HTMLElement,
    );
  },
};

/** The top word on two rows, as in the turn. */
export const LongPhrase: Story = {
  args: { setup: { round: phrase }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    // The M of "mão", on the second row.
    await expect(
      tile(canvasElement, 20).getBoundingClientRect().top,
    ).toBeGreaterThan(tile(canvasElement, 1).getBoundingClientRect().bottom);
    await userEvent.click(tile(canvasElement, 20));
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "choosePosition",
      position: 24,
    });
  },
};

/** Red from 15 s on, as in the turn. */
export const LastFifteenSeconds: Story = {
  args: { setup: { leftMs: 15_000 } },
  play: async ({ canvasElement }) => {
    await expect(ringArc(canvasElement)).toHaveClass("stroke-wrong-375");
  },
};

/** Still gold at 16 s. */
export const SixteenSeconds: Story = {
  // One second to look before 15.
  args: { setup: { leftMs: 16_900 } },
  play: async ({ canvasElement }) => {
    await expect(ringArc(canvasElement)).toHaveClass("stroke-gold-260");
  },
};

/** The longest content in a window of this size. */
const pageAt = (size: Parameters<typeof at>[0]): Story => ({
  args: { setup: { players: crowd("x-ray"), round: longRound } },
  globals: at(size),
  play: ({ canvasElement }) => expectPage(canvasElement),
});

export const Page1024x768: Story = pageAt("1024x768");
export const Page1440x900: Story = pageAt("1440x900");
export const Page960x600: Story = pageAt("960x600");
