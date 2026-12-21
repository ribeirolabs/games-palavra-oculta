import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
import type {
  CardId,
  CardSource,
  GameState,
  HeldCard,
} from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { expectResultsBehind } from "../../../fixtures/round-end-behind";
import { expectPausedLine } from "../../../fixtures/ui-single-paused";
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
    turn: { player: "nina" },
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
const waiting = (
  card: CardId,
  state?: Partial<GameState>,
  source: CardSource = "streak",
) =>
  game({
    pendingCards: [{ id: 7, player: "nina", card, source }],
    events: [
      {
        id: 8,
        kind: "cardEarned",
        player: "nina",
        card,
        source,
        fullHand: true,
      },
    ],
    pauseReasons: ["incomingCard"],
    ...state,
  });

/** Nina has room: her streak card is only shown, until Continuar. */
const room = () => [
  makePlayer("nina", {
    name: "Nina",
    score: 8,
    streak: 2,
    hand: [up("block")],
  }),
  makePlayer("leo", { name: "Leo", score: 2 }),
  makePlayer("davi", { name: "Davi", score: 4 }),
];
const shown = (state?: Partial<GameState>) =>
  waiting("remove-1-letter", { players: room(), ...state });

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

/** The choice's own Desfazer: the turn under it draws another, inert. */
const undoButton = (canvasElement: HTMLElement) =>
  within(canvasElement)
    .getAllByRole("button", { name: /^Desfazer/ })
    .find((button) => !button.closest("[inert]"))!;
const letterI = { type: "callLetter", letter: "I" } as const;

const footerCards = (canvasElement: HTMLElement) =>
  within(
    within(canvasElement).getByRole("group", {
      name: t("ui-stage-footer.hand"),
    }),
  )
    .getAllByRole("button")
    .map((card) => card.getAttribute("aria-label"));

/** The held card's Continuar: the turn under it draws its own, inert. */
const continueButton = (canvasElement: HTMLElement) =>
  within(canvasElement)
    .queryAllByRole("button", { name: /^Continuar/ })
    .find((button) => !button.closest("[inert]"));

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

/** Continuar on the last-place cards, once they have landed. No choice until then. */
async function lastPlaceSeen(canvasElement: HTMLElement) {
  const goOn = () =>
    within(canvasElement)
      .getAllByRole("button", { name: /^Continuar/ })
      .find((button) => !button.closest("[inert]"));
  await waitFor(() => expect(goOn()).toBeEnabled(), { timeout: 4000 });
  await expectNoChoice(canvasElement);
  await userEvent.click(goOn()!);
}

/** Two tied for last, both with full hands: their cards together, then one choice after the other. */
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
    await lastPlaceSeen(canvasElement);
    // Already seen: no second reveal.
    const first = canvas.getByRole("region", region);
    await expect(first).toHaveTextContent("Leo já tem três cartas");
    await userEvent.click(within(first).getByRole("button", refuse));
    // The next choice waits only for the refused card to fall.
    await expect(
      await canvas.findByRole("region", region, { timeout: 5000 }),
    ).toHaveTextContent("Davi já tem três cartas");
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
    await lastPlaceSeen(canvasElement);
    await waitFor(() =>
      expect(canvas.getByRole("main")).toHaveAttribute("data-phase", "turn"),
    );
  },
};

/** Desfazer is last in the line. The click and both keys each undo once. */
export const Undo: Story = {
  args: {
    state: waiting("remove-1-letter", { lastAction: letterI }),
    dispatch: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const button = undoButton(canvasElement);
    await expect(button).toHaveAccessibleName("Desfazer letra");
    await expect(button.previousElementSibling).toHaveAccessibleName(
      refuse.name,
    );
    await expect(button.nextElementSibling).toHaveAccessibleName(
      "Menu da partida",
    );
    await userEvent.click(button);
    await expect(args.dispatch).toHaveBeenCalledTimes(1);
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(args.dispatch).toHaveBeenCalledTimes(2);
    await userEvent.keyboard("{Meta>}z{/Meta}");
    await expect(args.dispatch).toHaveBeenCalledTimes(3);
    for (const call of (args.dispatch as ReturnType<typeof fn>).mock.calls)
      await expect(call[0]).toEqual({ type: "undo" });
  },
};

/**
 * The fullest line: a hand with room also offers "Guardar a carta nova". A
 * prize card that waited behind a streak card: a streak card with room is
 * only shown.
 */
const withRoom = () =>
  waiting(
    "remove-1-letter",
    {
      players: [
        makePlayer("nina", { name: "Nina", score: 8, hand: full.slice(0, 2) }),
        makePlayer("leo", { name: "Leo", score: 2 }),
      ],
      lastAction: letterI,
    },
    "lastPlace",
  );

/** Every command stays in the window, Desfazer last. */
const commandsFit = async (canvasElement: HTMLElement) => {
  const button = undoButton(canvasElement);
  await expect(button).toBeEnabled();
  await expect(button.previousElementSibling).toHaveAccessibleName(
    t("single-fallbacks.keepNew"),
  );
  await expect(
    button.nextElementSibling!.getBoundingClientRect().right,
  ).toBeLessThanOrEqual(window.innerWidth);
};

export const UndoBesideKeepNew: Story = {
  globals: { viewport: { value: "1024x768", isRotated: false } },
  args: { state: withRoom() },
  play: async ({ canvasElement }) => {
    await commandsFit(canvasElement);
    const status = within(canvasElement).getByText(t("ui-incoming-card.ask"), {
      selector: "[data-status]",
    });
    await expect(status.scrollWidth).toBeLessThanOrEqual(status.clientWidth);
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
    // Nothing to undo yet: greyed, not hidden.
    await expect(undoButton(canvasElement)).toBeDisabled();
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

/** The host's pause came first: nothing can be chosen until Continuar, but Desfazer works. */
export const PausedByHost: Story = {
  args: {
    state: waiting("remove-1-letter", {
      pauseReasons: ["incomingCard", "manual"],
      lastAction: letterI,
    }),
    dispatch: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole("button", { name: /^Tirar/ })).toBeNull();
    await expect(canvas.queryByRole("button", refuse)).toBeNull();
    const resume = await expectPausedLine(canvasElement);
    await expect(undoButton(canvasElement)).toBeEnabled();
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.keyboard(" ");
    await userEvent.click(resume);
    await expect(args.dispatch).toHaveBeenCalledTimes(2);
    for (const call of (args.dispatch as ReturnType<typeof fn>).mock.calls)
      await expect(call[0]).toEqual(
        sent("setPause", { reason: "manual", paused: false }),
      );
  },
};

/** A last-place card for Davi, who isn't in turn, over the round's results: the choice still has its Desfazer. */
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
      lastAction: letterI,
    }),
  },
  play: async ({ canvasElement }) => {
    const choice = within(canvasElement).getByRole("region", region);
    await expect(choice).toHaveTextContent("Davi já tem três cartas");
    await expect(undoButton(canvasElement)).toHaveAccessibleName(
      "Desfazer letra",
    );
    await expectResultsBehind(choice);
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

/** A streak card with room in the hand: only shown, with Continuar (Enter) and no choice. */
export const HeldStreakCard: Story = {
  args: { state: shown({ lastAction: letterI }), dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const card = within(canvasElement).getByRole("region", region);
    await expect(card).toHaveTextContent("Nina ganhou uma carta");
    await expect(card).toHaveTextContent(t("ui-incoming-card.streak"));
    await expect(card).not.toHaveTextContent(t("ui-incoming-card.ask"));
    await expect(within(card).queryByRole("button", refuse)).toBeNull();
    await expect(
      within(card).queryByRole("button", { name: /^Tirar/ }),
    ).toBeNull();
    const goOn = continueButton(canvasElement)!;
    await expect(goOn).toHaveAttribute("aria-keyshortcuts", "Enter");
    // Desfazer still follows it, and nothing to refuse or keep.
    await expect(goOn.nextElementSibling).toBe(undoButton(canvasElement));
    await expect(undoButton(canvasElement)).toBeEnabled();
    await expect(
      within(canvasElement).queryByRole("button", {
        name: t("single-fallbacks.keepNew"),
      }),
    ).toBeNull();
    // Esc refuses nothing; the click and Enter each keep it in the empty slot.
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.click(goOn);
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).toHaveBeenCalledTimes(2);
    for (const call of (args.dispatch as ReturnType<typeof fn>).mock.calls)
      await expect(call[0]).toEqual({
        type: "resolveIncomingCard",
        pending: 7,
        discard: 1,
      });
  },
};
