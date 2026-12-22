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
    hand: [up("block"), up("banned-letter"), down("shield")],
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
  /** Over "aeroporto" with A, O and T shown, the star on T and U banned by Bia. */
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

/** Nina plays Banned Letter on her turn. */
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
        banned: [{ letter: "U", by: "bia" }],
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
    card: "banned-letter",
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

const eight = [
  ...players.slice(0, 4),
  makePlayer("caio", { name: "Caio", score: 8, hand: [up("double")] }),
  makePlayer("lia", { name: "Lia", score: 11, hand: [down("shield")] }),
  makePlayer("guilherme", { name: "Guilherme", score: 3 }),
  makePlayer("rui", { name: "Rui", score: 12, out: true }),
];

/** Keeps the game in story state; `undo` only reaches the spy, as reduce ignores it. */
function Live({ setup, dispatch }: { setup: Setup; dispatch: Dispatch }) {
  const [state, setState] = useState(() => picking(setup, Date.now()));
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
  title: "Screens/Admin/BannedLetter",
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
const ban = (canvasElement: HTMLElement, letter: string) =>
  within(canvasElement).getByRole("button", {
    name: `Proibir a letra ${letter}`,
  });
/** The letters that can be picked, in order. */
const free = (canvasElement: HTMLElement) =>
  within(canvasElement)
    .queryAllByRole("button", { name: /^Proibir a letra/ })
    .map((b) => b.getAttribute("aria-label")!.at(-1))
    .join("");
const ringArc = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("timer").querySelectorAll("circle")[2];
const cancelButton = (canvasElement: HTMLElement) =>
  within(canvasElement).getByRole("button", { name: "Cancelar" });

/** host-panel-banned-letter: used letters are dark, and U is banned by Bia. No keys but Desfazer's. */
export const Choosing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Letra proibida: qual letra?")).toBeVisible();
    await expect(canvas.getByText("Clique numa letra livre")).toBeVisible();
    await expect(canvas.getByText("Carta de Nina")).toBeVisible();
    await expect(
      canvas.getByText("Ninguém pede a letra por uma volta"),
    ).toBeVisible();
    await expect(free(canvasElement)).toBe("BCDEFGHIJKLPQRVWXYZ");
    await expect(cancelButton(canvasElement)).toBeEnabled();
    const keyed = [...canvasElement.querySelectorAll("[aria-keyshortcuts]")];
    await expect(
      keyed.map((el) => el.getAttribute("aria-keyshortcuts")),
    ).toEqual([undoAria]);
    await expect(keyed[0]).toHaveTextContent(/Desfazer\s*·\s*Letra proibida/);
  },
};

/** The ban is in, and Nina's turn goes on (decision 117). */
export const Bans: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.click(ban(canvasElement, "B"));
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "chooseLetter",
      letter: "B",
    });
    await expect(phaseOf(canvasElement)).toBe("turn");
    await expect(canvas.getByText("Vez de")).toHaveTextContent(/^Vez de Nina$/);
    await expect(
      canvas.getByRole("img", { name: "B: proibida" }),
    ).toBeVisible();
    await expect(canvas.queryByRole("button", { name: "Letra B" })).toBeNull();
    await expect(canvas.getByRole("button", { name: "Letra C" })).toBeVisible();
  },
};

/** Typed letters are a later task, wire-admin-shortcuts. */
export const NoTyping: Story = {
  args: { dispatch: fn() },
  play: async ({ args }) => {
    await userEvent.keyboard("b");
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};

/** Decision 113: at zero nothing happens by itself, and the host still bans. */
export const TimeUp: Story = {
  args: { setup: { leftMs: -1000 }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await waitFor(() => expect(sent(args.dispatch, "timerExpired")).toBe(1));
    await expect(phaseOf(canvasElement)).toBe("choosingLetter");
    await expect(within(canvasElement).getByRole("timer")).toHaveTextContent(
      /^0$/,
    );
    // The cancel window ends with the turn's time.
    await expect(cancelButton(canvasElement)).toBeDisabled();
    await userEvent.click(ban(canvasElement, "B"));
    await expect(phaseOf(canvasElement)).toBe("turn");
    await expect(
      within(canvasElement).getByRole("img", { name: "B: proibida" }),
    ).toBeVisible();
  },
};

/** A pause carried in from the single screen: grey letters, no Cancelar, Continuar resumes. */
export const Paused: Story = {
  args: { setup: { pause: "manual" }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    await expect(free(canvasElement)).toBe("");
    await expect(cancelButton(canvasElement)).toBeDisabled();
    await expect(
      within(canvasElement).getByRole("button", { name: "Continuar" }),
    ).toBeVisible();
  },
};

/** Continuar gives the letters and Cancelar back. */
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
    await expect(ban(canvasElement, "B")).toBeVisible();
    await expect(cancelButton(canvasElement)).toBeEnabled();
  },
};

/** Held by the menu, which Continuar can't clear. */
export const MenuHeld: Story = {
  args: { setup: { pause: "menu" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(free(canvasElement)).toBe("");
    await expect(cancelButton(canvasElement)).toBeDisabled();
    cancelButton(canvasElement).click();
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expect(
      within(canvasElement).queryByRole("button", { name: "Continuar" }),
    ).toBeNull();
  },
};

/** A card opened from a player row takes the center until it closes. */
export const DetailsOpen: Story = {
  args: { setup: { after: { cardDetails: { owner: "bia", index: 0 } } } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // It rises in.
    await waitFor(() =>
      expect(
        canvas.getByRole("heading", { name: "Defesa na TV" }),
      ).toBeVisible(),
    );
    await expect(canvas.queryByText("Letra proibida: qual letra?")).toBeNull();
    await expect(free(canvasElement)).toBe("");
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

export const EightPlayers: Story = { args: { setup: { players: eight } } };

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
  args: {
    setup: {
      players: crowd("banned-letter"),
      round: longRound,
    },
  },
  globals: at(size),
  play: ({ canvasElement }) => expectPage(canvasElement),
});

export const Page1024x768: Story = pageAt("1024x768");
export const Page1440x900: Story = pageAt("1440x900");
export const Page960x600: Story = pageAt("960x600");
