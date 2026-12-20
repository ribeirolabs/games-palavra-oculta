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

/** Every key a tab once had, then the offers' spy must hold no play. */
const noKeys = async (dispatch: unknown) => {
  (document.activeElement as HTMLElement | null)?.blur();
  await userEvent.keyboard("456789");
  await expect(calls(dispatch, "playCard")).toHaveLength(0);
};

const pressure: ActionInput = {
  type: "playCard",
  player: "leo",
  card: "pressure",
};

const withCards = (list: Player[], cards: Record<string, CardId[]>) =>
  list.map((p) => (cards[p.id] ? { ...p, hand: cards[p.id]!.map(up) } : p));

/** pressure-anytime: a click plays Davi's card, and no key does. */
export const Offer: Story = {
  play: async ({ canvasElement, args }) => {
    await noKeys(args.dispatch);
    const tab = within(canvasElement).getByRole("button", {
      name: "Davi fura a fila",
    });
    await expect(tab).not.toHaveAttribute("aria-keyshortcuts");
    await userEvent.click(tab);
    await expect(args.dispatch).toHaveBeenLastCalledWith(cutIn);
  },
};

/** pressure-anytime, "Só Pressão": a click opens the pick. */
export const PressureOnly: Story = {
  args: {
    state: game({
      players: withCards(players, {
        davi: ["block"],
        leo: ["card-steal", "pressure"],
      }),
    }),
  },
  render: (args) => <Playing {...args} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await noKeys(args.dispatch);
    await userEvent.click(
      canvas.getByRole("button", { name: "Leo joga Pressão" }),
    );
    await expect(args.dispatch).toHaveBeenLastCalledWith(pressure);
    await expect(
      canvas.getByRole("button", { name: "Atacar Nina" }),
    ).toBeVisible();
  },
};

/** pressure-anytime: Bia has both, Davi only Cut In, Leo only Pressure. The word stays clear of them. */
const both = game({
  players: withCards(players, {
    bia: ["cut-in", "pressure"],
    leo: ["card-steal", "pressure"],
  }),
});
export const Both: Story = {
  args: { state: both },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const tab = canvas.getByRole("button", { name: "Bia joga Pressão" });
    const word = canvas.getByRole("group", { name: "Palavra" });
    await expect(tab.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      word.getBoundingClientRect().top,
    );
    await userEvent.click(tab);
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      ...pressure,
      player: "bia",
    });
  },
};

const stillOffered: Story["play"] = async ({ canvasElement, args }) => {
  const canvas = within(canvasElement);
  await userEvent.click(
    canvas.getByRole("button", { name: "Davi fura a fila" }),
  );
  await expect(args.dispatch).toHaveBeenLastCalledWith(cutIn);
  await userEvent.click(
    canvas.getByRole("button", { name: "Leo joga Pressão" }),
  );
  await expect(args.dispatch).toHaveBeenLastCalledWith(pressure);
};

/** After Nina's first letter the tabs are still there. */
export const AfterFirstLetter: Story = {
  args: {
    state: {
      ...both,
      turn: { player: "nina", lettersCalled: 1, guesses: 0, cardsPlayed: 0 },
    },
  },
  play: stillOffered,
};

/** After Nina plays a card the tabs are still there. */
export const AfterCard: Story = {
  args: {
    state: {
      ...both,
      turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 1 },
    },
  },
  play: stillOffered,
};

/** pressure-anytime, "Em pausa": grey and disabled. */
export const Paused: Story = {
  args: { state: both, then: [pause] },
  play: async ({ canvasElement, args }) => {
    await expectPausedLine(canvasElement);
    for (const name of [
      "Davi: Fura-fila indisponível na pausa",
      "Leo: Pressão indisponível na pausa",
    ])
      await expect(
        within(canvasElement).getByRole("button", { name }),
      ).toBeDisabled();
    await noKeys(args.dispatch);
  },
};

/** The menu covers the stage: no tab. Both cards are still playable here, so only the cover hides them. */
export const UnderMenu: Story = {
  args: { state: { ...both, pauseReasons: ["menu"] } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole("button", {
        // The offer or its paused look: the menu is a pause reason too.
        name: /fura a fila|joga Pressão|indisponível na pausa/,
        hidden: true,
      }),
    ).toBeNull();
  },
};

/** An incoming card covers the stage: no tab. */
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
  ...players.map((p) =>
    p.id === "leo" ? { ...p, name: "Maria Eduarda Albuquerque" } : p,
  ),
  makePlayer("ana", { name: "Ana", score: 3 }),
  makePlayer("caio", { name: "Caio", score: 2 }),
  makePlayer("lia", { name: "Lia", score: 5 }),
].map((p) =>
  p.id === "nina" ? p : { ...p, hand: [up("cut-in"), up("pressure")] },
);

/** pressure-anytime, "Oito jogadores, todos com as duas". */
export const SevenHolders: Story = {
  args: { state: game({ players: eight }) },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getAllByRole("button", { name: /fura a fila$/ }),
    ).toHaveLength(7);
    await expect(
      canvas.getAllByRole("button", { name: /joga Pressão$/ }),
    ).toHaveLength(7);
    await userEvent.click(
      canvas.getByRole("button", {
        name: "Maria Eduarda Albuquerque joga Pressão",
      }),
    );
    await expect(args.dispatch).toHaveBeenLastCalledWith(pressure);
  },
};

/** Q4: both offers close while Nina types her own guess, and comes back if she cancels. */
export const TurnPlayerTyping: Story = {
  args: { state: both },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(
        canvas.getByLabelText(t("ui-word-guess-input.input")),
      ).toHaveFocus(),
    );
    await expect(
      canvas.queryByRole("button", { name: /fura a fila|joga Pressão/ }),
    ).toBeNull();
    await userEvent.keyboard("{Escape}");
    for (const name of ["Davi fura a fila", "Leo joga Pressão"])
      await expect(canvas.getByRole("button", { name })).toBeVisible();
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
