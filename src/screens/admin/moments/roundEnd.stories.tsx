import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import type {
  ActionInput,
  CardId,
  GameState,
  HeldCard,
  PauseReason,
  RoundEnd,
} from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import {
  crowd,
  longNames,
  longRound,
} from "../../../fixtures/ui-admin-moments-smaller";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import { AdminScreen } from "../AdminScreen";
import { at, expectPage, viewport } from "../pageCheck";

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const full = [up("block"), up("x-ray"), up("double")];

const players = [
  makePlayer("bia", { name: "Bia", score: 14, hand: [up("double")] }),
  makePlayer("leo", { name: "Leo", score: 9 }),
  makePlayer("nina", { name: "Nina", score: 25, roundPoints: 8 }),
  makePlayer("davi", { name: "Davi", score: 6, hand: full }),
];

const settings = { ...sampleSettings, screenMode: "split" } as const;
/** Round 3 is the last one. */
const lastRound = {
  settings: { ...settings, gameEnd: { kind: "rounds", rounds: 3 } },
} satisfies Partial<GameState>;

/** Round 3 just ended; Davi is last. */
function ended(end: RoundEnd, state?: Partial<GameState>): GameState {
  return makeState({
    settings,
    phase: { kind: "roundEnd", end },
    players,
    round: makeRound({
      word: "aeroporto",
      category: "places",
      revealed: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      prizePosition: 7,
      startingPlayer: "bia",
    }),
    roundNumber: 3,
    turn: null,
    nextId: 100,
    ...state,
  });
}

const guessed: RoundEnd = { kind: "guessed", by: "nina" };
const completed: RoundEnd = { kind: "completed", by: "bia" };

/** A card that came during the round still waits for Davi's choice. */
const waiting: Partial<GameState> = {
  pendingCards: [{ id: 7, player: "davi", card: "toll", source: "streak" }],
  pauseReasons: ["incomingCard"],
};

/** Every action goes through the engine, with the same draw on every run. */
function Live({ start, dispatch }: { start: GameState; dispatch: Dispatch }) {
  const [state, setState] = useState(start);
  return (
    <AdminScreen
      state={state}
      dispatch={(action) => {
        dispatch(action);
        setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }));
      }}
    />
  );
}

const meta = {
  title: "Screens/Admin/RoundEnd",
  component: Live,
  parameters: { layout: "fullscreen", viewport },
  args: { start: ended(guessed), dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;
type Play = NonNullable<Story["play"]>;

const next: ActionInput = { type: "nextRound" };
const nextName = t("screen-single.nextRound");
const podiumName = t("screen-single.toPodium");
const lastPlace = "Davi está em último e ganha uma carta";

const button = (canvasElement: HTMLElement, name: string) =>
  within(canvasElement).getByRole("button", { name });
const noButton = (canvasElement: HTMLElement) =>
  expect(
    within(canvasElement).queryByRole("button", { name: nextName }) ??
      within(canvasElement).queryByRole("button", { name: podiumName }),
  ).toBeNull();

/** The title, the only line under it (`null` for none) and the button. */
const shows =
  (title: string, subtitle: string | null, name = nextName): Play =>
  async ({ canvasElement }) => {
    const heading = within(canvasElement).getByRole("heading", { name: title });
    await expect(heading).toBeVisible();
    await expect(heading.nextElementSibling?.textContent ?? null).toBe(
      subtitle,
    );
    await expect(button(canvasElement, name)).toBeEnabled();
  };

/** host-panel-round-end. No keys: Enter and Space send nothing. */
export const Guessed: Story = {
  args: { dispatch: fn() },
  play: async (context) => {
    await shows("Nina acertou a palavra!", lastPlace)(context);
    await userEvent.keyboard("{Enter} ");
    await expect(context.args.dispatch).not.toHaveBeenCalled();
    const gold = button(context.canvasElement, nextName);
    await expect(gold).toHaveTextContent(new RegExp(`^${nextName}$`));
    await expect(gold).not.toHaveAttribute("aria-keyshortcuts");
  },
};

/** The last-place line wins over the detail. */
export const Completed: Story = {
  args: { start: ended(completed) },
  play: shows("Palavra completa!", lastPlace),
};

export const CompletedLastRound: Story = {
  args: { start: ended(completed, lastRound) },
  play: shows(
    "Palavra completa!",
    "Bia achou a última letra. Desta vez, sem bônus",
    podiumName,
  ),
};

/** Who found the last letter has left the game. */
export const CompletedLastRoundNoName: Story = {
  args: { start: ended({ kind: "completed" }, lastRound) },
  play: shows("Palavra completa!", "Desta vez, sem bônus", podiumName),
};

/** Every score equal: no last place. */
export const Nobody: Story = {
  args: {
    start: ended(
      { kind: "nobody" },
      { players: players.map((p) => ({ ...p, score: 3, out: true })) },
    ),
  },
  play: shows(
    "Ninguém acertou",
    "Todos ficaram de fora. Os pontos das letras continuam valendo",
  ),
};

export const GuessedGuesserLeft: Story = {
  args: { start: ended({ kind: "guessed", by: "gone" }) },
  play: shows("Acertaram a palavra!", lastPlace),
};

export const GuessedLastRound: Story = {
  args: { start: ended(guessed, lastRound) },
  play: shows("Nina acertou a palavra!", null, podiumName),
};

const LONG = "Maria Eduarda Albuquerque";
const eight = [LONG, "Bia", "Nina", "Davi", "Rui", "Leo", "Caio", "Lia"].map(
  (name) =>
    makePlayer(name.toLowerCase().replace(/\s.*/, ""), {
      name,
      score: name === "Nina" ? 9 : 2,
    }),
);

/** Seven tied for last, a long name and a long phrase: the text wraps, nothing is cut. */
export const LastPlaceTie: Story = {
  args: {
    start: ended(
      { kind: "guessed", by: "maria" },
      {
        players: eight,
        round: makeRound({
          word: "quem não tem cão caça com gato",
          category: "expressions",
        }),
      },
    ),
  },
  play: async ({ canvasElement }) => {
    const heading = within(canvasElement).getByRole("heading", {
      name: `${LONG} acertou a palavra!`,
    });
    const line = heading.nextElementSibling as HTMLElement;
    await expect(line).toHaveTextContent(/ganham uma carta cada$/);
    for (const el of [heading, line])
      await expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth);
    await expectPage(canvasElement);
  },
};
export const LastPlaceTie1024x768: Story = {
  ...LastPlaceTie,
  globals: at("1024x768"),
};
export const LastPlaceTie1440x900: Story = {
  ...LastPlaceTie,
  globals: at("1440x900"),
};
export const LastPlaceTie960x600: Story = {
  ...LastPlaceTie,
  globals: at("960x600"),
};

/** Only the guesser's name is cut, with all of it in its title. */
export const LongGuesserCut: Story = {
  args: {
    start: ended(
      { kind: "guessed", by: "bia" },
      { players: crowd("block"), round: makeRound(longRound) },
    ),
  },
  globals: at("480x600"),
  play: async ({ canvasElement }) => {
    const heading = within(canvasElement).getByRole("heading", {
      name: `${longNames.bia} acertou a palavra!`,
    });
    const name = within(heading).getByTitle(longNames.bia);
    await expect(name.scrollWidth).toBeGreaterThan(name.clientWidth);
    await expect(heading.scrollWidth).toBeLessThanOrEqual(heading.clientWidth);
  },
};

const refuse: Play = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  await expect(canvas.getByText("Qual carta sai?")).toBeVisible();
  await expect(canvas.queryByRole("heading", { name: /acertou/ })).toBeNull();
  await noButton(canvasElement);
  await userEvent.click(canvas.getByRole("button", { name: /^Recusar/ }));
};

/** Only the choice shows; the round end comes back after it. */
export const CardWaiting: Story = {
  args: { start: ended(guessed, waiting) },
  play: async (context) => {
    await refuse(context);
    await shows("Nina acertou a palavra!", lastPlace)(context);
  },
};

export const CardWaitingLastRound: Story = {
  args: { start: ended(guessed, { ...waiting, ...lastRound }) },
  play: async (context) => {
    await refuse(context);
    await shows("Nina acertou a palavra!", null, podiumName)(context);
  },
};

/** The card details take the center, and it comes back after them. */
export const UnderDetails: Story = {
  play: async (context) => {
    const { canvasElement } = context;
    await userEvent.click(
      within(canvasElement).getAllByRole("button", { name: "Dobro" })[0]!,
    );
    await noButton(canvasElement);
    await userEvent.keyboard("{Escape}");
    await shows("Nina acertou a palavra!", lastPlace)(context);
  },
};

const covered = (reason: PauseReason): Story => ({
  args: {
    start: ended(guessed, { pauseReasons: [reason] }),
    dispatch: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const gold = button(canvasElement, nextName);
    await expect(gold).toBeDisabled();
    gold.click();
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
});

export const UnderMenu = covered("menu");
export const UnderPeek = covered("peek");

/** Leo is last, with room for his card: the next round starts after its Continuar. */
const leoLast: Partial<GameState> = {
  players: players.map((p) => (p.id === "leo" ? { ...p, score: 1 } : p)),
};

/** Continuar, once Leo's card has landed on the TV. */
const goOn: Play = async ({ canvasElement }) => {
  const resume = button(canvasElement, t("ui-host-controls.resume"));
  await waitFor(() => expect(resume).toBeEnabled(), { timeout: 4000 });
  await userEvent.click(resume);
};

/** Bia calls the last letter: she stays the current player while the TV reveals the word, then nobody is. */
export const LastLetter: Story = {
  args: {
    start: ended(completed, {
      phase: { kind: "turn" },
      turn: { player: "bia" },
      round: makeRound({
        word: "aeroporto",
        category: "places",
        revealed: [0, 1, 2, 3, 5, 6, 7, 8],
        startingPlayer: "bia",
      }),
    }),
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    const current = () =>
      within(canvasElement).queryByText(t("ui-player-panel.current"));
    await userEvent.click(
      button(canvasElement, t("ui-alphabet.callAdmin", { letter: "P" })),
    );
    await expect(button(canvasElement, nextName)).toBeVisible();
    await expect(current()).toBeVisible();
    await waitFor(() => expect(current()).toBeNull(), { timeout: 20_000 });
  },
};

/** The button starts the next round, after the last-place card, and the turn's controls show. */
export const NextRound: Story = {
  args: {
    start: ended(guessed, leoLast),
    dispatch: fn(),
  },
  play: async (context) => {
    const { args, canvasElement } = context;
    await userEvent.click(button(canvasElement, nextName));
    await expect(args.dispatch).toHaveBeenCalledWith(next);
    await goOn(context);
    await expect(
      await within(canvasElement).findByRole("button", { name: /^Pausar/ }),
    ).toBeVisible();
    await noButton(canvasElement);
  },
};

/** Owner decision 132: the button works, with no Continuar here, and the new round starts paused. */
export const PausedByHost: Story = {
  args: {
    start: ended(guessed, { ...leoLast, pauseReasons: ["manual"] }),
    dispatch: fn(),
  },
  play: async (context) => {
    const { args, canvasElement } = context;
    const canvas = within(canvasElement);
    await expect(
      canvas.queryByRole("button", { name: /^Continuar/ }),
    ).toBeNull();
    await userEvent.click(button(canvasElement, nextName));
    await expect(args.dispatch).toHaveBeenCalledWith(next);
    await goOn(context);
    await expect(
      await canvas.findByRole("button", { name: /^Continuar/ }),
    ).toBeVisible();
    // The turn's clock stands still.
    const clock = () => canvas.getByRole("timer").textContent;
    const before = clock();
    await new Promise((done) => setTimeout(done, 2200));
    await expect(clock()).toBe(before);
  },
};

/** Davi's hand is full: his choice first, then the round goes on by itself. */
export const NextRoundFullHand: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(button(canvasElement, nextName));
    await expect(canvas.getByText("Qual carta sai?")).toBeVisible();
    await noButton(canvasElement);
    const decline = canvas.getByRole("button", { name: /^Recusar/ });
    // Off until the TV's reveal ends.
    await waitFor(() => expect(decline).toBeEnabled(), { timeout: 10_000 });
    await userEvent.click(decline);
    await expect(
      await canvas.findByRole("button", { name: /^Pausar/ }),
    ).toBeVisible();
  },
};

/** The longest content in a window of this size. */
const pageAt = (size: Parameters<typeof at>[0]): Story => ({
  args: {
    start: ended(
      { kind: "guessed", by: "bia" },
      { players: crowd("block"), round: makeRound(longRound) },
    ),
  },
  globals: at(size),
  play: ({ canvasElement }) => expectPage(canvasElement),
});

export const Page1024x768: Story = pageAt("1024x768");
export const Page1440x900: Story = pageAt("1440x900");
export const Page960x600: Story = pageAt("960x600");
