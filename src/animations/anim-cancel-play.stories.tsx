import type { Meta, StoryObj } from "@storybook/react-vite";
import { StrictMode, useState } from "react";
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
  moves,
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
import { BACKDROP, CARD, FADE, HAND_AT, WORD } from "./anim-cancel-play.timing";
import { cardFlight } from "./motion";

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
  // As main.tsx runs the app: effects run twice on mount
  decorators: (Story) => (
    <StrictMode>
      <Story />
    </StrictMode>
  ),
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
const pickCard = '[data-part="picker-card"], [data-part="pick-card"]';
/** Every place the played card shows in: the pick, the flight, the hand. */
const cardsShown = (root: HTMLElement, card: CardId) =>
  [
    ...root.querySelectorAll(`${pickCard}, [data-part="flying-card"]`),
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

/** The hand's other cards, and the Double with its badge. */
const others = (root: HTMLElement, card: CardId) =>
  [...realHand(root)!.querySelectorAll("[aria-label]")].filter(
    (el) =>
      el.closest('[data-part="flying-card"]') === null &&
      el.getAttribute("aria-label") !== t(`i18n-cards.${card}.name`) &&
      el.getAttribute("aria-label") !== t("ui-stage-footer.empty"),
  );

/**
 * Cancelar: one card in every frame, from the pick to its well, and the rest
 * of the hand from its old wells. An attack board shows one word in every
 * frame, from the band to the stage. The other picks fade as one, over the same
 * word and alphabet.
 */
const flies =
  (
    card: CardId,
    cancel: (root: HTMLElement) => Promise<unknown> = undo,
  ): Story["play"] =>
  async ({ canvasElement: root }) => {
    const onBoard = !!root.querySelector('[data-part="picker-card"]');
    const pick = centre(root.querySelector(pickCard)!);
    const before = others(root, card).map(centre);
    const cards = record(() => cardsShown(root, card));
    const words = record(() => (onBoard && scene(root) ? wordsShown(root) : 1));

    await cancel(root);
    await eventually(() => expect(scene(root)).not.toBeNull());
    const flying = root.querySelector('[data-part="flying-card"]')!;
    const pairs = [t("ui-word.board"), t("ui-alphabet.group")].flatMap(
      (label) => {
        const copy = scene(root)!.querySelector(`[aria-label="${label}"]`);
        return copy
          ? [[copy, root.querySelector(`[aria-label="${label}"]`)!]]
          : [];
      },
    );
    const aligned = () => pairs.every(([a, b]) => near(centre(a!), centre(b!)));
    const faded = () =>
      getComputedStyle(scene(root)!.firstElementChild!).opacity;
    seek(root, 0);
    const start = {
      card: centre(flying),
      hand: others(root, card).map(centre),
      aligned: aligned(),
      copy: faded(),
    };
    seek(root, BACKDROP);
    const copy = faded();
    seek(root, (onBoard ? WORD : CARD) - 0.001);
    const end = { card: centre(flying), aligned: aligned() };
    const held = centre(heldCard(root, card)!);
    seek(root, FADE);

    await expect(near(start.card, pick)).toBe(true);
    await expect(start.hand.length).toBe(before.length);
    // In any order: a card that passes the Double is after it now
    await expect(
      start.hand.every((el) => before.some((old) => near(el, old))),
    ).toBe(true);
    await expect(near(end.card, held)).toBe(true);
    await expect(pairs.length).toBeGreaterThan(0);
    await expect(end.aligned).toBe(true);
    await expect(start.aligned).toBe(!onBoard);
    await expect([start.copy, copy]).toEqual(["1", onBoard ? "1" : "0"]);
    await settled(root, card);
    await expect(cards.stop()).toEqual([1]);
    await expect(words.stop()).toEqual([1]);
  };

/** The flight up is over, and the card rests in the pick. */
const settledPick = (root: HTMLElement) =>
  eventually(() => expect(moves(root)).toHaveLength(0));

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

/** Its word and alphabet stay lit while the rest fades. */
export const XRay: Story = {
  args: {
    setup: { hand: ["x-ray", "block"] },
    opened: [playCard("x-ray")],
  },
  play: flies("x-ray"),
};
/** With its tiles as buttons. */
export const XRaySingle: Story = {
  ...single(XRay),
  play: flies("x-ray", pressCancel),
};

export const BannedLetter: Story = {
  args: {
    setup: {
      hand: ["banned-letter", "block"],
      word: "água mole em pedra dura",
      called: "as",
    },
    opened: [playCard("banned-letter")],
  },
  play: flies("banned-letter"),
};
/** With the letters that can't be banned darkened. */
export const BannedLetterSingle: Story = {
  ...single(BannedLetter),
  play: flies("banned-letter", pressCancel),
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

const pausedPick = (story: Story, card: CardId): Story => ({
  args: {
    ...story.args!,
    opened: [playCard(card), pause("manual")],
    single: true,
  },
  play: async (context) => {
    const root = context.canvasElement;
    const asPaused = record(() => {
      const copy = scene(root);
      return copy
        ? copy.textContent.includes(t("ui-x-ray-pick.stopped")) &&
            !copy.querySelector("button")
        : true;
    });
    await flies(card, () => userEvent.keyboard("{Control>}z{/Control}"))!(
      context,
    );
    await expect(asPaused.stop()).toEqual([true]);
  },
});
/** Grey tiles, and no letter to pick. */
export const XRayPausedSingle = pausedPick(XRay, "x-ray");
export const BannedLetterPausedSingle = pausedPick(
  BannedLetter,
  "banned-letter",
);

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
export const XRayPassesDouble: Story = {
  args: {
    setup: { hand: ["x-ray", "double", "block"] },
    opened: [playCard("double"), playCard("x-ray")],
  },
  play: flies("x-ray"),
};

/** Back to a hand of four beside an active Double, whose fourth place opens again. */
export const FirstOfFour: Story = {
  args: {
    setup: { doubles: 1, hand: ["block", "x-ray", "second-chance"] },
    opened: [playCard("block")],
  },
  play: flies("block"),
};
export const FirstOfFourSingle = single(FirstOfFour);
export const LastOfFour: Story = {
  args: {
    setup: { doubles: 1, hand: ["x-ray", "second-chance", "block"] },
    opened: [playCard("block")],
  },
  play: flies("block"),
};
export const XRayOfFour: Story = {
  args: {
    setup: { doubles: 1, hand: ["second-chance", "x-ray", "block"] },
    opened: [playCard("x-ray")],
  },
  play: flies("x-ray"),
};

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
/**
 * Davi's Pressure on Nina's turn: no card flies, it is back in his panel, and
 * her time runs on from where the pick stopped it.
 */
export const OutOfTurnTarget: Story = {
  args: {
    ...Target.args!,
    hands: { davi: [up("pressure")] },
    opened: [{ type: "playCard", player: "davi", card: "pressure" }],
  },
  play: async (context) => {
    const root = context.canvasElement;
    // Seconds of the pick, which her time must not lose
    await new Promise((resolve) => setTimeout(resolve, 2500));
    await snaps((root) =>
      shown(root.querySelector('[data-hand="davi"] [aria-label="Pressão"]')),
    )!(context);
    await expect(root.querySelector(pickCard)).toBeNull();
    await expect(
      Number(
        root
          .querySelector('[role="progressbar"]')
          ?.getAttribute("aria-valuenow"),
      ),
    ).toBeGreaterThanOrEqual(44);
  },
};
export const OutOfTurnTargetSingle = single(OutOfTurnTarget);
/** Davi deflected it to Rui, so Davi is the thief in Nina's turn. */
export const RedirectedSteal: Story = {
  args: {
    ...Steal.args!,
    hands: {
      davi: [down("deflect"), up("toll")],
      rui: [up("cut-in"), down("shield")],
    },
    opened: [
      ...steal,
      { type: "playDefense", card: "deflect" },
      { type: "chooseRedirectTarget", target: "rui" },
      { type: "letAttackThrough" },
    ],
  },
  play: async (context) => {
    await expect(context.canvasElement.querySelector(pickCard)).not.toBeNull();
    await snaps(countdown)!(context);
  },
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
export const XRayFinished: Story = {
  args: {
    ...XRay.args!,
    then: [{ type: "choosePosition", position: 1 }],
  },
  play: snaps((root) => !root.querySelector('[data-part="pick-card"]'), act),
};
/** Desfazer once the position is chosen: the pick is closed, so nothing flies. */
export const XRayFinishedUndone: Story = {
  ...XRayFinished,
  play: async (context) => {
    await act(context.canvasElement);
    await eventually(() =>
      expect(context.canvasElement.querySelector(pickCard)).toBeNull(),
    );
    await snaps(inHand("x-ray"))!(context);
  },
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

// ---------- Cancelar during the flight up

/** Cancelled `seconds` into the flight: nothing jumps, and the hand waits before it goes home. */
const early = (card: CardId, seconds: number): Story["play"] => {
  const opacity = (el: Element | null | undefined) =>
    Number(getComputedStyle(el!).opacity);
  return async ({ canvasElement: root }) => {
    const back = within(root).getByRole("button", { name: "Back" });
    const block = () => centre(heldCard(root, "block")!).x;
    const well = centre(heldCard(root, card)!);
    const home = block();
    const cards = record(() => cardsShown(root, card));
    await act(root);
    await new Promise<void>((resolve) => {
      const wait = () =>
        (cardFlight()?.elapsed ?? 0) >= seconds
          ? resolve()
          : requestAnimationFrame(wait);
      wait();
    });
    const last = {
      card: centre(root.querySelector(pickCard)!),
      veil: opacity(root.querySelector('[data-part="pick-veil"]')),
      block: block(),
    };
    back.click();
    await eventually(() => expect(scene(root)).not.toBeNull());
    const flying = root.querySelector('[data-part="flying-card"]')!;
    seek(root, 0);
    const next = {
      card: centre(flying),
      copy: opacity(scene(root)!.firstElementChild),
      ring: opacity(flying.firstElementChild),
      block: block(),
    };
    seek(root, HAND_AT);
    const waits = block();
    seek(root, CARD - 0.001);
    const end = { card: centre(flying), block: block() };
    seek(root, seconds);

    // A frame or two further up, never back
    await expect(last.card.y - next.card.y).toBeGreaterThan(-1);
    await expect(last.card.y - next.card.y).toBeLessThan(well.y / 4);
    await expect(next.copy - last.veil).toBeGreaterThan(-0.01);
    await expect(next.copy - last.veil).toBeLessThan(0.3);
    await expect(next.ring).toBeCloseTo(next.copy, 2);
    await expect(last.block - next.block).toBeGreaterThan(-1);
    await expect(last.block - next.block).toBeLessThan((home - well.x) / 2);
    await expect(Math.abs(waits - next.block)).toBeLessThan(1);
    await expect(near(end.card, well)).toBe(true);
    await expect(Math.abs(end.block - home)).toBeLessThan(1);
    await settled(root, card);
    await expect(cards.stop()).toEqual([1]);
  };
};

/** While everything still moves. Block passes behind the waiting Double. */
export const EarlyXRay: Story = {
  args: {
    setup: { hand: ["x-ray", "double", "block"] },
    opened: [playCard("double")],
    then: [playCard("x-ray")],
  },
  play: early("x-ray", 0.1),
};
export const EarlyXRaySingle = single(EarlyXRay);
export const EarlyBannedLetter: Story = {
  args: {
    setup: { hand: ["banned-letter", "block"] },
    opened: [],
    then: [playCard("banned-letter")],
  },
  play: early("banned-letter", 0.1),
};
export const EarlyBannedLetterSingle = single(EarlyBannedLetter);
/** From four places, and back to them. */
export const EarlyOfFour: Story = {
  args: {
    setup: { doubles: 1, hand: ["x-ray", "block", "second-chance"] },
    opened: [],
    then: [playCard("x-ray")],
  },
  play: async ({ canvasElement: root }) => {
    const four = others(root, "x-ray").map(centre);
    const back = within(root).getByRole("button", { name: "Back" });
    await act(root);
    await eventually(() =>
      expect(cardFlight()?.elapsed ?? 0).toBeGreaterThan(0.05),
    );
    const last = others(root, "x-ray").map(centre);
    back.click();
    await eventually(() => expect(scene(root)).not.toBeNull());
    seek(root, 0);
    const next = others(root, "x-ray").map(centre);
    seek(root, CARD - 0.001);
    const end = others(root, "x-ray").map(centre);
    seek(root, 0.1);
    // No more than a frame or two of growing between the two reads
    for (const [i, el] of next.entries()) {
      await expect(Math.abs(el.x - last[i]!.x)).toBeLessThan(40);
      await expect(near(end[i]!, four[i]!)).toBe(true);
    }
    await settled(root, "x-ray");
  },
};
/** While only the card still moves. */
export const LateBannedLetterSingle: Story = {
  ...EarlyBannedLetterSingle,
  play: early("banned-letter", 0.35),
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

/** Its slot waits for the band's word with it, and it keeps the focus. */
export const GuessMidSceneSingle: Story = {
  ...TargetSingle,
  play: async ({ canvasElement: root }) => {
    await undo(root);
    await eventually(() => expect(scene(root)).not.toBeNull());
    // Off the story's own button
    (document.activeElement as HTMLElement).blur();
    await userEvent.keyboard("{Enter}");
    const input = document.activeElement;
    await expect(input?.matches("input")).toBe(true);
    await expect(scene(root)).not.toBeNull();
    await expect(shown(input)).toBe(false);
    await eventually(() => expect(scene(root)).toBeNull());
    await expect(document.activeElement).toBe(input);
    await expect(
      getComputedStyle(
        root.querySelector(`[aria-label="${t("ui-word.board")}"]`)!
          .parentElement!,
      ).opacity,
    ).toBe("1");
  },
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
/** Its own flight up starts from the well. */
export const XRayReplayedMidScene: Story = {
  args: { ...XRay.args!, then: [playCard("x-ray")] },
  play: async (context) => {
    await interrupted(async (root) => {
      await expect(cardsShown(root, "x-ray")).toBe(1);
      await settledPick(root);
    })!(context);
    await flies("x-ray")!(context);
  },
};

// ---------- Shapes

export const TallStage = at("1440x1080", Target);
export const WideStage = at("2560x1080", Target);
export const BannedLetterTall = at("1440x1080", BannedLetter);
export const BannedLetterWide = at("2560x1080", BannedLetter);
export const XRayWideSingle = at("2560x1080", XRaySingle);
export const TallStageSingle = at("1280x1024", StealSingle);
/** Eight players, and Nina with a long name. */
export const Crowd: Story = {
  args: { ...Target.args!, setup: { ...Target.args!.setup, crowd: true } },
  play: flies("block"),
};
export const CrowdSingle = single(Crowd);
