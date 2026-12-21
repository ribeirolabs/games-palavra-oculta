import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, fn, userEvent, waitFor, within } from "storybook/test";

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
import { betGame, expectReason } from "../../fixtures/all-or-nothing-closed";
import { pointsAre } from "../../fixtures/anim-double";
import { SLIDE } from "../../animations/turn-slide.timing";
import { fakeReducedMotion } from "../../fixtures/anim-attack-open";
import { davisPressure } from "../../fixtures/card-pressure-anytime";
import { t } from "../../i18n";
import { undoAria } from "../undo";
import { AdminScreen, type AdminScreenProps } from "./AdminScreen";
import { at, expectPage, viewport } from "./pageCheck";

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
    turn: { player: "nina" },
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
  parameters: { layout: "fullscreen", viewport, leftMs: 45_000 },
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
function PlayFromTurn({ card, davi }: { card: CardId; davi?: CardId }) {
  const [start] = useState(() =>
    startTimer(
      game({
        players: players.map((p) =>
          p.id === "nina"
            ? { ...p, hand: [up(card)] }
            : davi && p.id === "davi"
              ? { ...p, hand: [up(davi)] }
              : { ...p, hand: p.hand.filter((held) => held.faceUp) },
        ),
      }),
      "turnTimer",
      { kind: "turn", owner: "nina", durationMs: 60_000 },
      Date.now(),
    ),
  );
  const [state, setState] = useState(start);
  return (
    <AdminScreen
      state={state}
      dispatch={(action) =>
        setState((s) =>
          action.type === "undo"
            ? { ...start, events: [] }
            : reduce(s, { ...action, now: Date.now(), seed: 1 }),
        )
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
export const PlayPressure: Story = opensPick("pressure", "choosingTarget");
export const PlayXRay: Story = opensPick("x-ray", "choosingPosition");
export const PlayBannedLetter: Story = opensPick(
  "banned-letter",
  "choosingLetter",
);

/** The bright keys a card has just removed. */
const litKeys = (root: HTMLElement) =>
  [
    ...(root.querySelector(`[aria-label="${t("ui-alphabet.group")}"]`)
      ?.children ?? []),
  ].filter((key) => key.getAnimations().length > 0);
const removedKeys = (root: HTMLElement) =>
  within(root).queryAllByRole("img", { name: /: eliminada$/ });

const removeThree = async (root: HTMLElement) => {
  await userEvent.click(
    within(root).getByRole("button", {
      name: t("ui-admin-turn-controls.playCard", {
        card: t("i18n-cards.remove-3-letters.name"),
      }),
    }),
  );
  await expect(removedKeys(root)).toHaveLength(3);
  await expect(litKeys(root)).toEqual(removedKeys(root));
};

/** The removed letters light up, then settle. */
export const LettersRemoved: Story = {
  render: () => <PlayFromTurn card="remove-3-letters" />,
  play: async ({ canvasElement }) => {
    await removeThree(canvasElement);
    await waitFor(() => expect(litKeys(canvasElement)).toEqual([]), {
      timeout: 8000,
    });
    await expect(removedKeys(canvasElement)).toHaveLength(3);
  },
};

/** Calling a letter ends it at once. */
export const LettersRemovedThenCalled: Story = {
  render: LettersRemoved.render,
  play: async ({ canvasElement }) => {
    await removeThree(canvasElement);
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: "Letra V" }),
    );
    await expect(litKeys(canvasElement)).toEqual([]);
    await expect(removedKeys(canvasElement)).toHaveLength(3);
  },
};

/** Pressure from another player ends it, and it doesn't come back with the turn. */
export const LettersRemovedThenPressure: Story = {
  render: () => <PlayFromTurn card="remove-3-letters" davi="pressure" />,
  play: async ({ canvasElement }) => {
    const button = (name: string | RegExp) =>
      within(canvasElement).getByRole("button", { name });
    await removeThree(canvasElement);
    await userEvent.click(
      button(t("wire-cut-in.playsPressure", { name: "Davi" })),
    );
    await expect(litKeys(canvasElement)).toEqual([]);
    await userEvent.click(button(/Nina/));
    await waitFor(() => expect(removedKeys(canvasElement)).toHaveLength(3));
    await expect(litKeys(canvasElement)).toEqual([]);
  },
};

/** An undo ends it too, and playing the card again lights the letters again. */
export const LettersRemovedUndone: Story = {
  render: LettersRemoved.render,
  play: async ({ canvasElement }) => {
    await removeThree(canvasElement);
    await userEvent.click(
      within(canvasElement).getByRole("button", { name: /^Desfazer/ }),
    );
    await expect(litKeys(canvasElement)).toEqual([]);
    await expect(removedKeys(canvasElement)).toEqual([]);
    await removeThree(canvasElement);
  },
};

/** A reload right after the play: the saved state still has the event. */
export const LettersRemovedOnMount: Story = {
  args: {
    state: reduce(game(), {
      type: "playCard",
      player: "nina",
      card: "remove-1-letter",
      now: 0,
      seed: 1,
    }),
  },
  play: async ({ args, canvasElement }) => {
    await expect(args.state.events).toMatchObject([{ kind: "lettersRemoved" }]);
    await expect(removedKeys(canvasElement)).toHaveLength(1);
    await expect(litKeys(canvasElement)).toEqual([]);
  },
};

/** After a letter Nina can still play an advantage and an attack. */
export const AfterALetter: Story = {
  args: {
    state: game({
      players: players.map((p) =>
        p.id === "nina" ? { ...p, hand: [up("double"), up("block")] } : p,
      ),
      turn: { player: "nina" },
    }),
  },
  play: async ({ canvas }) => {
    for (const card of ["double", "block"] as const)
      await expect(
        canvas.getByRole("button", {
          name: t("ui-admin-turn-controls.playCard", {
            card: t(`i18n-cards.${card}.name`),
          }),
        }),
      ).toBeEnabled();
  },
};

/** The word starts hidden; the host clicks to see it and again to hide it. */
export const PrivateWord: Story = {
  play: async ({ canvas, userEvent }) => {
    const toggle = canvas.getByRole("button", {
      name: t("screen-admin.showWord"),
    });
    // Hidden tiles carry no letter at all, not just a hidden one.
    await expect(
      canvas.queryAllByRole("img", { name: /^\p{L}, escondida/u }),
    ).toHaveLength(0);
    for (const tile of canvas.queryAllByRole("img", { name: /escondida/ }))
      await expect(tile.textContent).toMatch(/^\d+$/);
    await userEvent.click(toggle);
    await expect(toggle).toHaveAccessibleName(t("screen-admin.hideWord"));
    await expect(
      canvas.queryAllByRole("img", { name: /^\p{L}, escondida/u }).length,
    ).toBeGreaterThan(0);
    await userEvent.click(toggle);
    await expect(toggle).toHaveAccessibleName(t("screen-admin.showWord"));
  },
};

/** The TV shows the word by now, so the note hides but keeps its space. */
export const RoundEnd: Story = {
  args: {
    state: game({
      phase: { kind: "roundEnd", end: { kind: "guessed", by: "nina" } },
    }),
  },
  play: async ({ canvas }) => {
    const note = canvas.getByText(t("screen-admin.showWord"));
    await expect(note).not.toBeVisible();
    await expect(note.getBoundingClientRect().height).toBeGreaterThan(0);
  },
};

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

/** Eight players at the letter limit, so each turn can be passed at once. */
function PassTurns() {
  const [state, setState] = useState(() =>
    startTimer(
      game({
        players: [
          "Bia",
          "Leo",
          "Nina",
          "Davi",
          "Rui",
          "Caio",
          "Lia",
          "Teo",
        ].map((name) =>
          makePlayer(name.toLowerCase(), {
            name,
            wrongLetters: 3,
            hand: [up("double")],
          }),
        ),
        turn: { player: "teo" },
      }),
      "turnTimer",
      { kind: "turn", owner: "teo", durationMs: 60_000 },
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

/** The list scrolls to the current player: the last one on load, then each next one. */
export const TurnChange960x600: Story = {
  render: () => <PassTurns />,
  globals: at("960x600"),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const name of ["Teo", "Bia", "Leo", "Nina", "Davi", "Rui", "Caio"]) {
      const hand = canvasElement.querySelector(
        `[data-hand="${name.toLowerCase()}"]`,
      )!;
      const row = hand.parentElement!.parentElement!;
      await expect(within(row).getByText("Joga agora")).toBeVisible();
      const list = row.parentElement!.parentElement!.getBoundingClientRect();
      const { top, bottom } = row.getBoundingClientRect();
      await expect(top).toBeGreaterThanOrEqual(list.top - 1);
      await expect(bottom).toBeLessThanOrEqual(list.bottom + 1);
      await userEvent.click(
        canvas.getByRole("button", { name: /^Passar a vez/ }),
      );
    }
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

/**
 * `word` in a window of this size, with the star at `prize`: every tile and
 * the star can be seen whole, in at most two rows, with no word broken.
 */
const whole = (
  word: string,
  prize: number,
  size: Parameters<typeof at>[0],
): Story => ({
  args: {
    state: game({
      round: makeRound({ word, category: "objects", prizePosition: prize }),
    }),
  },
  globals: at(size),
  play: async ({ canvasElement }) => {
    await document.fonts.ready;
    const board = within(canvasElement).getByRole("group", { name: "Palavra" });
    const tiles = within(board).getAllByRole("img");
    await expect(tiles).toHaveLength(word.replace(/[ -]/g, "").length);

    const tops = (els: Iterable<Element>) =>
      new Set([...els].map((el) => (el as HTMLElement).offsetTop)).size;
    await expect(tops(tiles)).toBeLessThanOrEqual(2);
    for (const part of board.children)
      await expect(tops(part.children)).toBeLessThanOrEqual(1);

    const star =
      tiles[
        prize - (word.slice(0, prize).match(/ /g)?.length ?? 0)
      ]!.querySelector("svg")!;
    for (const el of [...tiles, star]) {
      const r = el.getBoundingClientRect();
      const points = [
        [r.left + r.width / 2, r.top + r.height / 2],
        [r.left + 5, r.top + r.height / 2],
        [r.right - 5, r.top + r.height / 2],
        [r.left + r.width / 2, r.bottom - 5],
      ] as const;
      for (const [x, y] of points)
        // The star's box is empty near its edges: only its middle is a point of it.
        if (el !== star || y === points[0][1])
          await expect(
            el
              .closest('[role="img"]')!
              .contains(document.elementFromPoint(x, y)),
          ).toBe(true);
    }
  },
});

/** Ten letters in a row used to lose the last one. */
const tenLetters = (size: Parameters<typeof at>[0]) =>
  whole("computador", 9, size);
export const TenLetterWord960x600: Story = tenLetters("960x600");
export const TenLetterWord1024x768: Story = tenLetters("1024x768");
export const TenLetterWord1440x900: Story = tenLetters("1440x900");
export const TenLetterWord2560x1080: Story = tenLetters("2560x1080");

/** The longest single word in the list. */
const longestWord = (size: Parameters<typeof at>[0]) =>
  whole("liquidificador", 13, size);
export const LongestWord960x600: Story = longestWord("960x600");
export const LongestWord1024x768: Story = longestWord("1024x768");
export const LongestWord1440x900: Story = longestWord("1440x900");
export const LongestWord2560x1080: Story = longestWord("2560x1080");

/** The longest phrase in the list, with the star on the end of its second row. */
const longestPhrase = (size: Parameters<typeof at>[0]) =>
  whole("água mole em pedra dura", 22, size);
export const LongestPhrase960x600: Story = longestPhrase("960x600");
export const LongestPhrase1024x768: Story = longestPhrase("1024x768");
export const LongestPhrase1440x900: Story = longestPhrase("1440x900");
export const LongestPhrase2560x1080: Story = longestPhrase("2560x1080");

/** The same mounted screen: calling a letter swaps the long word for a short one. */
function SwapWord() {
  const withWord = (word: string) =>
    game({ round: makeRound({ word, category: "objects" }) });
  const [word, setWord] = useState("liquidificador");
  return (
    <div data-testid="window">
      <AdminScreen
        state={withWord(word)}
        dispatch={(action) => {
          if (action.type === "callLetter") setWord("sol");
        }}
      />
    </div>
  );
}

/** The tiles follow the page's width and the word, without a new mount. */
export const WordRefits960x600: Story = {
  render: () => <SwapWord />,
  globals: at("960x600"),
  play: async ({ canvas }) => {
    await document.fonts.ready;
    const board = canvas.getByRole("group", { name: "Palavra" });
    const tile = () =>
      within(board).getAllByRole("img")[0]!.getBoundingClientRect().width;
    const page = canvas.getByTestId("window");

    // A background window delays the resize.
    const slow = { timeout: 5000 };

    const long = tile();
    await expect(long).toBeLessThan(56);
    page.style.width = "900px";
    await waitFor(() => expect(tile()).toBeLessThan(long), slow);
    page.style.width = "";
    await waitFor(() => expect(tile()).toBe(long), slow);

    await userEvent.click(canvas.getByRole("button", { name: "Letra B" }));
    await waitFor(() =>
      expect(within(board).getAllByRole("img")).toHaveLength(3),
    );
    await expect(tile()).toBe(56);
  },
};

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

function PressuredNina({ dispatch }: Pick<AdminScreenProps, "dispatch">) {
  const [state] = useState(() => {
    const now = Date.now();
    const turn = startTimer(
      game(),
      "turnTimer",
      { kind: "turn", owner: "nina", durationMs: 60_000 },
      now - 15_000,
    );
    return davisPressure(turn, now, "nina");
  });
  return <AdminScreen state={state} dispatch={dispatch} />;
}

/** Davi's Pressure just landed on Nina, who plays: the mark, and 5 seconds. */
export const PressuredTurn: Story = {
  render: ({ dispatch }) => <PressuredNina dispatch={dispatch} />,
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

const longNames = [
  "Maria Eduarda Albuquerque",
  "João Pedro de Oliveira Santos",
  "Ana Carolina Vasconcelos de Albuquerque",
  "Guilherme Henrique Figueiredo",
  "Maria Fernanda Cavalcanti",
  "Pedro Henrique Wanderley",
  "Luiz Felipe Nascimento",
  "Teresa Cristina Guimarães",
];
const held = (card: CardId, roundsLeft: number): HeldCard => ({
  ...up(card),
  roundsLeft,
});

/** The longest content: eight long names, full hands, a curse, a block and the star at the end of the longest phrase. */
const fullGame = (word = "água mole em pedra dura", prizePosition = 22) =>
  game({
    players: longNames.map((name, i) =>
      makePlayer(`p${i + 1}`, {
        name,
        score: 117 - i,
        roundPoints: 12,
        streak: 2,
        out: i === 4,
        hand: [held("toll", 2), held("remove-3-letters", 1), down()],
      }),
    ),
    settings: {
      ...sampleSettings,
      screenMode: "split",
      maxWrongLetters: 3,
      gameEnd: { kind: "points", target: 50 },
    },
    round: makeRound({
      word,
      category: "expressions",
      called: ["A", "O", "T", "S"],
      banned: [{ letter: "G", by: "p1" }],
      prizePosition,
      startingPlayer: "p1",
    }),
    turn: { player: "p3" },
    effects: [
      effect(1, "curse", "p3"),
      effect(2, "block", "p3"),
      effect(3, "curse", "p1"),
    ],
    lastAction: { type: "callLetter", letter: "S" },
  });

/** The longest content in a window of this size. */
const pageAt = (size: Parameters<typeof at>[0], state = fullGame()): Story => ({
  args: { state },
  globals: at(size),
  play: ({ canvasElement }) => expectPage(canvasElement),
});

/** The gap between the players' rows, where the list is. */
const rowGap = (root: HTMLElement) => {
  const row =
    root.querySelector('[data-hand="p1"]')!.parentElement!.parentElement!
      .parentElement!;
  return (
    row.nextElementSibling!.getBoundingClientRect().top -
    row.getBoundingClientRect().bottom
  );
};

/** In a wide window the columns stop at 1440 px, centered, and the center's content at 860. */
const widePageAt = (size: Parameters<typeof at>[0]): Story => ({
  ...pageAt(size),
  play: async ({ canvas, canvasElement }) => {
    await expectPage(canvasElement);
    const columns = canvasElement.querySelector("main")!.lastElementChild!;
    const { left, right, width } = columns.getBoundingClientRect();
    await expect(width).toBeLessThanOrEqual(1440);
    await expect(left).toBeCloseTo(window.innerWidth - right, 0);

    const center = columns.lastElementChild!;
    const word = canvas.getByRole("group", { name: "Palavra" });
    const content = [
      word.parentElement!,
      ...center.querySelectorAll("button"),
    ].map((el) => el.getBoundingClientRect());
    await expect(
      Math.max(...content.map((r) => r.right)) -
        Math.min(...content.map((r) => r.left)),
    ).toBeLessThanOrEqual(860);
  },
});

export const Page960x600: Story = pageAt("960x600");
/** Eight rows are closer together in a window up to 860 px high. */
export const Page1024x768: Story = {
  ...pageAt("1024x768"),
  play: async ({ canvasElement }) => {
    await expectPage(canvasElement);
    await expect(rowGap(canvasElement)).toBeCloseTo(5);
  },
};
export const Page1440x900: Story = {
  ...pageAt("1440x900"),
  play: async ({ canvasElement }) => {
    await expectPage(canvasElement);
    await expect(rowGap(canvasElement)).toBeCloseTo(6);
  },
};
export const Page2560x1080: Story = widePageAt("2560x1080");
/** A 1440×900 window at 50% zoom. */
export const Page2880x1800: Story = widePageAt("2880x1800");
/** So short that the whole center scrolls. */
export const VeryShort960x450: Story = pageAt("960x450");
/** So narrow that a long word breaks in rows instead of being cut. */
export const BrokenWord480x600: Story = pageAt(
  "480x600",
  fullGame("liquidificador", 13),
);

/** host-panel-responsive-double: Nina played Dobro, and it counts until her turn ends. */
const waiting = (hand: HeldCard[], count = 1, state?: Partial<GameState>) =>
  game({
    players: players.map((p) =>
      p.id === "nina" ? { ...p, hand, roundPoints: 4 } : p,
    ),
    effects: Array.from({ length: count }, (_, i) => ({
      ...effect(i + 1, "double", "nina"),
      from: "nina",
      slot: 0,
    })),
    lastAction: { type: "playCard", player: "nina", card: "double" },
    ...state,
  });

/** Desfazer names the Dobro. It left the player's row: its place in the turn opens its details. */
export const DoubleWaiting1440x900: Story = {
  args: { state: waiting([up("x-ray"), down()]), dispatch: fn() },
  globals: at("1440x900"),
  play: async ({ args, canvas, canvasElement }) => {
    await expect(
      canvas.getByRole("button", { name: "Desfazer · Dobro" }),
    ).toBeEnabled();
    await expectPage(canvasElement);
    await pointsAre("+2")({ canvasElement });
    const row = canvasElement.querySelector<HTMLElement>('[data-hand="nina"]')!;
    await expect(
      within(row).queryByRole("button", { name: "Dobro" }),
    ).toBeNull();
    // Another player holds one too
    const [inTurn, ...more] = canvas
      .getAllByRole("button", { name: "Dobro" })
      .filter((card) => !card.closest("[data-hand]"));
    await expect(more).toHaveLength(0);
    await userEvent.click(inTurn!);
    await expect(args.dispatch).toHaveBeenLastCalledWith({
      type: "openCardDetails",
      details: { kind: "waiting", owner: "nina" },
    });
  },
};

export const DoubleWaiting960x600: Story = {
  ...pageAt("960x600", waiting([up("remove-3-letters"), down()], 2)),
  play: async ({ canvasElement }) => {
    await expectPage(canvasElement);
    await pointsAre("+4")({ canvasElement });
  },
};
/** The longest phrase: the points hang over the row below, and cover no control. */
export const DoubleWaitingLongPhrase960x600: Story = {
  ...pageAt(
    "960x600",
    waiting([up("x-ray")], 1, {
      round: makeRound({
        word: "quem não tem cão caça com gato",
        category: "expressions",
        prizePosition: 13,
      }),
    }),
  ),
  play: async ({ canvasElement }) => {
    await expectPage(canvasElement);
    await pointsAre("+2")({ canvasElement });
  },
};
/** The host's pause keeps the points. */
export const DoubleWaitingPaused: Story = {
  args: { state: waiting([down()], 1, { pauseReasons: ["manual"] }) },
  play: pointsAre("+2"),
};
const curse = effect(9, "curse", "nina");
export const DoubleWaitingCursed: Story = {
  args: {
    state: waiting([down()], 1, {
      effects: [...waiting([]).effects, curse],
    }),
  },
  play: pointsAre(""),
};
export const DoubleWaitingInCutIn: Story = {
  args: {
    state: waiting([down()], 1, {
      phase: { kind: "cutInGuess", player: "davi" },
    }),
  },
  play: pointsAre(""),
};
export const DoubleWaitingInPositionPick: Story = {
  args: {
    state: waiting([down()], 1, {
      phase: {
        kind: "choosingPosition",
        play: { player: "nina", card: "x-ray" },
      },
    }),
  },
  play: pointsAre(""),
};
export const DoubleWaiting2560x1080: Story = widePageAt("2560x1080");
DoubleWaiting2560x1080.args = { state: waiting([up("double"), down()]) };

/** all-or-nothing-closed: Nina's first points clear one reason, and the letter that opens half brings another. */
export const AllOrNothingCloses: Story = {
  render: function Closes({ dispatch }) {
    const [state, setState] = useState(() =>
      betGame("split", { roundPoints: 0 }),
    );
    return (
      <AdminScreen
        state={state}
        dispatch={(action) => {
          dispatch(action);
          setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }));
        }}
      />
    );
  },
  globals: at("1440x900"),
  play: async ({ canvas, canvasElement }) => {
    const bet = () =>
      canvas.getByRole("button", {
        name: t("ui-admin-turn-controls.playCard", {
          card: t("i18n-cards.all-or-nothing.name"),
        }),
      });
    const call = (letter: string) =>
      userEvent.click(
        canvas.getByRole("button", {
          name: t("ui-alphabet.callAdmin", { letter }),
        }),
      );
    await expectReason(canvasElement, "noPoints");
    await expect(bet()).toBeDisabled();
    await call("R");
    await expectReason(canvasElement, null);
    await expect(bet()).toBeEnabled();
    await call("O");
    await expectReason(canvasElement, "half");
    await expect(bet()).toBeDisabled();
    await expectPage(canvasElement);
  },
};

/** all-or-nothing-closed: Nina's bet is on, then the letter O opens half of the word. */
export const BetCloses: Story = {
  render: function Closes({ dispatch }) {
    const [state, setState] = useState(() =>
      betGame("split", { bet: true, hand: [up("x-ray"), down()] }),
    );
    return (
      <AdminScreen
        state={state}
        dispatch={(action) => {
          dispatch(action);
          setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }));
        }}
      />
    );
  },
  args: { dispatch: fn() },
  globals: at("1440x900"),
  play: async ({ canvas, canvasElement }) => {
    const name = t("i18n-cards.all-or-nothing.name");
    // It left the player's row: only its place in the turn shows it.
    const row = canvasElement.querySelector<HTMLElement>('[data-hand="nina"]')!;
    await expect(within(row).queryByRole("button", { name })).toBeNull();
    await expect(canvas.getAllByRole("button", { name })).toHaveLength(1);
    await expect(canvas.getByText("Valendo")).toBeVisible();
    await expect(
      canvas.getByText("Tudo ou nada vale até o fim da vez"),
    ).toBeVisible();
    await expect(canvas.getByText("Vale 42")).toBeVisible();

    await userEvent.click(
      canvas.getByRole("button", {
        name: t("ui-alphabet.callAdmin", { letter: "O" }),
      }),
    );
    await expect(await canvas.findByText("Vale normal")).toBeVisible();
    await expect(canvas.queryByText("Valendo")).toBeNull();
    await expect(canvas.getByText("Metade da palavra já aberta")).toBeVisible();
    await expect(canvas.getByText("Vale 8")).toBeVisible();
    await expectPage(canvasElement);
  },
};

// ---------- The wood slides

/** Bia, Leo and Nina at the letter limit, so the host passes each turn at once. */
const passing = (turn: string | null) => {
  const at = game({
    players: players
      .slice(0, 3)
      .map((p) => ({ ...p, wrongLetters: 3, out: false })),
    turn: turn === null ? null : { player: turn },
    phase:
      turn === null
        ? { kind: "roundEnd", end: { kind: "nobody" } }
        : { kind: "turn" },
  } as Partial<GameState>);
  return turn === null
    ? at
    : startTimer(
        at,
        "turnTimer",
        { kind: "turn", owner: turn, durationMs: 60_000 },
        Date.now(),
      );
};

/** Nina to play, or nobody until "Host" gives her the turn; or `host` does what Host does. */
function Passing({
  turn = "nina",
  host = () => passing("nina"),
}: {
  turn?: string | null;
  host?: (state: GameState) => GameState;
}) {
  const [state, setState] = useState(() => passing(turn));
  return (
    <>
      <AdminScreen
        state={state}
        dispatch={(action) =>
          setState((s) => reduce(s, { ...action, now: Date.now(), seed: 1 }))
        }
      />
      <button
        type="button"
        className="fixed right-0 bottom-0 z-50 bg-iron-975 px-2 text-brass-300"
        onClick={() => setState(host)}
      >
        Host
      </button>
    </>
  );
}

const woodOf = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('[data-row] ~ [aria-hidden="true"]');
const rowOf = (root: HTMLElement, id: string) =>
  root.querySelector<HTMLElement>(`[data-row="${id}"]`)!;
const pass = (root: HTMLElement) =>
  userEvent.click(within(root).getByRole("button", { name: /^Passar a vez/ }));

/** The turn passes from Nina to Bia: the wood goes to Bia's row in 0.3 s, and Bia's row says so at once. */
export const WoodSlides: Story = {
  render: () => <Passing />,
  play: async ({ canvasElement: root }) => {
    const wood = woodOf(root)!;
    await expect(wood.offsetTop).toBe(rowOf(root, "nina").offsetTop);
    await pass(root);
    await expect(
      within(rowOf(root, "bia")).getByText("Joga agora"),
    ).toBeVisible();
    const [glide] = wood.getAnimations();
    await expect(glide?.effect?.getTiming().duration).toBe(SLIDE.admin * 1000);
    glide!.finish();
    await expect(wood.offsetTop).toBe(rowOf(root, "bia").offsetTop);
    await expect(wood.offsetHeight).toBe(rowOf(root, "bia").offsetHeight);
  },
};

/** After a wrong word guess the wood waits 0.6 s, then slides. After a pass it doesn't wait. */
export const WoodWaits: Story = {
  render: () => (
    <Passing
      host={(s) =>
        reduce(s, {
          type: "guessWord",
          guess: "xis",
          now: Date.now(),
          seed: 1,
        })
      }
    />
  ),
  play: async ({ canvasElement: root }) => {
    const wood = woodOf(root)!;
    const { top } = getComputedStyle(wood);
    await userEvent.click(within(root).getByRole("button", { name: "Host" }));
    const [glide] = wood.getAnimations();
    await expect(glide?.effect?.getTiming().delay).toBe(SLIDE.guess * 1000);
    glide!.pause();
    glide!.currentTime = 0;
    await expect(getComputedStyle(wood).top).toBe(top);
    glide!.finish();
    await expect(wood.offsetTop).toBe(rowOf(root, "bia").offsetTop);

    await pass(root);
    const [next] = wood.getAnimations();
    await expect(next?.effect?.getTiming().delay).toBe(0);
  },
};

/** Nobody had the turn: the wood appears on Nina's row, with no motion. */
export const WoodAppears: Story = {
  render: () => <Passing turn={null} />,
  play: async ({ canvasElement: root }) => {
    await expect(woodOf(root)).toBeNull();
    await userEvent.click(within(root).getByRole("button", { name: "Host" }));
    const wood = woodOf(root)!;
    await expect(wood.getAnimations()).toEqual([]);
    await expect(wood.offsetTop).toBe(rowOf(root, "nina").offsetTop);
  },
};

/** The turn passes again mid-slide: the wood goes on from where it is. */
export const WoodChained: Story = {
  render: () => <Passing />,
  play: async ({ canvasElement: root }) => {
    const wood = woodOf(root)!;
    await pass(root);
    wood.getAnimations()[0]!.pause();
    wood.getAnimations()[0]!.currentTime = (SLIDE.admin * 1000) / 2;
    const mid = getComputedStyle(wood).top;
    await pass(root);
    const [glide] = wood.getAnimations();
    await expect((glide!.effect as KeyframeEffect).getKeyframes()[0]!.top).toBe(
      mid,
    );
    glide!.finish();
    await expect(wood.offsetTop).toBe(rowOf(root, "leo").offsetTop);
  },
};

/** Under reduced motion the wood is on the new row at once. */
export const WoodReducedMotion: Story = {
  render: () => <Passing />,
  beforeEach: fakeReducedMotion,
  play: async ({ canvasElement: root }) => {
    const wood = woodOf(root)!;
    await pass(root);
    await expect(wood.getAnimations()).toEqual([]);
    await expect(wood.offsetTop).toBe(rowOf(root, "bia").offsetTop);
  },
};

/** Bia, above Nina, leaves: Nina's row moves up, and the wood with it, with no glide. */
export const WoodFollowsRow: Story = {
  render: () => (
    <Passing
      host={(s) =>
        reduce(s, {
          type: "playerLeaves",
          player: "bia",
          now: Date.now(),
          seed: 1,
        })
      }
    />
  ),
  play: async ({ canvasElement: root }) => {
    const before = rowOf(root, "nina").offsetTop;
    await userEvent.click(within(root).getByRole("button", { name: "Host" }));
    await waitFor(() =>
      expect(root.querySelector('[data-row="bia"]')).toBeNull(),
    );
    const wood = woodOf(root)!;
    await expect(rowOf(root, "nina").offsetTop).toBeLessThan(before);
    await expect(wood.offsetTop).toBe(rowOf(root, "nina").offsetTop);
    await expect(wood.getAnimations()).toEqual([]);
  },
};
