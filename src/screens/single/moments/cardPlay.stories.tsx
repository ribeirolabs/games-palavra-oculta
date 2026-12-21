import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

import { reduce } from "../../../engine/reduce";
import { setPauseReason, startTimer } from "../../../engine/timer";
import type {
  ActionInput,
  CardId,
  GameState,
  HeldCard,
  Player,
} from "../../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../../fixtures";
import { t } from "../../../i18n";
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

interface Setup {
  /** Nina's hand. She plays. */
  hand?: HeldCard[];
  nina?: Partial<Player>;
  leo?: HeldCard[];
  davi?: HeldCard[];
  /** Seconds left on Nina's clock; negative for a clock already at zero. */
  seconds?: number;
  paused?: boolean;
}

/** Nina's turn with no card open. No one she can attack holds a defense. */
function game(setup: Setup, now: number): GameState {
  const { hand = [up("double")], seconds = 45, paused = false } = setup;
  const state = makeState({
    settings: { ...sampleSettings, screenMode: "single" },
    players: [
      makePlayer("bia", { name: "Bia", score: 6 }),
      makePlayer("leo", { name: "Leo", score: 2, hand: setup.leo ?? [] }),
      makePlayer("nina", { name: "Nina", score: 8, ...setup.nina, hand }),
      makePlayer("davi", { name: "Davi", score: 4, hand: setup.davi ?? [] }),
      makePlayer("rui", { name: "Rui" }),
    ],
    // "pão de queijo" with only A, O and D shown: over half is hidden.
    round: makeRound({
      called: ["A", "O", "D"],
      revealed: [1, 2, 4, 12],
      startingPlayer: "bia",
    }),
    turn: {
      player: "nina",
    },
    nextId: 100,
  });
  const timed = startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - (60 - seconds) * 1000,
  );
  return paused ? setPauseReason(timed, "manual", true, now) : timed;
}

/** Every action goes through the engine, and is recorded by `dispatch`. */
function Live({ setup, dispatch }: { setup: Setup; dispatch: Dispatch }) {
  const [now] = useState(() => Date.now());
  const [state, setState] = useState(() => game(setup, now));
  return (
    <SingleScreen
      state={state}
      dispatch={(action) => {
        dispatch(action);
        setState((s) => reduce(s, { ...action, now, seed: 1 }));
      }}
    />
  );
}

const meta = {
  title: "Screens/Single/CardPlay",
  component: Live,
  parameters: { layout: "fullscreen" },
  args: { setup: {}, dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

const nameOf = (card: CardId) => t(`i18n-cards.${card}.name`);
const button = (canvasElement: HTMLElement, name: string | RegExp) =>
  within(canvasElement).queryByRole("button", { name });
/** An exact name, so a key chip's text or a card's "Jogar …" doesn't match. */
const jogar = (canvasElement: HTMLElement) =>
  button(canvasElement, t("ui-admin-turn-controls.play"));
const cartas = (canvasElement: HTMLElement) =>
  button(canvasElement, t("ui-host-controls.cards"));
const details = (canvasElement: HTMLElement) =>
  within(canvasElement).queryByRole("dialog", {
    name: t("ui-card-details.dialog"),
  });
/** The turn player's hand in the footer, with no card open. */
const footer = (canvasElement: HTMLElement) =>
  within(
    within(canvasElement).getByRole("group", {
      name: t("ui-stage-footer.hand"),
    }),
  );
const openFromFooter = async (canvasElement: HTMLElement, name: string) => {
  await userEvent.click(footer(canvasElement).getByRole("button", { name }));
  await expect(details(canvasElement)).toBeVisible();
};
const sent = (dispatch: unknown): ActionInput[] =>
  (dispatch as ReturnType<typeof fn>).mock.calls.map(
    ([action]) => action as ActionInput,
  );
const removed = (canvasElement: HTMLElement) =>
  within(canvasElement).queryAllByRole("img", { name: /: eliminada$/ }).length;

/** Opens Nina's `card` from the footer and plays it. */
async function plays(
  canvasElement: HTMLElement,
  dispatch: unknown,
  card: CardId,
) {
  await openFromFooter(canvasElement, nameOf(card));
  await expect(jogar(canvasElement)).toBeEnabled();
  const before = sent(dispatch).length;
  await userEvent.click(jogar(canvasElement)!);
  await expect(sent(dispatch).slice(before)).toEqual([
    { type: "closeCardDetails" },
    { type: "playCard", player: "nina", card },
  ]);
  await expect(details(canvasElement)).toBeNull();
  // It left the hand: only a bet stays, lifted, until the turn ends.
  const left = footer(canvasElement).queryAllByRole("button", {
    name: nameOf(card),
  });
  await expect(left).toHaveLength(card === "all-or-nothing" ? 1 : 0);
  // Once the big card is back in its place.
  for (const el of left)
    await waitFor(() =>
      expect(el.closest('[data-part="waiting-bet"]')).toBeVisible(),
    );
}

/** Nina's face-down Capture opens, with no Jogar and nothing naming it. */
export const FaceDownDefense: Story = {
  args: { setup: { hand: [down("capture"), up("double")] }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    await openFromFooter(canvasElement, t("i18n-cards.faceDown.label"));
    await expect(jogar(canvasElement)).toBeNull();
    await expect(canvasElement.innerHTML).not.toMatch(/capture/i);
  },
};

/** Cartas opens the first card Nina can play now: Double, past her own Cut In. */
export const CartasClick: Story = {
  args: { setup: { hand: [up("cut-in"), up("double")] }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(cartas(canvasElement)).toHaveTextContent(/^Cartas$/);
    await userEvent.click(cartas(canvasElement)!);
    await expect(sent(args.dispatch)).toEqual([
      {
        type: "openCardDetails",
        details: { kind: "hand", owner: "nina", index: 1 },
      },
    ]);
    // Once it has flown there.
    await waitFor(() =>
      expect(
        within(details(canvasElement)!).getAllByText("Dobro")[0],
      ).toBeVisible(),
    );
    await expect(jogar(canvasElement)).toBeEnabled();
    await expect(jogar(canvasElement)).toHaveTextContent(/^Jogar$/);
  },
};

export const PlaysDouble: Story = {
  args: { setup: { hand: [up("double"), up("block")] }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await openFromFooter(canvasElement, nameOf("double"));
    await userEvent.click(jogar(canvasElement)!);
    await expect(sent(args.dispatch).slice(-2)).toEqual([
      { type: "closeCardDetails" },
      { type: "playCard", player: "nina", card: "double" },
    ]);
    // It goes back to the hand, waiting.
    await waitFor(() =>
      expect(
        footer(canvasElement).getByRole("button", { name: nameOf("double") }),
      ).toBeVisible(),
    );
    // The badge pops once the card has landed.
    await waitFor(() =>
      expect(footer(canvasElement).getByText("×2")).toBeVisible(),
    );
  },
};

/** Nina goes from two word guesses to three. */
export const PlaysExtraLife: Story = {
  args: { setup: { hand: [up("extra-life")] }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await plays(canvasElement, args.dispatch, "extra-life");
    await expect(
      within(canvasElement).getByRole("img", {
        name: t("ui-player-panel.guesses", { left: 3, max: 3 }),
      }),
    ).toBeVisible();
  },
};

export const PlaysAllOrNothing: Story = {
  args: {
    setup: { hand: [up("all-or-nothing")], nina: { roundPoints: 1 } },
    dispatch: fn(),
  },
  play: ({ canvasElement, args }) =>
    plays(canvasElement, args.dispatch, "all-or-nothing"),
};

/** One letter goes, then three more. */
export const RemoveLetters: Story = {
  args: {
    setup: { hand: [up("remove-1-letter"), up("remove-3-letters")] },
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    await expect(removed(canvasElement)).toBe(0);
    await plays(canvasElement, args.dispatch, "remove-1-letter");
    await expect(removed(canvasElement)).toBe(1);
    await plays(canvasElement, args.dispatch, "remove-3-letters");
    await expect(removed(canvasElement)).toBe(4);
  },
};

const clickJogar = async (canvasElement: HTMLElement, card: CardId) => {
  await openFromFooter(canvasElement, nameOf(card));
  await userEvent.click(jogar(canvasElement)!);
  await expect(details(canvasElement)).toBeNull();
};

/** Block asks for its target, and Leo ends up blocked. */
export const OpensPickBlock: Story = {
  args: { setup: { hand: [up("block")] }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    await clickJogar(canvasElement, "block");
    await userEvent.click(button(canvasElement, "Atacar Leo")!);
    await waitFor(
      () =>
        expect(
          within(canvasElement).getByRole("img", { name: nameOf("block") }),
        ).toBeVisible(),
      { timeout: 5000 },
    );
  },
};

/** Pressure asks for its target too, and Leo ends up under it. */
export const OpensPickPressure: Story = {
  args: { setup: { hand: [up("pressure")] }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    await clickJogar(canvasElement, "pressure");
    await userEvent.click(button(canvasElement, "Atacar Leo")!);
    await waitFor(
      () =>
        expect(
          within(canvasElement).getByRole("img", { name: nameOf("pressure") }),
        ).toBeVisible(),
      { timeout: 5000 },
    );
  },
};

/** X-Ray asks for its position, and the P shows. */
export const OpensPickXRay: Story = {
  args: { setup: { hand: [up("x-ray")] }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    await clickJogar(canvasElement, "x-ray");
    await userEvent.click(button(canvasElement, /^Posição 1(\.|$)/)!);
    await waitFor(
      () =>
        expect(
          within(canvasElement).getByRole("img", { name: "P: certa" }),
        ).toBeVisible(),
      { timeout: 5000 },
    );
  },
};

/** Card Steal asks for its target, then the card, which lands in Nina's hand. */
export const OpensPickCardSteal: Story = {
  args: {
    setup: { hand: [up("card-steal")], leo: [up("double"), up("toll")] },
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    await clickJogar(canvasElement, "card-steal");
    await userEvent.click(button(canvasElement, "Atacar Leo")!);
    // Once the opening's short finish is over
    await waitFor(() =>
      expect(button(canvasElement, "Pegar Dobro")).not.toBeNull(),
    );
    await userEvent.click(button(canvasElement, "Pegar Dobro")!);
    await waitFor(
      () =>
        expect(
          footer(canvasElement).getByRole("button", { name: "Dobro" }),
        ).toBeVisible(),
      { timeout: 5000 },
    );
  },
};

/** Nina's own Cut In can't be played in her turn. */
export const NotPlayable: Story = {
  args: { setup: { hand: [up("cut-in"), up("double")] }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    await openFromFooter(canvasElement, nameOf("cut-in"));
    await expect(jogar(canvasElement)).toBeDisabled();
  },
};

/** After a letter Nina still plays cards: Double, then Block asks for its target. */
export const AfterALetter: Story = {
  args: {
    setup: { hand: [up("double"), up("block")] },
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    await expect(cartas(canvasElement)).toBeEnabled();
    await clickJogar(canvasElement, "double");
    await expect(sent(args.dispatch).at(-1)).toEqual({
      type: "playCard",
      player: "nina",
      card: "double",
    });
    await clickJogar(canvasElement, "block");
    // The rows come in last.
    await waitFor(
      () => expect(button(canvasElement, "Atacar Leo")).toBeVisible(),
      { timeout: 5000 },
    );
  },
};

/** The paused line has no Cartas, but the footer's card still opens to be read. */
export const Paused: Story = {
  args: { setup: { paused: true }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    await expect(cartas(canvasElement)).toBeNull();
    await openFromFooter(canvasElement, nameOf("double"));
    await expect(jogar(canvasElement)).toBeDisabled();
    await expect(
      within(canvasElement).getByText(t("ui-host-controls.paused")),
    ).toBeVisible();
  },
};

/** The line has no Cartas, but the footer's card can still be played. */
export const TimeAtZero: Story = {
  args: { setup: { seconds: -1 }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(cartas(canvasElement)).toBeNull();
    await userEvent.click(
      footer(canvasElement).getByRole("button", { name: "Dobro" }),
    );
    await userEvent.click(jogar(canvasElement)!);
    await expect(sent(args.dispatch)).toContainEqual({
      type: "playCard",
      player: "nina",
      card: "double",
    });
  },
};

/** Leo's Block, opened from his panel in Nina's turn. */
export const OtherPlayersCard: Story = {
  args: { setup: { leo: [up("block")] }, dispatch: fn() },
  play: async ({ canvasElement }) => {
    await userEvent.click(button(canvasElement, nameOf("block"))!);
    await expect(details(canvasElement)).toBeVisible();
    await expect(jogar(canvasElement)).toBeNull();
  },
};

/** Davi's Cut In waits while Nina reads a card: its tab stays under it, and can't be clicked. */
export const CutInInert: Story = {
  args: { setup: { davi: [up("cut-in")] }, dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(button(canvasElement, "Davi fura a fila")).toBeVisible();
    await openFromFooter(canvasElement, nameOf("double"));
    await expect(
      button(canvasElement, "Davi fura a fila")!.closest("[inert]"),
    ).not.toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect(
      button(canvasElement, "Davi fura a fila")!.closest("[inert]"),
    ).toBeNull();
    await userEvent.click(button(canvasElement, "Davi fura a fila")!);
    await expect(sent(args.dispatch).at(-1)).toEqual({
      type: "playCard",
      player: "davi",
      card: "cut-in",
    });
  },
};

/** The game menu over the open card: Jogar is off under it. */
export const UnderMenu: Story = {
  args: { setup: {}, dispatch: fn() },
  play: async ({ canvasElement }) => {
    await openFromFooter(canvasElement, nameOf("double"));
    // The covered turn under the details has its own menu button.
    await userEvent.click(
      within(canvasElement)
        .getAllByRole("button", { name: t("ui-host-controls.menu") })
        .at(-1)!,
    );
    await expect(jogar(canvasElement)).toBeDisabled();
    await expect(jogar(canvasElement)!.closest("[inert]")).not.toBeNull();
  },
};
