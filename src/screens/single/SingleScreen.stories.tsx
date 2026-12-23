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

import {
  RIGHT_SHOWS_AT,
  WRONG_SHOWS_AT,
} from "../../animations/anim-letter.timing";
import { SLIDE } from "../../animations/turn-slide.timing";
import { defaultSettings } from "../../engine/actions/lobby";
import { reduce } from "../../engine/reduce";
import { setPauseReason, startTimer } from "../../engine/timer";
import type {
  ActionInput,
  ActiveEffect,
  GameState,
  HeldCard,
  Player,
  Settings,
} from "../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import {
  eventually,
  pointsAre,
  record,
  shown,
  tilePoints,
} from "../../fixtures/anim-double";
import { davisPressure } from "../../fixtures/card-pressure-anytime";
import { expectPausedLine } from "../../fixtures/ui-single-paused";
import { t } from "../../i18n";
import { restore } from "../../storage/history";
import { SingleScreen } from "./SingleScreen";

const NAMES = ["Bia", "Leo", "Nina", "Davi", "Rui"];
const ids = (names: string[]) =>
  names.map((name) => name.toLowerCase().replace(/\s.*/, ""));

const block: HeldCard = { card: "block", faceUp: true, roundsLeft: null };
const xRay: HeldCard = { card: "x-ray", faceUp: true, roundsLeft: null };
const defense: HeldCard = { card: "shield", faceUp: false, roundsLeft: null };
const toll: HeldCard = { card: "toll", faceUp: true, roundsLeft: 1 };

const players = (names: string[], overrides: Record<string, Partial<Player>>) =>
  names.map((name, i) => {
    const id = ids(names)[i]!;
    return makePlayer(id, { name, ...overrides[id] });
  });

// "pão de queijo" with Q, U, I and J hidden: "Palavra vale 8".
const round = makeRound({
  revealed: [0, 1, 2, 4, 5, 9, 12],
  called: ["P", "A", "O", "D", "E", "S"],
  startingPlayer: "bia",
});

interface GameOptions {
  names?: string[];
  playerOverrides?: Record<string, Partial<Player>>;
  settings?: Partial<Settings>;
  /** Seconds left on Nina's clock; negative for a clock already at zero. */
  seconds?: number;
  state?: Partial<GameState>;
}

/** Nina to play, mid-round, with a turn clock running from the real time. */
function game({
  names = NAMES,
  playerOverrides = {},
  settings,
  seconds = 45,
  state,
}: GameOptions = {}): GameState {
  const base = makeState({
    settings: { ...sampleSettings, screenMode: "single", ...settings },
    players: players(names, {
      bia: { score: 6 },
      leo: { score: 2, wrongLetters: 1 },
      nina: {
        score: 8,
        roundPoints: 4,
        streak: 2,
        hand: [block, xRay, defense],
      },
      davi: { score: 4, hand: [defense] },
      rui: { score: 0 },
      ...playerOverrides,
    }),
    round,
    turn: { player: "nina" },
    nextId: 100,
    ...state,
  });
  const durationMs = base.settings.turnSeconds * 1000;
  const left = Math.max(0, seconds) * 1000;
  return startTimer(
    base,
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs },
    Date.now() - (durationMs - left) - (seconds < 0 ? 1000 : 0),
  );
}

/** The round's results; Nina guessed the word. */
function roundEnd(
  end: Extract<GameState["phase"], { kind: "roundEnd" }>["end"],
  state?: Partial<GameState>,
): GameState {
  return makeState({
    settings: { ...sampleSettings, screenMode: "single" },
    phase: { kind: "roundEnd", end },
    players: players(NAMES, {
      bia: { score: 6, roundPoints: 2 },
      leo: { score: 2 },
      nina: { score: 16, roundPoints: 12, hand: [block, xRay] },
      davi: { score: 4, roundPoints: 1 },
      rui: { score: 0 },
    }),
    round,
    turn: null,
    nextId: 100,
    ...state,
  });
}

/** Every action goes through the engine. `undo` goes back to the start, enough for one action. */
function Playing({ state: start }: { state: GameState }) {
  const [state, setState] = useState(start);
  const [first] = useState(() => ({ state: start, at: Date.now() }));
  return (
    <SingleScreen
      state={state}
      dispatch={(action) =>
        setState((s) =>
          action.type === "undo"
            ? restore(first, s, Date.now())
            : reduce(s, { ...action, now: Date.now(), seed: 1 }),
        )
      }
    />
  );
}

const meta = {
  title: "Screens/Single",
  component: SingleScreen,
  parameters: { layout: "fullscreen" },
  args: { state: game(), dispatch: fn() },
} satisfies Meta<typeof SingleScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The main board of `single-screen`. */
export const Turn: Story = {};

const cardsButton = (canvasElement: HTMLElement) =>
  within(canvasElement).queryByRole("button", {
    name: t("ui-host-controls.cards"),
  });

/** After a correct letter cards can still be played. */
export const CardsAfterALetter: Story = {
  args: {
    state: game({
      state: {
        turn: { player: "nina" },
      },
    }),
  },
  play: async ({ canvasElement }) => {
    await expect(cardsButton(canvasElement)).toBeEnabled();
  },
};

/** An empty hand has no Cartas. */
export const NoCards: Story = {
  args: { state: game({ playerOverrides: { nina: { hand: [] } } }) },
  play: async ({ canvasElement }) => {
    await expect(cardsButton(canvasElement)).toBeNull();
  },
};

/** No letter can be called: they are grey, and none is a button. */
async function expectLettersOff(canvasElement: HTMLElement) {
  const letters = within(canvasElement).getByRole("group", {
    name: t("ui-alphabet.group"),
  });
  await expect(letters).toHaveAttribute("aria-disabled", "true");
  await expect(within(letters).queryAllByRole("button")).toHaveLength(0);
}

/** The host's pause: grey bar, letters grey. Continuar and Space resume, and the click leaves Space to the game. */
export const TurnPaused: Story = {
  args: {
    state: setPauseReason(game(), "manual", true, Date.now()),
    dispatch: fn(),
  },
  play: async ({ canvasElement, args }) => {
    await expect(
      within(canvasElement).queryByRole("button", { name: /fura.*fila/i }),
    ).toBeNull();
    await expectLettersOff(canvasElement);
    const resume = await expectPausedLine(canvasElement);
    await userEvent.click(resume);
    await expect(document.body).toHaveFocus();
    await userEvent.keyboard(" ");
    await expect((args.dispatch as ReturnType<typeof fn>).mock.calls).toEqual(
      Array(2).fill([{ type: "setPause", reason: "manual", paused: false }]),
    );
  },
};

export const TimerAtZero: Story = {
  args: { state: game({ seconds: -1 }) },
};

export const LetterLimited: Story = {
  args: {
    state: game({
      settings: { maxWrongLetters: 1 },
      playerOverrides: { nina: { wrongLetters: 1, hand: [block] } },
    }),
  },
  play: ({ canvasElement }) => expectLettersOff(canvasElement),
};

/** Enter opens the guess, then the letters go into its input. */
async function typeGuess(canvasElement: HTMLElement, letters: string) {
  await userEvent.keyboard("{Enter}");
  const input = await within(canvasElement).findByLabelText(
    t("ui-word-guess-input.input"),
  );
  await waitFor(() => expect(input).toHaveFocus());
  // userEvent's typing doesn't reach this sr-only input; a change event does.
  fireEvent.change(input, { target: { value: letters } });
}

export const Guessing: Story = {
  play: async ({ canvasElement }) => {
    await typeGuess(canvasElement, "QU");
  },
};

const bet: ActiveEffect = {
  id: 8,
  card: "all-or-nothing",
  from: "nina",
  on: "nina",
  sinceRound: 1,
  spent: false,
  slot: 1,
};
/** Nina's turn with played Doubles, on closed tiles that show what a letter earns. */
const doubled = (count: number, state?: Partial<GameState>) =>
  game({
    playerOverrides: { nina: { hand: [xRay] } },
    state: {
      ...state,
      effects: [
        ...Array.from({ length: count }, (_, i) => ({
          ...bet,
          id: i + 1,
          card: "double" as const,
          slot: 0,
        })),
        ...(state?.effects ?? []),
      ],
    },
  });

export const DoublePoints: Story = {
  args: { state: doubled(1) },
  play: pointsAre("+2"),
};
export const DoublePointsFour: Story = {
  args: { state: doubled(2) },
  play: pointsAre("+4"),
};
export const DoublePointsPaused: Story = {
  args: { state: setPauseReason(doubled(1), "manual", true, Date.now()) },
  play: pointsAre("+2"),
};
export const DoublePointsBesideBet: Story = {
  args: { state: doubled(1, { effects: [bet] }) },
  play: pointsAre("+2"),
};
/** A bet alone raises no letter. */
export const BetNoPoints: Story = {
  args: { state: doubled(0, { effects: [bet] }) },
  play: pointsAre(""),
};
export const DoubleCursedNoPoints: Story = {
  args: {
    state: doubled(1, {
      effects: [{ ...bet, id: 9, card: "curse", from: "bia" }],
    }),
  },
  play: pointsAre(""),
};
export const DoubleCutInNoPoints: Story = {
  args: {
    state: doubled(1, { phase: { kind: "cutInGuess", player: "davi" } }),
  },
  play: pointsAre(""),
};
export const DoublePositionPickNoPoints: Story = {
  args: {
    state: doubled(1, {
      phase: {
        kind: "choosingPosition",
        play: { player: "nina", card: "x-ray" },
      },
    }),
  },
  play: pointsAre(""),
};
export const DoublePointsLetterPick: Story = {
  args: {
    state: doubled(1, {
      phase: {
        kind: "choosingLetter",
        play: { player: "nina", card: "banned-letter" },
      },
    }),
  },
  play: pointsAre("+2"),
};
/** None while a guess is typed, and all back at once when it is cancelled. */
export const DoubleGuessCancelled: Story = {
  args: { state: doubled(1) },
  play: async ({ canvasElement }) => {
    await typeGuess(canvasElement, "Q");
    await expect(tilePoints(canvasElement)).toBe("");
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(tilePoints(canvasElement)).toBe("+2"));
  },
};

export const GuessReady: Story = {
  play: async ({ args, canvasElement }) => {
    await typeGuess(canvasElement, "QUIJ");
    const check = within(canvasElement).getByRole("button", {
      name: new RegExp(`^${t("ui-host-controls.check")}`),
    });
    await expect(check).toBeEnabled();
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};

/** After a click on Apagar, Enter still checks the guess, not Apagar again. */
export const EraseThenCheck: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await typeGuess(canvasElement, "QUIX");
    await userEvent.click(
      canvas.getByRole("button", {
        name: new RegExp(`^${t("ui-host-controls.erase")}`),
      }),
    );
    const input = canvas.getByLabelText(t("ui-word-guess-input.input"));
    await expect(input).toHaveFocus();
    await expect(input).toHaveValue("QUI");
    fireEvent.change(input, { target: { value: "QUIJ" } });
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: "guessWord" }),
    );
  },
};

const addToGuess = (canvasElement: HTMLElement, letter: string) =>
  userEvent.click(
    within(canvasElement).getByRole("button", {
      name: t("ui-alphabet.guess", { letter }),
    }),
  );

/** Clicks fill the guess, mixed with typing; a full guess takes no more, and Enter checks it. */
export const GuessByClick: Story = {
  args: {
    state: game({
      state: {
        round: {
          ...round,
          banned: [{ letter: "J", by: "leo" }],
        },
      },
    }),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.keyboard("{Enter}");
    const input = await canvas.findByLabelText(t("ui-word-guess-input.input"));
    await addToGuess(canvasElement, "Q");
    await expect(input).toHaveValue("Q");
    await expect(input).toHaveFocus();
    fireEvent.change(input, { target: { value: "QU" } });
    await addToGuess(canvasElement, "I");
    // Banned by Leo, but the word may hold it.
    await addToGuess(canvasElement, "J");
    await expect(input).toHaveValue("QUIJ");
    // Not buttons any more: a press makes no click, and never calls the letter.
    const letters = within(
      canvas.getByRole("group", { name: t("ui-alphabet.group") }),
    );
    await expect(letters.queryAllByRole("button")).toHaveLength(0);
    await userEvent.click(letters.getByText("Z"));
    await expect(input).toHaveValue("QUIJ");
    await expect(args.dispatch).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    await expect(args.dispatch).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ type: "guessWord" }),
    );
  },
};

/** Pauses the game from the menu, then closes it. */
async function pauseFromMenu(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await userEvent.click(
    canvas.getByRole("button", { name: "Menu da partida" }),
  );
  await userEvent.click(canvas.getByRole("button", { name: "Pausar" }));
  await userEvent.keyboard("{Escape}");
  await expect(canvas.queryByRole("dialog")).toBeNull();
}

/** The typed letters on the word, in order. */
const typedLetters = (canvasElement: HTMLElement) =>
  within(canvasElement)
    .queryAllByRole("img", { name: /, no chute/ })
    .map((tile) => tile.textContent?.charAt(0))
    .join("");

/** The host pauses a half-typed guess: the letters stay, every key but Space is off, and Space goes back to typing. */
export const GuessPaused: Story = {
  render: () => (
    <Playing
      state={game({
        playerOverrides: {
          davi: {
            hand: [{ card: "cut-in", faceUp: true, roundsLeft: null }],
          },
        },
      })}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const label = t("ui-word-guess-input.input");
    const noOffer = () =>
      expect(
        canvas.queryByRole("button", {
          name: /^Davi(?: fura a fila|: Fura-fila indisponível na pausa)$/,
        }),
      ).toBeNull();
    await expect(
      canvas.getByRole("button", { name: "Davi fura a fila" }),
    ).toBeVisible();
    await typeGuess(canvasElement, "QU");
    await pauseFromMenu(canvasElement);

    const paused = async () => {
      await expectPausedLine(canvasElement);
      await expect(typedLetters(canvasElement)).toBe("QU");
      await expect(canvas.queryByLabelText(label)).toBeNull();
      await expect(
        canvas.queryByRole("button", { name: /a letra [A-Z]/ }),
      ).toBeNull();
      await noOffer();
    };
    await paused();
    for (const key of ["i", "{Backspace}", "{Enter}", "{Escape}"]) {
      await userEvent.keyboard(key);
      await paused();
    }

    await userEvent.keyboard(" ");
    const input = canvas.getByLabelText(label);
    await expect(input).toHaveFocus();
    await expect(input).toHaveValue("QU");
    await noOffer();
    fireEvent.change(input, { target: { value: "QUIJ" } });
    await userEvent.click(canvas.getByRole("button", { name: /^Conferir/ }));
    await waitFor(() =>
      expect(canvasElement.querySelector("main")).toHaveAttribute(
        "data-phase",
        "roundEnd",
      ),
    );
  },
};

/** Ctrl Z under the pause hides the Q again: the typed letters no longer fit, so the guess closes. */
export const GuessPausedUndo: Story = {
  // No streak, so the Q earns no card.
  render: () => (
    <Playing state={game({ playerOverrides: { nina: { score: 8 } } })} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const hidden = () => canvas.queryAllByRole("img", { name: /escondida/ });
    const before = hidden().length;
    await userEvent.keyboard("q");
    await waitFor(
      () =>
        expect(
          canvasElement.querySelector('[data-part="held-controls"]'),
        ).toBeNull(),
      { timeout: 4000 },
    );
    await typeGuess(canvasElement, "UI");
    await pauseFromMenu(canvasElement);
    await expectPausedLine(canvasElement);
    await expect(typedLetters(canvasElement)).toBe("UI");

    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(hidden()).toHaveLength(before);
    await expect(typedLetters(canvasElement)).toBe("");
    await expectPausedLine(canvasElement);

    await userEvent.keyboard(" ");
    await expect(
      canvas.getByRole("button", { name: /^Chutar a palavra/ }),
    ).toBeEnabled();
    await expect(
      canvas.queryByLabelText(t("ui-word-guess-input.input")),
    ).toBeNull();
  },
};

/**
 * Calls `letter` for real and reads the panels on every frame, the copy or the
 * real row, until they show `result`. Returns what they showed, in order, and
 * the seconds it took: a slow machine can only make that longer.
 */
async function call(
  canvasElement: HTMLElement,
  letter: string,
  result: string,
) {
  const panels = () => {
    const rows = [
      ...canvasElement.querySelectorAll('[data-part="players"]'),
    ].filter(shown);
    // The current player's panel is the one with the bar.
    const bar = rows[0]?.querySelector('[role="progressbar"]');
    // While the turn passes, the bar rides on the plate, between panels.
    if (bar?.closest('[data-part="plate"]')) return "sliding";
    const current = NAMES.find((name) =>
      [...(rows[0]?.children ?? [])].some(
        (panel) => panel.contains(bar!) && panel.textContent?.includes(name),
      ),
    );
    const more = Number(bar?.getAttribute("aria-valuenow")) > 30;
    return `${rows.length} row, ${current}, ${more ? "over 30 s" : "up to 30 s"}`;
  };
  const { stop } = record(panels);
  const before = panels();
  const start = performance.now();
  await userEvent.keyboard(letter.toLowerCase());
  // The first change, the plate's start included: nothing may move before it.
  await eventually(() => expect(panels()).not.toBe(before));
  const seconds = (performance.now() - start) / 1000;
  await eventually(() => expect(panels()).toBe(result));
  // Until the copy leaves, so a second row would show too.
  await eventually(() =>
    expect(canvasElement.querySelector('[data-part="before"]')).toBeNull(),
  );
  return { seen: stop().filter((frame) => frame !== "sliding"), seconds };
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** The 10 seconds back wait for the letter to land as right. */
export const RightLetterKeepsTheSecret: Story = {
  // Built at render: in `args` the clock would run from the file's load.
  render: () => <Playing state={game({ seconds: 30 })} />,
  play: async ({ canvasElement }) => {
    const result = "1 row, Nina, over 30 s";
    const { seen, seconds } = await call(canvasElement, "Q", result);
    await expect(seen).toEqual(["1 row, Nina, up to 30 s", result]);
    await expect(seconds).toBeGreaterThanOrEqual(RIGHT_SHOWS_AT);
  },
};

/** The next player's panel waits for the letter to show as wrong. */
export const WrongLetterKeepsTheSecret: Story = {
  render: () => <Playing state={game({ seconds: 30 })} />,
  play: async ({ canvasElement }) => {
    const result = "1 row, Davi, over 30 s";
    const { seen, seconds } = await call(canvasElement, "Z", result);
    await expect(seen).toEqual(["1 row, Nina, up to 30 s", result]);
    await expect(seconds).toBeGreaterThanOrEqual(WRONG_SHOWS_AT);
  },
};

/** What the control line shows on top, as the host sees it. */
const line = (canvasElement: HTMLElement) => {
  const box = canvasElement.querySelector("main")!.getBoundingClientRect();
  return document
    .elementsFromPoint(box.x + box.width / 2, box.bottom - 45)
    .find((el) => el.textContent)?.textContent;
};

/** Nina can save her miss: the line offers it only once the letter shows as wrong. */
export const WrongLetterKeepsTheLine: Story = {
  args: {
    state: game({
      playerOverrides: {
        nina: {
          hand: [{ card: "second-chance", faceUp: true, roundsLeft: null }],
        },
      },
    }),
  },
  render: (args) => <Playing {...args} />,
  play: async ({ canvasElement }) => {
    await userEvent.keyboard("z");
    await wait(500);
    await expect(line(canvasElement)).toContain("Chutar a palavra");
    await wait(1200);
    await expect(line(canvasElement)).toContain(
      t("ui-after-miss-prompt.decline"),
    );
    await expect(
      canvasElement.querySelector('[data-part="held-controls"]'),
    ).toBeNull();
  },
};

/** At zero, the line leaves the time-up look only once the letter shows as right. */
export const RightLetterKeepsTheLine: Story = {
  args: { state: game({ seconds: -1 }) },
  render: (args) => <Playing {...args} />,
  play: async ({ canvasElement }) => {
    const timeUp = t("ui-host-controls.timeUp", { name: "Nina" });
    await userEvent.keyboard("q");
    await wait(250);
    await expect(line(canvasElement)).toContain(timeUp);
    await wait(900);
    await expect(line(canvasElement)).not.toContain(timeUp);
  },
};

/** A wrong word guess: Nina's line stays until the plate leaves her, then Davi's takes over for good. Undone and guessed again, it stays again. */
export const WrongGuessKeepsTheLine: Story = {
  args: { state: game({ seconds: -1 }) },
  render: (args) => <Playing {...args} />,
  play: async ({ canvasElement }) => {
    const timeUp = t("ui-host-controls.timeUp", { name: "Nina" });
    const held = () =>
      canvasElement.querySelector('[data-part="held-controls"]');
    const guessWrong = async () => {
      await typeGuess(canvasElement, "ZZZZ");
      await userEvent.keyboard("{Enter}");
      const start = performance.now();
      await expect(held()).not.toBeNull();
      await expect(line(canvasElement)).toContain(timeUp);
      await eventually(() => expect(held()).toBeNull());
      const seconds = (performance.now() - start) / 1000;
      await expect(seconds).toBeGreaterThan(SLIDE.guess - 0.1);
      await expect(line(canvasElement)).not.toContain(timeUp);
    };
    await guessWrong();
    // Past another whole wait: the hold ends only once.
    const { stop } = record(() => held() !== null);
    await wait(SLIDE.guess * 1000 + 300);
    await expect(stop()).toEqual([false]);

    await userEvent.keyboard("{Control>}z{/Control}");
    await expect(line(canvasElement)).toContain(timeUp);
    await guessWrong();
  },
};

export const CursedBlockedOut: Story = {
  args: {
    state: game({
      playerOverrides: { davi: { score: 4, out: true } },
      state: {
        effects: [
          {
            id: 1,
            card: "curse",
            from: "leo",
            on: "bia",
            sinceRound: 1,
            spent: false,
          },
          {
            id: 2,
            card: "block",
            from: "nina",
            on: "rui",
            sinceRound: 1,
            spent: false,
          },
        ],
      },
    }),
  },
};

function PressuredNina() {
  const [state] = useState(() => davisPressure(game(), Date.now(), "nina"));
  return <Playing state={state} />;
}

/** Davi's Pressure just landed on Nina, who plays: the mark, and 5 seconds. */
export const PressuredTurn: Story = { render: () => <PressuredNina /> };

export const FullHand: Story = {
  args: {
    state: game({
      playerOverrides: { nina: { score: 8, hand: [block, xRay, toll] } },
    }),
  },
};

export const EightPlayers: Story = {
  args: {
    state: game({
      names: [
        "Bia",
        "Maria Eduarda Albuquerque",
        "Nina",
        "Davi",
        "Rui",
        "Caio",
        "Lia",
        "Téo",
      ],
    }),
  },
};

export const LongPhrase: Story = {
  args: {
    state: game({
      state: {
        round: makeRound({
          word: "quem não tem cão caça com gato",
          category: "expressions",
          revealed: [1, 2, 7, 8, 13, 14],
          called: ["U", "E", "A"],
          startingPlayer: "bia",
        }),
      },
    }),
  },
};

/** With the shop on there is no streak, so no tray. */
export const ShopOn: Story = {
  args: { state: game({ settings: { shop: true } }) },
};

/** Card details are open: the stage is inert and typing calls no letter. */
export const Covered: Story = {
  args: {
    state: game({
      state: {
        cardDetails: { kind: "hand", owner: "nina", index: 0 },
        pauseReasons: ["cardDetails"],
      },
    }),
  },
  play: async ({ args, canvasElement }) => {
    await expect(canvasElement.querySelector("[inert]")).not.toBeNull();
    await userEvent.keyboard("QZ{Enter} ");
    await expect(args.dispatch).not.toHaveBeenCalled();
  },
};

export const RoundEndGuessed: Story = {
  args: { state: roundEnd({ kind: "guessed", by: "nina" }) },
};

export const RoundEndNobody: Story = {
  args: { state: roundEnd({ kind: "nobody" }) },
};

/** The last round: the button reads "Ver o pódio". */
export const RoundEndBeforePodium: Story = {
  args: {
    state: roundEnd({ kind: "guessed", by: "nina" }, { roundNumber: 5 }),
  },
};

/** The page never holds the hidden word, not even in an attribute. */
export const NoWordInDom: Story = {
  args: {
    state: game({ state: { round: makeRound({ startingPlayer: "bia" }) } }),
  },
  play: async ({ canvasElement }) => {
    // With the guess open too, where the input could leak it.
    await typeGuess(canvasElement, "X");
    const page = document.body.innerHTML.toLowerCase();
    await expect(page).not.toContain("queijo");
    await expect(page).not.toContain("pão");
  },
};

const lobby = makeState({
  phase: { kind: "lobby" },
  round: null,
  turn: null,
  roundNumber: 0,
  settings: { ...defaultSettings, screenMode: "single" },
  players: ["Bia", "Leo", "Nina"].map((name, i) =>
    makePlayer(`p${i + 1}`, { name }),
  ),
  nextId: 4,
});

const act = (state: GameState, action: ActionInput) =>
  reduce(state, { ...action, now: Date.now(), seed: Math.random() });

/** A playable game: every action goes through the engine, as useGame does. */
function LiveGame() {
  const [state, setState] = useState(() => act(lobby, { type: "createGame" }));
  return (
    <>
      <SingleScreen
        state={state}
        dispatch={(action) => setState((s) => act(s, action))}
      />
      <div className="fixed top-2 left-2 z-50 bg-iron-975 px-2 text-brass-300">
        {state.phase.kind}
      </div>
    </>
  );
}

export const Live: Story = {
  render: () => <LiveGame />,
};
