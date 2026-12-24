import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { defenses } from "../engine/deck";
import { reduce } from "../engine/reduce";
import { startTimer } from "../engine/timer";
import type { ActionInput, GameState } from "../engine/types";
import { makePlayer, makeRound, makeState, sampleSettings } from "../fixtures";
import { crowd, longRound } from "../fixtures/ui-admin-moments-smaller";
import { stealing, type StealPath } from "../fixtures/wire-card-steal";
import { down, up } from "../fixtures/wire-reaction";
import { t } from "../i18n";
import type { Dispatch } from "../storage/useGame";
import { AdminScreen } from "./admin/AdminScreen";
import { SingleScreen } from "./single/SingleScreen";
import { TvScreen } from "./tv/TvScreen";

// The 5 seconds to cancel a played card, for each picker on each screen.

interface Setup {
  screen: "admin" | "single" | "tv";
  card: "block" | "x-ray" | "banned-letter" | "card-steal";
  /** What is left of the window. */
  leftMs: number;
  /** The turn's clock is stopped. */
  stopped?: "manual" | "menu";
  /** Eight players with long names and full hands, and the longest phrase. */
  eight?: boolean;
  /** Another player leaves during the pick. */
  leaves?: boolean;
  /** Card Steal: how its pick opened. */
  path?: StealPath;
}

function picking(setup: Setup, now: number): GameState {
  const { screen, card, leftMs, stopped, eight, leaves, path } = setup;
  const mode = screen === "single" ? "single" : "split";
  const playedAt = now - 5000 + leftMs;
  const act = (state: GameState, action: ActionInput, at: number) =>
    reduce(state, { ...action, now: at, seed: 1 });

  let state: GameState;
  if (path) state = stealing({ path }, mode, playedAt);
  else {
    const turn = startTimer(
      makeState({
        settings: { ...sampleSettings, screenMode: mode },
        players: eight
          ? crowd(card).map((p) =>
              // No defense, so no countdown
              p.id === "davi" ? { ...p, hand: p.hand.slice(0, 2) } : p,
            )
          : [
              makePlayer("nina", { name: "Nina", score: 8, hand: [up(card)] }),
              makePlayer("davi", {
                name: "Davi",
                hand: [up("block"), up("double")],
              }),
              makePlayer("leo", { name: "Leo", hand: [down("shield")] }),
            ],
        round: makeRound({ ...longRound, startingPlayer: "nina" }),
        turn: { player: "nina" },
        nextId: 10,
      }),
      "turnTimer",
      { kind: "turn", owner: "nina", durationMs: 60_000 },
      playedAt - 20_000,
    );
    state = act(turn, { type: "playCard", player: "nina", card }, playedAt);
    if (card === "card-steal")
      state = act(state, { type: "chooseTarget", target: "davi" }, playedAt);
  }
  if (leaves) state = act(state, { type: "playerLeaves", player: "leo" }, now);
  if (stopped)
    state = {
      ...act(state, { type: "setPause", reason: stopped, paused: true }, now),
      // As useGame keeps it.
      lastAction: state.lastAction,
    };
  return state;
}

function Live({ dispatch, ...setup }: Setup & { dispatch: Dispatch }) {
  const [state] = useState(() => picking(setup, Date.now()));
  if (setup.screen === "tv") return <TvScreen state={state} />;
  const Screen = setup.screen === "admin" ? AdminScreen : SingleScreen;
  return <Screen state={state} dispatch={dispatch} />;
}

const meta = {
  title: "Screens/CancelWindow",
  component: Live,
  parameters: { layout: "fullscreen" },
  args: { screen: "single", card: "block", leftMs: 5000, dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

const pill = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-part="cancel-pill"]')!;
const bar = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-part="cancel-bar"]')!;
const cancels = (root: HTMLElement) =>
  within(root).queryAllByRole("button", { name: "Cancelar" });
const undos = (dispatch: unknown) =>
  (dispatch as ReturnType<typeof fn>).mock.calls.filter(
    ([action]) => (action as ActionInput).type === "undo",
  ).length;
/** Gone from the stage, for the eye and for a screen reader. */
const gone = async (root: HTMLElement) => {
  await waitFor(() => expect(pill(root)).toHaveAttribute("inert"), {
    timeout: 6000,
  });
  await expect(pill(root)).toHaveAttribute("aria-hidden", "true");
  await waitFor(() => expect(getComputedStyle(pill(root)).opacity).toBe("0"));
};

/** Cancels by click and Esc while it runs. After it, neither does, and the seconds stay put. */
const single = (card: Setup["card"]): Story => ({
  args: { screen: "single", card, leftMs: 3500, dispatch: fn() },
  play: async ({ canvasElement: root, args }) => {
    // The control line has no other.
    await expect(cancels(root)).toEqual([pill(root)]);
    const seconds = within(root).getByText("segundos");
    const place = () => {
      const { left, top } = seconds.getBoundingClientRect();
      return [left, top];
    };
    const before = place();
    await userEvent.click(pill(root));
    await expect(undos(args.dispatch)).toBe(1);
    await userEvent.keyboard("{Escape}");
    await expect(undos(args.dispatch)).toBe(2);
    await gone(root);
    await expect(cancels(root)).toHaveLength(0);
    pill(root).click();
    await userEvent.keyboard("{Escape}");
    await expect(undos(args.dispatch)).toBe(2);
    await expect(place()).toEqual(before);
    await expect(
      within(root).getByRole("button", { name: /^Desfazer/ }),
    ).toBeEnabled();
  },
});
export const SingleTarget = single("block");
export const SingleXRay = single("x-ray");
export const SingleBannedLetter = single("banned-letter");
export const SingleSteal = single("card-steal");

/** The bar empties inside Cancelar, which is then disabled. */
const admin = (card: Setup["card"]): Story => ({
  args: { screen: "admin", card, leftMs: 3500, dispatch: fn() },
  play: async ({ canvasElement: root, args }) => {
    const [cancel] = cancels(root);
    await expect(cancel).toContainElement(bar(root));
    await expect(bar(root).getBoundingClientRect().width).toBeLessThan(
      cancel!.clientWidth,
    );
    await userEvent.click(cancel!);
    await expect(undos(args.dispatch)).toBe(1);
    await waitFor(() => expect(cancel).toBeDisabled(), { timeout: 6000 });
    await waitFor(() => expect(getComputedStyle(bar(root)).opacity).toBe("0"));
    cancel!.click();
    await expect(undos(args.dispatch)).toBe(1);
  },
});
export const AdminTarget = admin("block");
export const AdminXRay = admin("x-ray");
export const AdminBannedLetter = admin("banned-letter");
export const AdminSteal = admin("card-steal");

/** The same pill, with nothing to click and no defense named. */
const tv = (card: Setup["card"]): Story => ({
  args: { screen: "tv", card, leftMs: 3500, eight: true },
  play: async ({ canvasElement: root }) => {
    await expect(pill(root)).toBeVisible();
    await expect(pill(root)).toHaveTextContent("Cancelar");
    await expect(within(root).queryByRole("button")).toBeNull();
    for (const id of defenses)
      await expect(
        within(root).queryByLabelText(t(`i18n-cards.${id}.name`)),
      ).toBeNull();
    await gone(root);
  },
});
export const TvTarget = tv("block");
export const TvXRay = tv("x-ray");
export const TvBannedLetter = tv("banned-letter");
export const TvSteal = tv("card-steal");

/** The longest content beside the pill. */
export const SingleEightPlayers: Story = {
  args: { eight: true, card: "card-steal", dispatch: fn() },
  play: async ({ canvasElement: root }) => {
    const word = root.querySelector(
      '[role="region"] [role="group"][aria-label="Palavra"]',
    )!;
    await expect(word.getBoundingClientRect().right).toBeLessThan(
      pill(root).getBoundingClientRect().left,
    );
  },
};

/** The clock is stopped: still there, grey and off. */
export const SinglePaused: Story = {
  args: { card: "x-ray", leftMs: 3000, stopped: "manual", dispatch: fn() },
  play: async ({ canvasElement: root, args }) => {
    await expect(pill(root)).toBeVisible();
    await expect(pill(root)).toBeDisabled();
    await expect(pill(root)).toHaveTextContent("3Cancelar");
    await userEvent.keyboard("{Escape}");
    await expect(undos(args.dispatch)).toBe(0);
  },
};
export const TvPaused: Story = {
  args: { screen: "tv", leftMs: 3000, stopped: "menu" },
  play: async ({ canvasElement: root }) => {
    await expect(pill(root)).toBeVisible();
    await expect(pill(root).querySelectorAll("circle")[1]).toHaveClass(
      "stroke-iron-480",
    );
  },
};
export const AdminPaused: Story = {
  args: { screen: "admin", leftMs: 3000, stopped: "manual", dispatch: fn() },
  play: async ({ canvasElement: root }) => {
    await expect(cancels(root)[0]).toBeDisabled();
    await expect(bar(root)).toBeVisible();
    await expect(bar(root)).toHaveClass("bg-iron-480");
  },
};

/** Leo left: undo would bring him back, not the card, so the window is closed with time still on it. */
export const SinglePlayerLeft: Story = {
  args: { leftMs: 4500, leaves: true, dispatch: fn() },
  play: async ({ canvasElement: root, args }) => {
    await gone(root);
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};
export const TvPlayerLeft: Story = {
  args: { screen: "tv", card: "x-ray", leftMs: 4500, leaves: true },
  play: ({ canvasElement }) => gone(canvasElement),
};
export const AdminPlayerLeft: Story = {
  args: { screen: "admin", leftMs: 4500, leaves: true, dispatch: fn() },
  play: async ({ canvasElement: root }) => {
    await expect(cancels(root)[0]).toBeDisabled();
    await expect(getComputedStyle(bar(root)).opacity).toBe("0");
  },
};

/** After a countdown or a Reverse, Card Steal's pick starts a new window, which grows in. */
const fresh = (screen: "single" | "tv", path: StealPath): Story => ({
  args: { screen, card: "card-steal", path, dispatch: fn() },
  play: async ({ canvasElement: root }) => {
    await expect(pill(root)).toHaveTextContent(/^[45]Cancelar$/);
    await expect(pill(root)).toHaveClass("starting:opacity-0");
  },
});
export const SingleStealAfterCountdown = fresh("single", "letThrough");
export const SingleStealAfterReverse = fresh("single", "reversed");
export const TvStealAfterReverse = fresh("tv", "reversed");
/** Straight from the target pick, the same window goes on, so the pill doesn't move. */
export const SingleStealSameWindow: Story = {
  args: { card: "card-steal", path: "take", dispatch: fn() },
  play: async ({ canvasElement: root }) => {
    await expect(pill(root)).not.toHaveClass("starting:opacity-0");
  },
};
