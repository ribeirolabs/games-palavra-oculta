import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from "storybook/test";

import { reduce } from "../../../engine/reduce";
import { startTimer } from "../../../engine/timer";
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
import { expectPausedLine } from "../../../fixtures/ui-single-paused";
import { t } from "../../../i18n";
import type { Dispatch } from "../../../storage/useGame";
import { SingleScreen } from "../SingleScreen";

const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
const down = (card: CardId = "shield"): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

const players: Player[] = [
  makePlayer("bia", { name: "Bia", score: 14, hand: [down(), up("double")] }),
  makePlayer("leo", { name: "Leo", score: 9, hand: [up("card-steal")] }),
  makePlayer("nina", {
    name: "Nina",
    score: 13,
    hand: [up("block"), up("x-ray"), down()],
  }),
  makePlayer("davi", {
    name: "Davi",
    score: 6,
    hand: [down(), up("cut-in")],
  }),
  makePlayer("rui", { name: "Rui", score: 12 }),
];

/** Nina's single-screen turn before her first letter: Davi holds Cut In. */
function game(overrides?: Partial<GameState>): GameState {
  return makeState({
    settings: { ...sampleSettings, screenMode: "single" },
    players,
    round: makeRound({
      word: "aeroporto",
      category: "places",
      called: ["A", "T"],
      revealed: [0, 7],
      prizePosition: 7,
      startingPlayer: "bia",
    }),
    turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    roundNumber: 3,
    nextId: 10,
    lastAction: { type: "startRound" },
    ...overrides,
  });
}

interface LiveProps {
  state: GameState;
  then: ActionInput[];
  dispatch: Dispatch;
}

/** Starts Nina's clock at 58 s, then applies `then`. */
function begin({ state, then }: Pick<LiveProps, "state" | "then">) {
  const now = Date.now();
  const started = startTimer(
    state,
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - 2_000,
  );
  return then.reduce(
    (s, action) => reduce(s, { ...action, now, seed: 1 }),
    started,
  );
}

/** The game as it is when the story opens; actions only reach the spy. */
function Live({ dispatch, ...start }: LiveProps) {
  const [live] = useState(() => begin(start));
  return <SingleScreen state={live} dispatch={dispatch} />;
}

/** As Live, but every action goes through the engine too. */
function Playing({ dispatch, ...start }: LiveProps) {
  const [state, setState] = useState(() => begin(start));
  return (
    <SingleScreen
      state={state}
      dispatch={(action) => {
        dispatch(action);
        setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }));
      }}
    />
  );
}

const cutIn: ActionInput = { type: "playCard", player: "davi", card: "cut-in" };
const pause: ActionInput = { type: "setPause", reason: "manual", paused: true };

const calls = (dispatch: unknown, type: ActionInput["type"]) =>
  (dispatch as ReturnType<typeof fn>).mock.calls.filter(
    ([action]) => (action as ActionInput).type === type,
  );

const meta = {
  title: "Screens/Single/CutIn",
  component: Live,
  parameters: { layout: "fullscreen" },
  args: { state: game(), then: [], dispatch: fn() },
} satisfies Meta<typeof Live>;

export default meta;
type Story = StoryObj<typeof meta>;

/** single-screen "Começo da vez, com Fura-fila": a click or 4 plays Davi's card. */
export const Offer: Story = {
  play: async ({ canvasElement, args }) => {
    const tab = within(canvasElement).getByRole("button", {
      name: "Davi fura a fila",
    });
    await userEvent.click(tab);
    await expect(args.dispatch).toHaveBeenLastCalledWith(cutIn);
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("4");
    await expect(calls(args.dispatch, "playCard")).toHaveLength(2);
  },
};

/** single-screen-cut-in-two-holders: Davi 4, Bia 5, in seat order after Nina. */
export const TwoHolders: Story = {
  args: {
    state: game({
      players: players.map((p) =>
        p.id === "bia" ? { ...p, hand: [down(), up("cut-in")] } : p,
      ),
    }),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole("button", { name: "Davi fura a fila" }),
    ).toHaveAttribute("aria-keyshortcuts", "4");
    await expect(
      canvas.getByRole("button", { name: "Bia fura a fila" }),
    ).toHaveAttribute("aria-keyshortcuts", "5");
    await userEvent.keyboard("5");
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "playCard",
      player: "bia",
      card: "cut-in",
    });
  },
};

const stillOffered: Story["play"] = async ({ canvasElement, args }) => {
  await expect(
    within(canvasElement).getByRole("button", { name: "Davi fura a fila" }),
  ).toBeVisible();
  await userEvent.keyboard("4");
  await expect(args.dispatch).toHaveBeenLastCalledWith(cutIn);
};

/** After Nina's first letter the tab is still there. */
export const AfterFirstLetter: Story = {
  args: {
    state: game({
      turn: { player: "nina", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
    }),
  },
  play: stillOffered,
};

/** After Nina plays a card the tab is still there. */
export const AfterCard: Story = {
  args: {
    state: game({
      turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 1 },
    }),
  },
  play: stillOffered,
};

/** single-screen-cut-in-paused: grey and disabled, keycap kept; 4 sends nothing. */
export const Paused: Story = {
  args: { then: [pause] },
  play: async ({ canvasElement, args }) => {
    await expectPausedLine(canvasElement);
    await expect(
      within(canvasElement).getByRole("button", {
        name: "Davi: Fura-fila indisponível na pausa",
      }),
    ).toBeDisabled();
    await userEvent.keyboard("4");
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};

/** The menu covers the stage: no tab, and 4 sends nothing. Cut In is still playable here, so only the cover hides it. */
export const UnderMenu: Story = {
  args: { state: game({ pauseReasons: ["menu"] }) },
  play: async ({ canvasElement, args }) => {
    await expect(
      within(canvasElement).queryByRole("button", {
        // The offer or its paused look: the menu is a pause reason too.
        name: /fura a fila|indisponível na pausa/,
        hidden: true,
      }),
    ).toBeNull();
    await userEvent.keyboard("4");
    await expect(calls(args.dispatch, "playCard")).toHaveLength(0);
  },
};

/** An incoming card covers the stage: no tab, and 4 sends nothing. */
export const UnderIncomingCard: Story = {
  args: {
    state: game({
      pendingCards: [
        { id: 7, player: "nina", card: "double", source: "streak" },
      ],
      pauseReasons: ["incomingCard"],
    }),
  },
  play: UnderMenu.play,
};

const eight: Player[] = [
  ...players,
  makePlayer("ana", { name: "Ana", score: 3 }),
  makePlayer("caio", { name: "Caio", score: 2 }),
  makePlayer("lia", { name: "Lia", score: 5 }),
].map((p) => (p.id === "nina" ? p : { ...p, hand: [up("cut-in")] }));

/** Q10, eight players and seven holders: 4 to 9 in turn order after Nina; Leo, the seventh, has no key but still works by click. */
export const SevenHolders: Story = {
  args: { state: game({ players: eight }) },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const order = ["Davi", "Rui", "Ana", "Caio", "Lia", "Bia"];
    for (const [i, name] of order.entries())
      await expect(
        canvas.getByRole("button", { name: `${name} fura a fila` }),
      ).toHaveAttribute("aria-keyshortcuts", String(i + 4));
    const leo = canvas.getByRole("button", { name: "Leo fura a fila" });
    await expect(leo).not.toHaveAttribute("aria-keyshortcuts");
    await expect(leo.textContent).not.toMatch(/\d/);
    await userEvent.click(leo);
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "playCard",
      player: "leo",
      card: "cut-in",
    });
  },
};

/** Q4: the offer closes while Nina types her own guess, and comes back if she cancels. */
export const TurnPlayerTyping: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(
        canvas.getByLabelText(t("ui-word-guess-input.input")),
      ).toHaveFocus(),
    );
    await expect(
      canvas.queryByRole("button", { name: "Davi fura a fila" }),
    ).toBeNull();
    await userEvent.keyboard("{Escape}");
    await expect(
      canvas.getByRole("button", { name: "Davi fura a fila" }),
    ).toBeVisible();
  },
};

const typed = async (canvasElement: HTMLElement, letters: string) => {
  const input = within(canvasElement).getByLabelText(
    t("ui-word-guess-input.input"),
  );
  await waitFor(() => expect(input).toHaveFocus());
  // userEvent's typing doesn't reach this sr-only input; a change event does.
  fireEvent.change(input, { target: { value: letters } });
  return input;
};

/** single-screen-cut-in-typing: Davi types the word; card clicks still reach the stage. */
export const Guess: Story = {
  args: { then: [cutIn] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("Davi está chutando")).toBeVisible();
    await expect(
      canvas.getByRole("status", { name: "Davi está chutando" }),
    ).toBeVisible();
    await expect(
      canvas.getByRole("button", { name: /^Desfazer Fura-fila/ }),
    ).toBeEnabled();
    await expect(
      canvas.queryByRole("button", { name: /^Cancelar/ }),
    ).toBeNull();
    await typed(canvasElement, "ERO");
    await expect(canvas.getByText("Faltam 4 letras")).toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Dobro" }));
    await expect(args.dispatch).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: "openCardDetails" }),
    );

    // Back to the input, as a click on the word does.
    canvas.getByLabelText(t("ui-word-guess-input.input")).focus();
    await typed(canvasElement, "EROPORO");
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "guessWord",
      guess: expect.stringMatching(/^aeroporto$/i),
      by: "davi",
    });
  },
};

/** Davi's guess filled in and checked by clicks only. */
export const GuessByClick: Story = {
  args: { then: [cutIn] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    for (const letter of "EROPORO")
      await userEvent.click(
        canvas.getByRole("button", {
          name: t("ui-alphabet.guess", { letter }),
        }),
      );
    await userEvent.click(canvas.getByRole("button", { name: /^Conferir/ }));
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith({
      type: "guessWord",
      guess: expect.stringMatching(/^aeroporto$/i),
      by: "davi",
    });
  },
};

/** Q3: Desfazer and Ctrl Z, on the input or off it, take the card back. Esc does nothing. */
export const GuessUndo: Story = {
  args: { then: [cutIn] },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await typed(canvasElement, "E");
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(calls(args.dispatch, "undo")).toHaveLength(1);
    await userEvent.keyboard("{Meta>}z{/Meta}");
    await expect(calls(args.dispatch, "undo")).toHaveLength(2);
    await userEvent.keyboard("{Escape}");
    await expect(args.dispatch).toHaveBeenCalledTimes(2);

    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(calls(args.dispatch, "undo")).toHaveLength(3);

    await userEvent.click(
      canvas.getByRole("button", { name: /^Desfazer Fura-fila/ }),
    );
    await expect(calls(args.dispatch, "undo")).toHaveLength(4);
    await expect(args.dispatch).toHaveBeenCalledTimes(4);
  },
};

/** The host pauses Davi's half-typed guess from the menu: the letters stay, every key but Space is off, and Continuar goes back to typing. */
export const GuessPaused: Story = {
  args: { then: [cutIn] },
  render: (args) => <Playing {...args} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const label = t("ui-word-guess-input.input");
    await typed(canvasElement, "ERO");
    await userEvent.click(
      canvas.getByRole("button", { name: "Menu da partida" }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Pausar" }));
    await userEvent.keyboard("{Escape}");
    await expect(canvas.queryByRole("dialog")).toBeNull();

    const paused = async () => {
      await expectPausedLine(canvasElement);
      await expect(
        canvas
          .getAllByRole("img", { name: /, no chute/ })
          .map((tile) => tile.textContent?.charAt(0))
          .join(""),
      ).toBe("ERO");
      await expect(canvas.queryByLabelText(label)).toBeNull();
      await expect(
        canvas.queryByRole("button", { name: /a letra [A-Z]/ }),
      ).toBeNull();
      await expect(
        canvas.queryByRole("button", {
          name: /fura a fila|indisponível na pausa/,
        }),
      ).toBeNull();
      await expect(
        canvas.getByRole("status", { name: "Davi está chutando" }),
      ).toBeVisible();
    };
    await paused();
    for (const key of ["p", "{Backspace}", "{Enter}", "{Escape}"]) {
      await userEvent.keyboard(key);
      await paused();
    }

    await userEvent.click(await expectPausedLine(canvasElement));
    const input = canvas.getByLabelText(label);
    await expect(input).toHaveFocus();
    await expect(input).toHaveValue("ERO");
    await typed(canvasElement, "EROPORO");
    await userEvent.click(canvas.getByRole("button", { name: /^Conferir/ }));
    await expect(calls(args.dispatch, "guessWord")).toEqual([
      [
        {
          type: "guessWord",
          guess: expect.stringMatching(/^aeroporto$/i),
          by: "davi",
        },
      ],
    ]);
    await expect(canvasElement.querySelector("main")).not.toHaveAttribute(
      "data-phase",
      "cutInGuess",
    );
  },
};

/** Paused with nothing typed, as when an undo carries the pause into a Cut In. */
export const GuessPausedKeys: Story = {
  args: { then: [cutIn, pause] },
  play: async ({ canvasElement, args }) => {
    await expectPausedLine(canvasElement);
    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(calls(args.dispatch, "undo")).toHaveLength(1);
    await userEvent.keyboard(" ");
    await expect(calls(args.dispatch, "setPause")).toEqual([
      [{ type: "setPause", reason: "manual", paused: false }],
    ]);
    await expect(args.dispatch).toHaveBeenCalledTimes(2);
  },
};
