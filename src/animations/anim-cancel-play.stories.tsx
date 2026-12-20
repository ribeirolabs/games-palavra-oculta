import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { expect, userEvent, within } from "storybook/test";

import { reduce } from "../engine/reduce";
import type {
  ActionInput,
  CardId,
  GameState,
  HeldCard,
  PlayerId,
} from "../engine/types";
import {
  act,
  doubleGame,
  eventually,
  realHand,
  record,
  shown,
  stageWord,
  undo,
  type DoubleSetup,
} from "../fixtures/anim-double";
import { down, up } from "../fixtures/wire-reaction";
import { t } from "../i18n";
import { SingleScreen } from "../screens/single/SingleScreen";
import { TvScreen } from "../screens/tv/TvScreen";
import { followUp, noHistory, restore } from "../storage/history";
import { FADE } from "./anim-cancel-play.timing";

// Developer text, not game text. "Host" plays the story's next action, "Back"
// is Cancelar: the real undo.

interface Game {
  state: GameState;
  history: { state: GameState; at: number }[];
}

/** As useGame keeps the game and its history. */
function step({ state, history }: Game, input: ActionInput): Game {
  const now = Date.now();
  if (input.type === "undo") {
    const entry = history.at(-1);
    return entry
      ? { state: restore(entry, state, now), history: history.slice(0, -1) }
      : { state, history };
  }
  const next = reduce(state, { ...input, now, seed: 1 });
  if (next === state) return { state, history };
  if (noHistory.has(input.type))
    return { state: { ...next, lastAction: state.lastAction }, history };
  return {
    state: next,
    history: followUp.has(input.type)
      ? history
      : [...history, { state, at: now }],
  };
}

interface CancelGameProps {
  setup?: DoubleSetup;
  /** Hands that replace the setup's. */
  hands?: Record<PlayerId, HeldCard[]>;
  /** Played before the story opens, up to the pick. */
  opened: ActionInput[];
  /** Hands changed once the pick is open. */
  late?: Record<PlayerId, HeldCard[]>;
  /** Played one by one by "Host". */
  then?: ActionInput[];
  single?: boolean;
}

const deal = (state: GameState, hands: Record<PlayerId, HeldCard[]> = {}) => ({
  ...state,
  players: state.players.map((p) => ({ ...p, hand: hands[p.id] ?? p.hand })),
});

/** The real screen on an open pick, acted on from outside it. */
function CancelGame({
  setup,
  hands,
  opened,
  late,
  then = [],
  single = false,
}: CancelGameProps) {
  const [game, setGame] = useState<Game>(() => {
    const start = doubleGame(
      { doubles: 0, ...setup },
      single ? "single" : "split",
      Date.now(),
    );
    const open = opened.reduce(step, {
      state: deal(start, hands),
      history: [],
    });
    return { ...open, state: deal(open.state, late) };
  });
  const dispatch = (action: ActionInput) => setGame((g) => step(g, action));
  const [played, setPlayed] = useState(0);
  const next = then[played];

  return (
    <>
      {single ? (
        <SingleScreen state={game.state} dispatch={dispatch} />
      ) : (
        <TvScreen state={game.state} />
      )}
      <div className="fixed top-0 left-0 z-50 flex gap-2 bg-iron-975 px-2 text-brass-300">
        <button
          type="button"
          onClick={() => {
            if (!next) return;
            setPlayed(played + 1);
            dispatch(next);
          }}
        >
          Host
        </button>
        <button type="button" onClick={() => dispatch({ type: "undo" })}>
          Back
        </button>
      </div>
    </>
  );
}

const meta = {
  title: "Animations/CancelPlay",
  component: CancelGame,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof CancelGame>;

export default meta;
type Story = StoryObj<typeof meta>;

const single = (story: Story): Story => ({
  ...story,
  args: { ...story.args!, single: true },
});
const at = (size: string, story: Story): Story => ({
  ...story,
  globals: { viewport: { value: size, isRotated: false } },
});

const playCard = (card: CardId): ActionInput => ({
  type: "playCard",
  player: "nina",
  card,
});
const aim = (target: PlayerId): ActionInput => ({
  type: "chooseTarget",
  target,
});
const pause = (reason: "manual" | "menu"): ActionInput => ({
  type: "setPause",
  reason,
  paused: true,
});
const steal = [playCard("card-steal"), aim("davi")];

const scene = (root: HTMLElement) =>
  root.querySelector('[data-part="cancel-play"]');
const heldCard = (root: HTMLElement, card: CardId) =>
  realHand(root)?.querySelector<HTMLElement>(
    `[aria-label="${t(`i18n-cards.${card}.name`)}"]`,
  );
/** Every place the played card shows in: the pick, the flight, the hand. */
const cardsShown = (root: HTMLElement, card: CardId) =>
  [
    ...root.querySelectorAll(
      '[data-part="picker-card"], [data-part="flying-card"]',
    ),
    heldCard(root, card),
  ].filter(shown).length;
const wordsShown = (root: HTMLElement) => stageWord(root).split("+").length;
const centre = (el: Element) => {
  const { x, y, width, height } = el.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2, width, height };
};
/** Within a pixel, in place and size. */
const near = (
  a: ReturnType<typeof centre>,
  b: ReturnType<typeof centre>,
): boolean =>
  Math.hypot(a.x - b.x, a.y - b.y, a.width - b.width, a.height - b.height) <
  1.5;

/** Moves the running scene to `seconds`, to measure it in one go. */
const seek = (root: HTMLElement, seconds: number) =>
  root
    .querySelector("main")!
    .getAnimations({ subtree: true })
    .filter((a) => !(a instanceof CSSTransition || a instanceof CSSAnimation))
    .forEach((a) => (a.currentTime = seconds * 1000));

/** The hand after its animations are dropped: nothing may stay moved or hidden. */
const settled = async (root: HTMLElement, card: CardId) => {
  await eventually(() => expect(scene(root)).toBeNull());
  await expect(shown(heldCard(root, card))).toBe(true);
  await expect(wordsShown(root)).toBe(1);
  await expect(realHand(root)!.getAnimations({ subtree: true })).toHaveLength(
    0,
  );
};

/**
 * Cancelar: one card and one word in every frame, the card from the pick to
 * its well, the word from the band to the stage, and the rest of the hand from
 * its old wells.
 */
const flies =
  (
    card: CardId,
    cancel: (root: HTMLElement) => Promise<unknown> = undo,
  ): Story["play"] =>
  async ({ canvasElement: root }) => {
    const others = () =>
      [...realHand(root)!.querySelectorAll("[aria-label]")].filter(
        (el) =>
          el.closest('[data-part="flying-card"]') === null &&
          el.getAttribute("aria-label") !== t(`i18n-cards.${card}.name`) &&
          el.getAttribute("aria-label") !== t("ui-stage-footer.empty"),
      );
    const pick = centre(root.querySelector('[data-part="picker-card"]')!);
    const before = others().map(centre);
    const cards = record(() => cardsShown(root, card));
    const words = record(() => (scene(root) ? wordsShown(root) : 1));

    await cancel(root);
    await eventually(() => expect(scene(root)).not.toBeNull());
    const flying = root.querySelector('[data-part="flying-card"]')!;
    const [band, stage] = [
      scene(root)!.querySelector(`[aria-label="${t("ui-word.board")}"]`)!,
      root.querySelector(`[aria-label="${t("ui-word.board")}"]`)!,
    ];
    const held = centre(heldCard(root, card)!);
    const word = centre(stage);
    seek(root, 0);
    const start = { card: centre(flying), hand: others().map(centre) };
    seek(root, 0.599);
    const end = { card: centre(flying), word: centre(band) };
    seek(root, FADE);

    await expect(near(start.card, pick)).toBe(true);
    await expect(start.hand.length).toBe(before.length);
    // In any order: a card that passes the Double is after it now
    await expect(
      start.hand.every((el) => before.some((old) => near(el, old))),
    ).toBe(true);
    await expect(near(end.card, held)).toBe(true);
    await expect(near(end.word, word)).toBe(true);
    await settled(root, card);
    await expect(cards.stop()).toEqual([1]);
    await expect(words.stop()).toEqual([1]);
  };

/** No scene, up to `done` and some frames after it. */
const snaps =
  (
    done: (root: HTMLElement) => boolean,
    change: (root: HTMLElement) => Promise<unknown> = undo,
  ): Story["play"] =>
  async ({ canvasElement: root }) => {
    const scenes = record(() => !!scene(root));
    await change(root);
    await eventually(() => expect(done(root)).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 100));
    await expect(scenes.stop()).toEqual([false]);
  };

const pressCancel = (root: HTMLElement) =>
  userEvent.click(within(root).getByRole("button", { name: /Cancelar/ }));

// ---------- Each pick cancelled

/** The first of three: the two to its right make room. */
export const Target: Story = {
  args: {
    setup: { hand: ["block", "x-ray", "toll"] },
    opened: [playCard("block")],
  },
  play: flies("block"),
};
/** With its number chips, turn time and Cancelar. */
export const TargetSingle: Story = {
  ...single(Target),
  play: flies("block", pressCancel),
};

export const Steal: Story = {
  args: { setup: { hand: ["card-steal", "x-ray"] }, opened: steal },
  play: flies("card-steal"),
};
export const StealSingle: Story = {
  ...single(Steal),
  play: flies("card-steal", pressCancel),
};

/** A guard state: no action leaves the pick open with nothing to take. */
export const StealNothingSingle: Story = {
  args: { ...Steal.args!, late: { davi: [up("x-ray")] }, single: true },
  play: flies("card-steal", pressCancel),
};

/** A pause carried into the pick: the copy is paused too, with no Cancelar. */
export const PausedSingle: Story = {
  args: {
    ...Target.args!,
    opened: [playCard("block"), pause("manual")],
    single: true,
  },
  play: async (context) => {
    const root = context.canvasElement;
    const cancels = record(() =>
      scene(root)?.textContent.includes(t("ui-target-picker.cancel")),
    );
    const paused = record(() =>
      scene(root)?.textContent.includes(t("ui-target-picker.turnPaused")),
    );
    await flies("block", () => userEvent.keyboard("{Control>}z{/Control}"))!(
      context,
    );
    await expect(cancels.stop()).not.toContain(true);
    await expect(paused.stop()).not.toContain(false);
  },
};

// ---------- The hand

export const MiddleCard: Story = {
  args: {
    setup: { hand: ["x-ray", "block", "toll"] },
    opened: [playCard("block")],
  },
  play: flies("block"),
};
/** Nothing else moves. */
export const LastCard: Story = {
  args: {
    setup: { hand: ["x-ray", "toll", "block"] },
    opened: [playCard("block")],
  },
  play: flies("block"),
};
/** Double waits in the middle well: X-Ray moves two wells, behind it. */
export const PassesDouble: Story = {
  args: {
    setup: { hand: ["block", "double", "x-ray"] },
    opened: [playCard("double"), playCard("block")],
  },
  play: flies("block"),
};
export const PassesDoubleSingle = single(PassesDouble);

// ---------- Nothing plays

const inHand = (card: CardId) => (root: HTMLElement) =>
  shown(heldCard(root, card));
const countdown = (root: HTMLElement) => !!root.querySelector('[role="timer"]');

export const StealFinished: Story = {
  args: {
    ...Steal.args!,
    then: [{ type: "chooseSteal", from: "davi", card: "block" }],
  },
  play: snaps(inHand("block"), act),
};
/** The card that comes is the one that was played, but it was earned. */
export const StealTakesCardSteal: Story = {
  args: {
    ...Steal.args!,
    hands: { davi: [up("card-steal")] },
    then: [{ type: "chooseSteal", from: "davi", card: "card-steal" }],
  },
  play: snaps(inHand("card-steal"), act),
};
export const StealBackToCountdown: Story = {
  args: {
    ...Steal.args!,
    hands: { davi: [up("toll"), down("shield")] },
    opened: [...steal, { type: "letAttackThrough" }],
  },
  play: snaps(countdown),
};
export const RedirectBackToCountdown: Story = {
  args: {
    ...Target.args!,
    hands: { davi: [down("deflect")] },
    opened: [
      playCard("block"),
      aim("davi"),
      { type: "playDefense", card: "deflect" },
    ],
  },
  play: snaps(countdown),
};
/** Card Steal goes back to Nina, but nobody cancelled. */
export const TargetLeaves: Story = {
  args: { ...Steal.args!, then: [{ type: "playerLeaves", player: "davi" }] },
  play: snaps(inHand("card-steal"), act),
};
/** Only this query is faked, and only while the story runs. */
export const ReducedMotion: Story = {
  args: Target.args!,
  beforeEach: () => {
    const real = window.matchMedia;
    window.matchMedia = (query) =>
      query === "(prefers-reduced-motion: reduce)"
        ? ({ matches: true } as MediaQueryList)
        : real.call(window, query);
    return () => {
      window.matchMedia = real;
    };
  },
  play: snaps(inHand("block")),
};

// ---------- The host acts mid-scene

/** Cancels, then plays the next action under the running scene, which goes at once. */
const interrupted =
  (check: (root: HTMLElement) => Promise<unknown>): Story["play"] =>
  async ({ canvasElement: root }) => {
    await undo(root);
    await eventually(() => expect(scene(root)).not.toBeNull());
    within(root).getByRole("button", { name: "Host" }).click();
    // Well before its own end
    await new Promise((resolve) => setTimeout(resolve, 50));
    await expect(scene(root)).toBeNull();
    await check(root);
  };

/** The letter's own scene plays, then the stage is all there. */
export const LetterMidScene: Story = {
  args: { ...Target.args!, then: [{ type: "callLetter", letter: "E" }] },
  play: interrupted(async (root) => {
    await eventually(() =>
      expect(root.querySelector('[data-part="before"]')).not.toBeNull(),
    );
    await eventually(() =>
      expect(root.querySelector('[data-part="before"]')).toBeNull(),
    );
    await eventually(() => expect(wordsShown(root)).toBe(1));
    await expect(shown(heldCard(root, "block"))).toBe(true);
  }),
};
export const LetterMidSceneSingle = single(LetterMidScene);

export const MenuMidSceneSingle: Story = {
  args: { ...Target.args!, then: [pause("menu")], single: true },
  play: interrupted((root) => settled(root, "block")),
};

/** The list is back, and Cancelar works again. */
export const ReplayedMidScene: Story = {
  args: { ...Target.args!, then: [playCard("block")] },
  play: async (context) => {
    await interrupted(async (root) => {
      await expect(cardsShown(root, "block")).toBe(1);
    })!(context);
    await flies("block")!(context);
  },
};
export const ReplayedMidSceneSingle = single(ReplayedMidScene);

// ---------- Shapes

export const TallStage = at("1440x1080", Target);
export const WideStage = at("2560x1080", Target);
export const TallStageSingle = at("1280x1024", StealSingle);
/** Eight players, and Nina with a long name. */
export const Crowd: Story = {
  args: { ...Target.args!, setup: { ...Target.args!.setup, crowd: true } },
  play: flies("block"),
};
export const CrowdSingle = single(Crowd);
