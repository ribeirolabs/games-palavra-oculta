import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, within } from "storybook/test";

import { defaultSettings } from "../../engine/actions/lobby";
import { reduce } from "../../engine/reduce";
import { startTimer } from "../../engine/timer";
import type {
  ActiveEffect,
  CardId,
  GameState,
  HeldCard,
  Player,
} from "../../engine/types";
import {
  makePlayer,
  makeRound,
  makeState,
  sampleSettings,
} from "../../fixtures";
import { expectFit } from "../../hooks/fitCheck";
import { t } from "../../i18n";
import { undoAria } from "../undo";
import { AdminScreen, type AdminScreenProps } from "./AdminScreen";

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
  makePlayer("leo", {
    name: "Leo",
    score: 9,
    hand: [up("card-steal")],
    wrongGuesses: 1,
    wrongLetters: 1,
    streak: 2,
  }),
  makePlayer("nina", {
    name: "Nina",
    score: 17,
    hand: [up("remove-1-letter"), up("block"), down()],
    streak: 1,
  }),
  makePlayer("davi", { name: "Davi", score: 6, hand: [down("reverse")] }),
  makePlayer("rui", {
    name: "Rui",
    score: 12,
    hand: [up("x-ray")],
    wrongGuesses: 2,
    out: true,
  }),
];

const effect = (id: number, card: CardId, on: string): ActiveEffect => ({
  id,
  card,
  from: "leo",
  on,
  sinceRound: 1,
  spent: false,
});

/** Nina to play in split mode. "salvador" with four letters hidden: Vale 8. The clock is set by `Fresh`. */
function game(overrides?: Partial<GameState>): GameState {
  return makeState({
    settings: { ...sampleSettings, screenMode: "split", maxWrongLetters: 3 },
    players,
    round: makeRound({
      word: "salvador",
      category: "places",
      revealed: [0, 1, 2, 4],
      called: ["S", "A", "L", "E", "I"],
      prizePosition: 6,
      startingPlayer: "bia",
    }),
    turn: { player: "nina", lettersCalled: 0, guesses: 0, cardsPlayed: 0 },
    roundNumber: 3,
    nextId: 10,
    ...overrides,
  });
}

/** Starts the turn clock at the story's first render with `leftMs` of 60 s left, so it never runs out while Storybook stays open. */
function Fresh({
  state,
  dispatch,
  leftMs,
}: AdminScreenProps & { leftMs: number }) {
  const [fresh] = useState(() => {
    if (!state.turn) return state;
    const now = Date.now();
    const started = startTimer(
      state,
      "turnTimer",
      { kind: "turn", owner: state.turn.player, durationMs: 60_000 },
      now - (60_000 - leftMs),
    );
    const timer = started.turnTimer;
    // A paused clock keeps its full duration; show `leftMs` there too.
    return timer?.endsAt === null
      ? { ...started, turnTimer: { ...timer, remainingMs: leftMs } }
      : started;
  });
  return <AdminScreen state={fresh} dispatch={dispatch} />;
}

const meta = {
  title: "Screens/Admin",
  component: AdminScreen,
  parameters: { layout: "fullscreen", leftMs: 45_000 },
  args: { state: game(), dispatch: fn() },
  render: (args, { parameters }) => (
    <Fresh {...args} leftMs={parameters.leftMs as number} />
  ),
} satisfies Meta<typeof AdminScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The main board: every card Nina can play now has Jogar, Block (needs a target) too; her face-down defense doesn't. */
export const Turn: Story = {
  play: async ({ canvasElement }) => {
    const keys = [...canvasElement.querySelectorAll("[aria-keyshortcuts]")].map(
      (el) => el.getAttribute("aria-keyshortcuts"),
    );
    await expect(keys.sort()).toEqual(["Space", undoAria].sort());
  },
};

/** Plays Nina's card through the engine. Nobody else holds a defense, so an attack lands at once. */
function PlayFromTurn({ card }: { card: CardId }) {
  const [state, setState] = useState(() =>
    startTimer(
      game({
        players: players.map((p) =>
          p.id === "nina"
            ? { ...p, hand: [up(card)] }
            : { ...p, hand: p.hand.filter((held) => held.faceUp) },
        ),
      }),
      "turnTimer",
      { kind: "turn", owner: "nina", durationMs: 60_000 },
      Date.now(),
    ),
  );
  return (
    <AdminScreen
      state={state}
      dispatch={(action) =>
        setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }))
      }
    />
  );
}

/** Jogar on a card that needs a choice opens its pick. */
const opensPick = (card: CardId, phase: GameState["phase"]["kind"]): Story => ({
  render: () => <PlayFromTurn card={card} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", {
        name: t("ui-admin-turn-controls.playCard", {
          card: t(`i18n-cards.${card}.name`),
        }),
      }),
    );
    await expect(canvasElement.querySelector("main")).toHaveAttribute(
      "data-phase",
      phase,
    );
    // The turn made way for the pick, which can be cancelled.
    await expect(
      canvas.getByRole("button", { name: /^Cancelar/ }),
    ).toBeVisible();
  },
});

export const PlayBlock: Story = opensPick("block", "choosingTarget");
export const PlayCurse: Story = opensPick("curse", "choosingTarget");
export const PlayToll: Story = opensPick("toll", "choosingTarget");
export const PlayCardSteal: Story = opensPick("card-steal", "choosingTarget");
export const PlayXRay: Story = opensPick("x-ray", "choosingPosition");
export const PlayBannedLetter: Story = opensPick(
  "banned-letter",
  "choosingLetter",
);

export const TimerAtZero: Story = {
  parameters: { leftMs: 0 },
};

export const Paused: Story = {
  args: { state: game({ pauseReasons: ["manual"] }) },
};

type Dispatched = { mock: { calls: [{ type: string }][] } };
const sent = (dispatch: unknown) =>
  (dispatch as Dispatched).mock.calls.map(([action]) => action);
const pauses = (dispatch: unknown) =>
  sent(dispatch).filter((a) => a.type === "setPause");

/** Space pauses the turn. */
export const SpacePauses: Story = {
  args: { dispatch: fn() },
  play: async ({ args }) => {
    await userEvent.keyboard(" ");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "setPause",
      reason: "manual",
      paused: true,
    });
  },
};

/** Space again resumes it. */
export const SpaceResumes: Story = {
  args: { state: game({ pauseReasons: ["manual"] }), dispatch: fn() },
  play: async ({ args }) => {
    await userEvent.keyboard(" ");
    await expect(args.dispatch).toHaveBeenCalledWith({
      type: "setPause",
      reason: "manual",
      paused: false,
    });
  },
};

/** Card details already pause every timer: Space does nothing until they close. */
export const SpaceUnderCardDetails: Story = {
  args: {
    state: game({ cardDetails: { owner: "nina", index: 1 } }),
    dispatch: fn(),
  },
  play: async ({ args }) => {
    await userEvent.keyboard(" ");
    await expect(pauses(args.dispatch)).toEqual([]);
  },
};

/** A card waiting for a discard choice pauses every countdown (cards.md). */
export const SpaceWithWaitingCard: Story = {
  args: {
    state: game({
      pendingCards: [{ id: 9, player: "nina", card: "curse", source: "prize" }],
    }),
    dispatch: fn(),
  },
  play: async ({ args }) => {
    await userEvent.keyboard(" ");
    await expect(pauses(args.dispatch)).toEqual([]);
  },
};

/** Under the menu Space does nothing, so the pause button shows no chip. */
export const SpaceUnderMenu: Story = {
  args: { state: game({ pauseReasons: ["menu"] }), dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await expect(
      canvasElement.querySelector('[aria-keyshortcuts="Space"]'),
    ).toBeNull();
    await expect(within(canvasElement).queryByText("Espaço")).toBeNull();
    await userEvent.keyboard(" ");
    await expect(pauses(args.dispatch)).toEqual([]);
  },
};

/** A mouse click doesn't keep the focus, so Space pauses instead of judging again. */
export const ClickThenSpace: Story = {
  args: { dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Errou" }),
    );
    await userEvent.keyboard(" ");
    const actions = sent(args.dispatch);
    await expect(actions.filter((a) => a.type === "judgeGuess")).toHaveLength(
      1,
    );
    await expect(actions.at(-1)?.type).toBe("setPause");
  },
};

export const LetterLimited: Story = {
  args: {
    state: game({
      players: players.map((p) =>
        p.id === "nina" ? { ...p, wrongLetters: 3 } : p,
      ),
    }),
  },
};

/** Eight rows scroll in the column; the word and center stay put. */
export const EightPlayers: Story = {
  args: {
    state: game({
      players: [
        ...players,
        makePlayer("caio", { name: "Caio", score: 3, hand: [up("curse")] }),
        makePlayer("lia", { name: "Lia", score: 8 }),
        makePlayer("teo", { name: "Teo", score: 1, hand: [down(), down()] }),
      ],
    }),
  },
};

export const LongNames: Story = {
  args: {
    state: game({
      players: players.map((p) =>
        p.id === "nina" ? { ...p, name: "Maria Eduarda Albuquerque" } : p,
      ),
    }),
  },
};

export const LongPhrase: Story = {
  args: {
    state: game({
      round: makeRound({
        word: "quem não tem cão caça com gato",
        category: "expressions",
        called: ["M", "O"],
        revealed: [3, 7, 11, 15, 23, 24, 29],
      }),
    }),
  },
};

/** Every tile of `word` is inside the word area, so none is clipped. */
const whole = (word: string, category: string): Story => ({
  args: { state: game({ round: makeRound({ word, category }) }) },
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const board = within(canvasElement).getByRole("group", { name: "Palavra" });
    const area = board.parentElement!.parentElement!.getBoundingClientRect();
    const tiles = within(board).getAllByRole("img");
    await expect(tiles).toHaveLength(word.replace(/[ -]/g, "").length);
    for (const tile of tiles) {
      const r = tile.getBoundingClientRect();
      await expect(
        r.left >= area.left - 1 &&
          r.top >= area.top - 1 &&
          r.right <= area.right + 1 &&
          r.bottom <= area.bottom + 1,
      ).toBe(true);
    }
  },
});

/** Ten letters in a row used to lose the last one. */
export const TenLetterWord: Story = whole("computador", "objects");

/** The longest single word in the list. */
export const LongestWord: Story = whole("liquidificador", "objects");

/** The longest phrase in the list. */
export const LongestPhrase: Story = whole(
  "água mole em pedra dura",
  "expressions",
);

export const HintsOff: Story = {
  args: {
    state: game({
      settings: {
        ...sampleSettings,
        screenMode: "split",
        maxWrongLetters: 3,
        hints: false,
      },
    }),
  },
};

export const CursedBlockedOut: Story = {
  args: {
    state: game({
      effects: [
        effect(1, "curse", "nina"),
        effect(2, "block", "davi"),
        effect(3, "curse", "bia"),
        effect(4, "block", "bia"),
      ],
    }),
  },
};

/** With the shop on the view has no streaks, so no trays. */
export const ShopOn: Story = {
  args: {
    state: game({
      settings: {
        ...sampleSettings,
        screenMode: "split",
        maxWrongLetters: 3,
        shop: true,
      },
    }),
  },
};

/** Davi answers Nina's Curse; the center waits for wire-reaction. */
export const Answering: Story = {
  args: {
    state: game({
      phase: {
        kind: "reaction",
        attack: { card: "curse", from: "nina", target: "davi", chain: [] },
      },
    }),
  },
};

/** Nina's Block is open on the TV; the center waits for wire-card-details. */
export const CardOnTv: Story = {
  args: {
    state: game({ cardDetails: { owner: "nina", index: 1 } }),
  },
};

/** Davi buys; the center waits for wire-shop. */
export const ShopBuyer: Story = {
  args: {
    state: game({
      settings: { ...sampleSettings, screenMode: "split", shop: true },
      phase: {
        kind: "shop",
        order: ["rui", "davi", "bia"],
        index: 1,
        option: null,
      },
      turn: null,
    }),
  },
};

const lobby = makeState({
  phase: { kind: "lobby" },
  round: null,
  turn: null,
  roundNumber: 0,
  settings: { ...defaultSettings, screenMode: "split" },
  players: ["Bia", "Leo", "Nina", "Davi", "Rui"].map((name, i) =>
    makePlayer(`p${i + 1}`, { name }),
  ),
  nextId: 6,
});

/** Reduces every action, so a whole word can be played from the admin. */
export const Live: Story = {
  render: function Render() {
    const [state, setState] = useState(() =>
      reduce(lobby, {
        type: "createGame",
        now: Date.now(),
        seed: Math.random(),
      }),
    );
    return (
      <AdminScreen
        state={state}
        dispatch={(action) =>
          setState((s) =>
            reduce(s, { ...action, now: Date.now(), seed: Math.random() }),
          )
        }
      />
    );
  },
};

/** The panel in a window of another shape: it grows up to 2.4:1 and 4:3. */
const fit = (size: string, bands: "none" | "y"): Story => ({
  globals: { viewport: { value: size, isRotated: false } },
  play: ({ canvasElement }) => expectFit(canvasElement, bands),
});

export const Fit1024x768: Story = fit("1024x768", "none");
export const Fit1280x800: Story = fit("1280x800", "none");
export const Fit1366x768: Story = fit("1366x768", "none");
export const Fit1440x1080: Story = fit("1440x1080", "none");
export const Fit1920x1200: Story = fit("1920x1200", "none");
export const Fit2560x1080: Story = fit("2560x1080", "none");
/** Past 4:3: stone bands above and below. */
export const Fit1280x1024: Story = fit("1280x1024", "y");
