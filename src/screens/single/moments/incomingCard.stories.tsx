import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type { CardId, GameState, HeldCard } from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { t } from "../../../i18n";
import { SingleScreen } from "../SingleScreen";

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const full = [up("block"), up("x-ray"), up("double")];

/** "queijo" with Q, U and E on the table. I is at 3. */
const word = {
  word: "queijo",
  revealed: [0, 1, 2],
  called: ["Q", "U", "E"],
} satisfies Parameters<typeof makeRound>[0];

/** Nina to play with a full hand, one letter short of a streak card. */
function game(state?: Partial<GameState>): GameState {
  const base = makeState({
    settings: { ...sampleSettings, screenMode: "single" },
    players: [
      makePlayer("nina", { name: "Nina", score: 8, streak: 2, hand: full }),
      makePlayer("leo", { name: "Leo", score: 2 }),
      makePlayer("davi", { name: "Davi", score: 4 }),
    ],
    round: makeRound(word),
    turn: { player: "nina", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
    nextId: 100,
    ...state,
  });
  if (base.phase.kind !== "turn") return base;
  return startTimer(
    base,
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    Date.now() - 15_000,
  );
}

/** A card already waiting for Nina, its event seen on mount, as after a reload. */
const waiting = (card: CardId, state?: Partial<GameState>) =>
  game({
    pendingCards: [{ id: 7, player: "nina", card, source: "streak" }],
    events: [
      {
        id: 8,
        kind: "cardEarned",
        player: "nina",
        card,
        source: "streak",
        fullHand: true,
      },
    ],
    pauseReasons: ["incomingCard"],
    ...state,
  });

/** Every action goes through the engine, with the same draw on every run. */
function Live({ start }: { start: () => GameState }) {
  const [state, setState] = useState(start);
  return (
    <SingleScreen
      state={state}
      dispatch={(action) =>
        setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }))
      }
    />
  );
}

const sent = (type: string, rest: object = {}) =>
  expect.objectContaining({ type, ...rest });
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

const region = { name: t("ui-incoming-card.region") };
const refuse = { name: t("ui-incoming-card.refuse") };
const next = { name: t("screen-single.nextRound") };

// By role: the animation's own copy is `aria-hidden`.
async function expectNoChoice(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await expect(canvas.queryByRole("region", region)).toBeNull();
  await expect(canvas.queryByRole("button", refuse)).toBeNull();
  // The control line's status; the animation's caption is a `p`.
  await expect(
    canvas.queryByText(t("ui-incoming-card.ask"), {
      selector: "[data-status]",
    }),
  ).toBeNull();
}

const findChoice = (canvasElement: HTMLElement, timeout = 10_000) =>
  within(canvasElement).findByRole("region", region, { timeout });

const footerCards = (canvasElement: HTMLElement) =>
  within(
    within(canvasElement).getByRole("group", {
      name: t("ui-stage-footer.hand"),
    }),
  )
    .getAllByRole("button")
    .map((card) => card.getAttribute("aria-label"));

const callI = (canvasElement: HTMLElement) =>
  userEvent.click(
    within(canvasElement).getByRole("button", {
      name: t("ui-alphabet.call", { letter: "I" }),
    }),
  );

const meta = {
  title: "Screens/Single/IncomingCard",
  component: SingleScreen,
  parameters: { layout: "fullscreen" },
  args: { state: waiting("remove-1-letter"), dispatch: fn() },
} satisfies Meta<typeof SingleScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A letter completes the streak: the letter, the card's reveal, then the choice. */
export const LiveStreakFullHand: Story = {
  render: () => <Live start={game} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await callI(canvasElement);
    await expectNoChoice(canvasElement);
    await sleep(2000);
    await expectNoChoice(canvasElement);
    // If it refused the card, the choice would never come.
    await userEvent.keyboard("{Escape}");
    await userEvent.click(
      await canvas.findByRole(
        "button",
        { name: "Tirar Bloqueio da mão" },
        { timeout: 10_000 },
      ),
    );
    await waitFor(() => expectNoChoice(canvasElement));
    const cards = footerCards(canvasElement);
    await expect(cards).toHaveLength(3);
    await expect(cards[0]).not.toBe("Bloqueio");
    await expect(cards.slice(1)).toEqual(["Raio-X", "Dobro"]);
  },
};

/** Two tied for last, both with full hands: both reveals, then one choice after the other. */
export const LiveTie: Story = {
  render: () => (
    <Live
      start={() =>
        game({
          phase: { kind: "roundEnd", end: { kind: "guessed", by: "nina" } },
          turn: null,
          players: [
            makePlayer("nina", { name: "Nina", score: 12, roundPoints: 6 }),
            makePlayer("leo", { name: "Leo", score: 2, hand: full }),
            makePlayer("davi", { name: "Davi", score: 2, hand: full }),
          ],
        })
      }
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", next));
    await sleep(5000);
    await expectNoChoice(canvasElement);
    const first = await findChoice(canvasElement, 5000);
    await expect(first).toHaveTextContent("Leo já tem três cartas");
    await userEvent.click(within(first).getByRole("button", refuse));
    // Already revealed: no second wait.
    await expect(canvas.getByRole("region", region)).toHaveTextContent(
      "Davi já tem três cartas",
    );
  },
};

/** The letter also has the star: refusing the streak card draws the prize card, with its own reveal. */
export const LiveStreakPrize: Story = {
  render: () => (
    <Live
      start={() => game({ round: makeRound({ ...word, prizePosition: 3 }) })}
    />
  ),
  play: async ({ canvasElement }) => {
    await callI(canvasElement);
    const first = await findChoice(canvasElement);
    await userEvent.click(within(first).getByRole("button", refuse));
    await expectNoChoice(canvasElement);
    const second = within(await findChoice(canvasElement));
    for (const name of ["Bloqueio", "Raio-X", "Dobro"])
      await expect(second.getByRole("button", { name })).toBeVisible();
  },
};

/** The letter completes the word too: the round-end scene plays before the choice. */
export const LiveRoundEnd: Story = {
  render: () => (
    <Live
      start={() =>
        game({
          round: makeRound({
            word: "queijo",
            revealed: [0, 1, 2, 4, 5],
            called: ["Q", "U", "E", "J", "O"],
          }),
        })
      }
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await callI(canvasElement);
    await expectNoChoice(canvasElement);
    await sleep(12_000);
    await expectNoChoice(canvasElement);
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("main")).toHaveAttribute(
      "data-phase",
      "roundEnd",
    );
    await expectNoChoice(canvasElement);
    const choice = await findChoice(canvasElement, 8000);
    await userEvent.click(within(choice).getByRole("button", refuse));
    await expectNoChoice(canvasElement);
    await userEvent.click(canvas.getByRole("button", next));
    await waitFor(() =>
      expect(canvas.getByRole("main")).toHaveAttribute("data-phase", "turn"),
    );
  },
};

/** The big mark, the control line and Esc all refuse. A full hand can't keep the card. */
export const Refuse: Story = {
  args: { dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const buttons = canvas.getAllByRole("button", refuse);
    await expect(buttons).toHaveLength(2);
    for (const button of buttons) await userEvent.click(button);
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledTimes(3);
    for (const call of (args.dispatch as ReturnType<typeof fn>).mock.calls)
      await expect(call[0]).toEqual({
        type: "resolveIncomingCard",
        pending: 7,
        discard: "new",
      });
    await expect(
      canvas.queryByRole("button", { name: t("single-fallbacks.keepNew") }),
    ).toBeNull();
  },
};

/** The new card and the hand cards open their details. */
export const OpenDetails: Story = {
  args: { dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const choice = within(within(canvasElement).getByRole("region", region));
    await userEvent.click(
      choice.getByRole("button", { name: "Eliminar 1 letra" }),
    );
    await expect(args.dispatch).toHaveBeenLastCalledWith(
      sent("openCardDetails", { details: { kind: "pending", id: 7 } }),
    );
    await userEvent.click(choice.getByRole("button", { name: "Bloqueio" }));
    await expect(args.dispatch).toHaveBeenLastCalledWith(
      sent("openCardDetails", {
        details: { kind: "hand", owner: "nina", index: 0 },
      }),
    );
  },
};

/** The word peek above: one Esc closes the peek only. */
export const UnderPeek: Story = {
  args: {
    state: waiting("remove-1-letter", {
      pauseReasons: ["incomingCard", "peek"],
    }),
    dispatch: fn(),
  },
  play: async ({ args, canvasElement }) => {
    within(canvasElement)
      .getByRole("button", { name: /Segure/ })
      .focus();
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith(
      sent("setPause", { reason: "peek", paused: false }),
    );
  },
};

/** The host's pause came first: nothing can be chosen until Continuar. */
export const PausedByHost: Story = {
  args: {
    state: waiting("remove-1-letter", {
      pauseReasons: ["incomingCard", "manual"],
    }),
    dispatch: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: /^Tirar/ })).toBeNull();
    // Only the control line's: the big mark is decoration.
    await expect(canvas.getByRole("button", refuse)).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.keyboard(" ");
    await userEvent.click(
      // The turn under the choice draws its own, inert.
      canvas
        .getAllByRole("button", { name: t("ui-host-controls.resume") })
        .find((button) => !button.closest("[inert]"))!,
    );
    await expect(args.dispatch).toHaveBeenCalledTimes(2);
    for (const call of (args.dispatch as ReturnType<typeof fn>).mock.calls)
      await expect(call[0]).toEqual(
        sent("setPause", { reason: "manual", paused: false }),
      );
  },
};

/** A last-place card for Davi, who isn't in turn, over the round's results. */
export const AtRoundEnd: Story = {
  args: {
    state: game({
      phase: { kind: "roundEnd", end: { kind: "guessed", by: "nina" } },
      turn: null,
      players: [
        makePlayer("nina", { name: "Nina", score: 12, roundPoints: 6 }),
        makePlayer("leo", { name: "Leo", score: 6 }),
        makePlayer("davi", { name: "Davi", score: 2, hand: full }),
      ],
      pendingCards: [
        { id: 7, player: "davi", card: "toll", source: "lastPlace" },
      ],
      pauseReasons: ["incomingCard"],
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole("region", region),
    ).toHaveTextContent("Davi já tem três cartas");
  },
};

/** A waiting Shield: only "Defesa", never which one. */
export const FaceDownIncoming: Story = {
  args: { state: waiting("shield") },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByRole("region", region);
    await expect(canvasElement.innerHTML).not.toMatch(/shield|escudo/i);
  },
};
