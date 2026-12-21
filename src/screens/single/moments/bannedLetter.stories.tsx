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
import { expectPausedLine } from "../../../fixtures/ui-single-paused";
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
      settings: { ...sampleSettings, screenMode: "single" },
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

/** Two rows on the stage. */
const phrase: Partial<RoundState> = {
  word: "quem não tem cão caça com gato",
  category: "expressions",
  revealed: [6, 7, 9, 14, 15, 18, 20, 23, 27, 28, 29],
  called: ["A", "O", "T", "S"],
  prizePosition: 2,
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
  title: "Screens/Single/BannedLetter",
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
/** The ban's scene, which repeats the pick for a moment, is over. */
const banned = (canvasElement: HTMLElement) =>
  waitFor(
    () =>
      expect(canvasElement.querySelector('[data-part="ban-copy"]')).toBeNull(),
    { timeout: 15_000 },
  );
const sign = (canvasElement: HTMLElement, letter: string) =>
  within(canvasElement).getByRole("img", { name: `${letter}: proibida` });

/** single-screen-banned-letter: used letters are dark, and U is banned by Bia. */
export const Choosing: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("usa Letra proibida")).toBeVisible();
    await expect(canvas.getByText("Qual letra?")).toBeVisible();
    await expect(canvas.getByText("Escolha uma letra")).toBeVisible();
    await expect(canvas.getByText("Clique na letra ou digite")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /Cancelar/ }),
    ).toHaveAttribute("aria-keyshortcuts", "Escape");
    await expect(free(canvasElement)).toBe("BCDEFGHIJKLPQRVWXYZ");
  },
};

/** The ban is in, and it's still Nina's turn (decision 117). */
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
    await banned(canvasElement);
    await expect(canvas.queryByText("Qual letra?")).toBeNull();
    await expect(sign(canvasElement, "B")).toBeVisible();
    // Nina's hand is still the one in the footer.
    await expect(
      within(canvas.getByRole("group", { name: "Cartas da vez" })).getByRole(
        "button",
        { name: "Bloqueio" },
      ),
    ).toBeVisible();
  },
};

/** A letter key bans it too. */
export const Typed: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement }) => {
    await userEvent.keyboard("f");
    await expect(phaseOf(canvasElement)).toBe("turn");
    await banned(canvasElement);
    await expect(sign(canvasElement, "F")).toBeVisible();
  },
};

/** Called, banned (decision 118) and removed letters can't be picked, by click or key. */
export const RemovedLetter: Story = {
  args: { setup: { round: { removed: ["K"] } }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(free(canvasElement)).toBe("BCDEFGHIJLPQRVWXYZ");
    await userEvent.keyboard("kuam");
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};

/** Decision 113: at zero nothing happens by itself. Nina still bans B, then passes, and Davi can't call it. */
export const TimeUp: Story = {
  args: { setup: { leftMs: -1000 }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(sent(args.dispatch, "timerExpired")).toBe(1));
    await expect(phaseOf(canvasElement)).toBe("choosingLetter");
    await expect(
      canvas.getByText("segundos").previousElementSibling,
    ).toHaveTextContent(/^0$/);
    // The cancel window ends with the turn's time.
    await expect(canvas.queryByRole("button", { name: /Cancelar/ })).toBeNull();
    await userEvent.click(ban(canvasElement, "B"));
    await expect(phaseOf(canvasElement)).toBe("turn");
    await banned(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /Passar a vez/ }));
    await expect(
      within(canvas.getByRole("group", { name: "Cartas da vez" })).getByRole(
        "button",
        { name: "Fura-fila" },
      ),
    ).toBeVisible();
    await expect(sign(canvasElement, "B")).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Pedir a letra B" }),
    ).toBeNull();
    await expect(
      canvas.getByRole("button", { name: "Pedir a letra C" }),
    ).toBeVisible();
    await userEvent.keyboard("b");
    await expect(sent(args.dispatch, "callLetter")).toBe(0);
  },
};

/** single-screen-banned-letter-paused: grey letters, nothing to pick, only Continuar and Desfazer. */
export const Paused: Story = {
  args: { setup: { pause: "manual" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Jogo pausado")).toBeVisible();
    await expect(canvas.getByText("segundos · parado")).toBeVisible();
    await expect(free(canvasElement)).toBe("");
    await expect(
      canvas.getByRole("button", { name: /Cancelar/ }),
    ).toBeDisabled();
    await userEvent.keyboard("b{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await expectPausedLine(canvasElement);
    await expect(
      canvas.getByRole("button", { name: "Desfazer Letra proibida" }),
    ).toBeEnabled();
  },
};

/** Decision 127: Space resumes a manual pause, but never starts one. */
export const SpaceResumesOnly: Story = {
  args: { setup: { pause: "manual" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Jogo pausado")).toBeVisible();
    await userEvent.keyboard(" ");
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "setPause",
      reason: "manual",
      paused: false,
    });
    await expect(ban(canvasElement, "B")).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /Cancelar/ }),
    ).toBeVisible();
    await userEvent.keyboard(" ");
    await expect(sent(args.dispatch, "setPause")).toBe(1);
    await expect(canvas.queryByText("Jogo pausado")).toBeNull();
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

/** Desfazer is last in the line, which has no Cancelar. The click and both keys each undo once, and never ban the Z. */
export const Undo: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole("button", {
      name: "Desfazer Letra proibida",
    });
    await expect(
      within(button.parentElement!).queryByRole("button", {
        name: "Cancelar",
      }),
    ).toBeNull();
    await expect(button.nextElementSibling).toHaveAccessibleName(
      "Menu da partida",
    );
    await userEvent.click(button);
    await expect(sent(args.dispatch, "undo")).toBe(1);
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(sent(args.dispatch, "undo")).toBe(2);
    await userEvent.keyboard("{Meta>}z{/Meta}");
    await expect(sent(args.dispatch, "undo")).toBe(3);
    await expect(sent(args.dispatch, "chooseLetter")).toBe(0);
  },
};

/** Something else was done while picking, so undo would not undo the play. */
export const NoCancelAfterOtherAction: Story = {
  args: {
    setup: {
      after: { lastAction: { type: "setScreenMode", mode: "single" } },
    },
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    await expect(
      within(canvasElement).queryByRole("button", { name: /Cancelar/ }),
    ).toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    // The mode is not a step of the game, so Desfazer names nothing.
    await expect(
      within(canvasElement).getByRole("button", { name: "Desfazer" }),
    ).toBeEnabled();
  },
};

/** The menu covers the stage: it goes inert, and letters, Space and Escape don't reach the pick. */
export const MenuOpen: Story = {
  args: { setup: { pause: "menu" }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(
      canvasElement.querySelector("[inert] [aria-label='Letras']"),
    ).not.toBeNull();
    // The menu sits over the paused frame: no letter keeps the open pick's look.
    await expect(
      canvasElement.querySelector('[class*="brightness-45"]'),
    ).toBeNull();
    await expect(
      canvasElement.querySelector('[class*="grayscale"]'),
    ).not.toBeNull();
    // The menu's focused button would take Space itself.
    (document.activeElement as HTMLElement).blur();
    await userEvent.keyboard("b ");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.keyboard("{Escape}");
    await expect(sent(args.dispatch, "undo")).toBe(0);
  },
};

export const EightPlayers: Story = { args: { setup: { players: eight } } };

/** The word wraps to two rows above the veil. */
export const LongPhrase: Story = { args: { setup: { round: phrase } } };

/** Taller than 16:9: the copy sits exactly over the footer's own alphabet, and takes the pointer. */
export const TallStage: Story = {
  globals: { viewport: { value: "1440x1080", isRotated: false } },
  play: async ({ canvasElement }) => {
    const [own, copy] = within(canvasElement).getAllByRole("group", {
      name: "Letras",
    });
    await expect(copy!.getBoundingClientRect().toJSON()).toEqual(
      own!.getBoundingClientRect().toJSON(),
    );
    const button = ban(canvasElement, "B");
    const { x, y, width, height } = button.getBoundingClientRect();
    await expect(
      button.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
    ).toBe(true);
  },
};
