import { expect, userEvent, waitFor, within } from "storybook/test";

import { DROP } from "../animations/anim-played-card.timing";
import { panelScore } from "../animations/motion";
import { positionsOf } from "../engine/word";
import { startTimer } from "../engine/timer";
import type {
  ActiveEffect,
  CardId,
  DefenseCardId,
  GameState,
  Letter,
  PlayerId,
  ScreenMode,
} from "../engine/types";
import { t } from "../i18n";
import { makePlayer, makeRound, makeState, sampleSettings } from ".";
import { finishAmounts } from "./idle";
import { down, up } from "./wire-reaction";

// Games with an active Double or Tudo ou nada, and what their scenes show, for the stories of
// anim-played-card, anim-double and anim-letter.

export interface DoubleSetup {
  /** Doubles already active. */
  doubles?: number;
  /** The well the Doubles wait in. */
  doubleSlot?: number;
  /** Nina's played Tudo ou nada waits in this well. */
  betSlot?: number;
  /** Letters in a row, of the three that give a card. */
  streak?: number;
  /** Nina's held cards. */
  hand?: CardId[];
  /** Instead of "aeroporto". */
  word?: string;
  /** Letters already called on the word. */
  called?: string;
  prizePosition?: number;
  cursed?: boolean;
  /** Only Nina still plays, with one wrong guess left. */
  alone?: boolean;
  /** Nina has one wrong guess left. */
  lastGuess?: boolean;
  /** Nina's points of this round, in her 17. */
  roundPoints?: number;
  /** Nina picks X-Ray's position. */
  picking?: boolean;
  /** Nina's clock is at zero. */
  timeUp?: boolean;
  /** Eight players, and Nina with a long name. */
  crowd?: boolean;
  /** Davi's defense, instead of his other cards. */
  defense?: DefenseCardId;
}

/** Nina to play with 17 points, 4 of them from this round. */
export function doubleGame(
  {
    doubles = 1,
    doubleSlot = 0,
    betSlot,
    streak = 1,
    hand = ["x-ray"],
    word = "aeroporto",
    called = "aotms",
    prizePosition,
    cursed = false,
    alone = false,
    lastGuess = alone,
    roundPoints = 4,
    picking = false,
    timeUp = false,
    crowd = false,
    defense,
  }: DoubleSetup,
  screenMode: ScreenMode,
  now: number,
): GameState {
  const letters = [...called.toUpperCase()] as Letter[];
  const others = { out: alone };
  const effect = (
    id: number,
    card: CardId,
    from: PlayerId,
    slot?: number,
  ): ActiveEffect => ({
    id,
    card,
    from,
    on: "nina",
    sinceRound: 3,
    spent: false,
    slot,
  });
  return startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode },
      players: [
        makePlayer("bia", { name: "Bia", score: 14, ...others }),
        makePlayer("leo", { name: "Leo", score: 9, ...others }),
        makePlayer("nina", {
          name: crowd ? "Maria Eduarda Albuquerque" : "Nina",
          score: 17,
          roundPoints,
          streak,
          wrongGuesses: lastGuess ? 1 : 0,
          hand: hand.map(up),
        }),
        // Next: a hand that differs from Nina's, with a Cut In to offer
        makePlayer("davi", {
          name: "Davi",
          score: 6,
          hand: defense ? [down(defense)] : [up("toll"), up("block")],
          ...others,
        }),
        makePlayer("rui", {
          name: "Rui",
          score: 12,
          hand: [up("cut-in"), down("shield")],
          ...others,
        }),
        ...(crowd ? ["Caio", "Lia", "Teca"] : []).map((name) =>
          makePlayer(name.toLowerCase(), { name, score: 8, ...others }),
        ),
      ],
      round: makeRound({
        word,
        category: "places",
        called: letters,
        revealed: letters.flatMap((l) => positionsOf(word, l)),
        prizePosition: prizePosition ?? null,
        startingPlayer: "bia",
      }),
      roundNumber: 3,
      turn: { player: "nina" },
      phase: picking
        ? {
            kind: "choosingPosition",
            play: { player: "nina", card: "x-ray" },
          }
        : { kind: "turn" },
      effects: [
        ...Array.from({ length: doubles }, (_, i) =>
          effect(i + 1, "double", "nina", doubleSlot),
        ),
        ...(betSlot === undefined
          ? []
          : [effect(8, "all-or-nothing", "nina", betSlot)]),
        ...(cursed ? [effect(9, "curse", "leo")] : []),
      ],
      nextId: 100,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - (timeUp ? 61_000 : 15_000),
  );
}

/** Visible, at its own opacity and its parents'. */
export const shown = (el: Element | null | undefined) =>
  !!el?.checkVisibility({ opacityProperty: true, visibilityProperty: true });

const hands = (root: HTMLElement) => [
  ...root.querySelectorAll(`[aria-label="${t("ui-stage-footer.hand")}"]`),
];
/** The stage's own parts, not the scene's copies. */
export const realHand = (root: HTMLElement) => hands(root)[0];
export const realPile = (root: HTMLElement) =>
  realHand(root)?.querySelector('[data-part="waiting-double"]');
/** The played Tudo ou nada. */
export const realBet = (root: HTMLElement) =>
  realHand(root)?.querySelector<HTMLElement>('[data-part="waiting-bet"]');
/** The Double in the old hand's copy. */
export const oldPile = (root: HTMLElement) =>
  root.querySelector('[data-part="before"] [data-part="waiting-double"]');
export const offers = (root: HTMLElement) =>
  root.querySelector('[data-part="after-miss"], [data-part="cut-in"]');
export const results = (root: HTMLElement) =>
  root.querySelector('[data-part="round-end"]');

/** The cards in the stage's hand, the waiting Double too, by name. */
export const handCards = (root: HTMLElement) =>
  new Map(
    [...(realHand(root)?.querySelectorAll("[aria-label]") ?? [])]
      // Not an empty well
      .filter((el) => el.matches("button, [role=group]"))
      .map((el) => [el.getAttribute("aria-label"), el as HTMLElement]),
  );
/** A named part of the pick on the stage, or of a scene's copy while that is the only one. */
export const part = (root: HTMLElement, name: string) =>
  root.querySelector<HTMLElement>(`[data-part="${name}"]`);

/** What `read` finds on `el` in the first frame of its moves, and its place's. Default: its box. */
export function atStart(el: HTMLElement): DOMRect;
export function atStart<T>(el: HTMLElement, read: (el: HTMLElement) => T): T;
export function atStart(
  el: HTMLElement,
  read: (el: HTMLElement) => unknown = (el) => el.getBoundingClientRect(),
) {
  const running: Animation[] = [];
  const hand = `[aria-label="${t("ui-stage-footer.hand")}"]`;
  for (let e: Element | null = el; e && !e.matches(hand); e = e.parentElement) {
    // Not the idle loops, which keep the page's time.
    running.push(
      ...e.getAnimations().filter((move) => !(move instanceof CSSAnimation)),
    );
    // Only a card in the hand has a place.
    if (!el.closest(hand)) break;
  }
  const times = running.map((move) => move.currentTime);
  // Some start later in their scene; a negative delay is already on its way.
  const delays = running.map((move) => move.effect?.getTiming().delay ?? 0);
  const first = Math.max(0, Math.min(...delays));
  for (const move of running) move.currentTime = first;
  const value = read(el);
  running.forEach((move, i) => (move.currentTime = times[i]!));
  return value;
}
/** The same place and size, give or take a px. */
export const near = (a: DOMRect, b: DOMRect) =>
  (["x", "y", "width", "height"] as const).every(
    (side) => Math.abs(a[side] - b[side]) < 1,
  );
/** The scenes' running moves. The turn's clock has a CSS transition of its own, the idle loops never end, and the cancel window's ring drains on its own. */
export const moves = (root: HTMLElement) =>
  root
    .getAnimations({ subtree: true })
    .filter(
      (move) =>
        !(move instanceof CSSTransition || move instanceof CSSAnimation) &&
        !(move.effect as KeyframeEffect).target?.closest(
          '[data-part="cancel-pill"]',
        ),
    );
/** Waits until the scenes end and no move of theirs left a style behind. */
export const settled = (root: HTMLElement) =>
  eventually(() => expect(moves(root)).toHaveLength(0));

/** Nina's score as the stage shows it: the real one or a scene's. */
export const stageScore = (root: HTMLElement) =>
  [
    ...[...root.querySelectorAll('[data-part="players"]')].map((row) =>
      panelScore(row.parentElement, 2),
    ),
    root.querySelector('[data-part="score"]'),
  ]
    .filter(shown)
    .map((el) => el!.textContent)
    .join("+");

/** What "Palavra vale" says, on the stage's line or a scene's copy. */
export const stageWorth = (root: HTMLElement) =>
  [...root.querySelectorAll('[data-part="info"]')]
    .filter(shown)
    .map((line) => line.querySelector('[data-part="worth-number"]'))
    .map((el) => el!.textContent)
    .join("+");

/** Whether Nina's score is drawn larger than it is, in the real row or a copy. */
export const scoreSwells = (root: HTMLElement) =>
  [...root.querySelectorAll('[data-part="players"]')]
    .map((row) => panelScore(row.parentElement, 2))
    .some((el) => !!el && parseFloat(getComputedStyle(el).scale) > 1);

/** The badges with a closed tile's points that show, on the stage or a scene's copy. */
export const pointBadges = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('[data-part="tile-points"]')].filter(
    shown,
  );
/** The points on the closed tiles that show, once each: "+2", or "" for none. */
export const tilePoints = (root: HTMLElement) =>
  [...new Set(pointBadges(root).map((badge) => badge.textContent))].join();
/** How many closed tiles show them, and whether they are fading. */
const pointsLook = (root: HTMLElement) => {
  const badges = pointBadges(root);
  const fades = badges.some((el) => Number(getComputedStyle(el).opacity) < 1);
  return `${badges.length}${fades ? " fading" : ""}`;
};
/**
 * Runs `play` and checks each text the closed tiles' points had, in order.
 * They never come or go tile by tile: `fades` tells if they faded together.
 */
export const showsPoints =
  <C extends { canvasElement: HTMLElement }>(
    points: string[],
    play: ((context: C) => void | Promise<void>) | undefined,
    fades?: boolean,
  ) =>
  async (context: C) => {
    const root = context.canvasElement;
    const texts = record(() => tilePoints(root));
    const looks = record(() => pointsLook(root));
    await play!(context);
    await eventually(() => expect(texts.seen.at(-1)).toBe(points.at(-1)));
    await expect(texts.stop()).toEqual(points);
    const seen = looks.stop();
    const tiles = seen[0]!;
    if (fades !== undefined)
      await expect(seen).toEqual(
        fades ? [tiles, `${tiles} fading`, "0"] : [tiles, "0"],
      );
  };

/** They arrive one by one, left to right, once the played icon has landed. */
export const pointsArrive =
  (points: string, tiles: number) =>
  async ({ canvasElement: root }: { canvasElement: HTMLElement }) => {
    const texts = record(() => tilePoints(root));
    const counts = record(() => pointBadges(root).length);
    const early = record(
      () => shown(part(root, "flying-icon")) && tilePoints(root) !== "",
    );
    let first = 0;
    let last = 0;
    const times = record(() => {
      const count = pointBadges(root).length;
      if (count > 0) first ||= performance.now();
      if (count === tiles) last ||= performance.now();
      // In the document's order, so the ones that show are the first ones.
      return [...root.querySelectorAll('[data-part="tile-points"]')]
        .map((badge) => (shown(badge) ? "x" : "-"))
        .join("");
    });
    await act(root);
    await eventually(() => expect(counts.seen.at(-1)).toBe(tiles));
    await settled(root);
    await expect(texts.stop()).toEqual(["", points]);
    const seen = counts.stop();
    await expect(seen.length).toBeGreaterThan(Math.min(tiles, 4) - 1);
    await expect(seen).toEqual([...seen].sort((a, b) => a - b));
    for (const look of times.stop()) await expect(look).toMatch(/^x*-*$/);
    await expect(early.stop()).toEqual([false]);
    // The last one starts 0.16 s after the first at most, give or take slow frames.
    await expect(last - first).toBeLessThan(300);
  };

/** For `play`: the closed tiles show these points, or none. */
export const pointsAre =
  (points: "" | `+${number}`) =>
  async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    await expect(tilePoints(canvasElement)).toBe(points);
  };

/** A board's letters, without the points on its closed tiles. */
export function wordText(board: Element) {
  const word = board.cloneNode(true) as Element;
  for (const badge of word.querySelectorAll('[data-part="tile-points"]'))
    badge.remove();
  return word.textContent;
}

/** The letters on the boards that show. */
export const stageWord = (root: HTMLElement) =>
  [...root.querySelectorAll(`[aria-label="${t("ui-word.board")}"]`)]
    .filter(shown)
    .map(wordText)
    .join("+");

/** Reads the screen on every frame until `stop()`, which returns each new value in order. */
export function record<T>(read: () => T) {
  const seen: T[] = [];
  let frame = 0;
  const tick = () => {
    const value = read();
    if (seen.at(-1) !== value) seen.push(value);
    frame = requestAnimationFrame(tick);
  };
  tick();
  return {
    seen,
    stop: () => {
      cancelAnimationFrame(frame);
      return seen;
    },
  };
}

/** Whether a click reaches the button: not while the held line covers it. */
const clickable = (root: HTMLElement, name: string) => {
  const button = within(root).queryByRole("button", { name });
  if (!button) return false;
  const { x, y, width, height } = button.getBoundingClientRect();
  return button.contains(
    document.elementFromPoint(x + width / 2, y + height / 2),
  );
};
/** Short of its last frames: the scene and the held line end on two timers. */
export const clearlyThere = (pile: Element | null | undefined) =>
  shown(pile) && Number(getComputedStyle(pile!).opacity) > 0.9;

/** The host's line offers Second Chance with the stage's real hand, not after a drop. */
export async function offersAtOnce(root: HTMLElement) {
  await act(root);
  await eventually(() => {
    expect(shown(offers(root))).toBe(true);
    expect(shown(realPile(root))).toBe(true);
  });
  const at = performance.now();
  await eventually(() =>
    expect(clickable(root, t("wire-after-miss.use"))).toBe(true),
  );
  await expect(performance.now() - at).toBeLessThan(DROP * 1000 * 0.7);
}

/** Plays the story's next action. */
export const act = async (root: HTMLElement) => {
  // A card the story before left may still be settling, and these are measured.
  if (!root.querySelector(".idle-shown")) await finishAmounts();
  await userEvent.click(within(root).getByRole("button", { name: "Host" }));
};
/** The host's Continuar on the streak or prize card shown. */
export const goOn = (root: HTMLElement) =>
  userEvent.click(within(root).getByRole("button", { name: "Continue" }));
export const undo = (root: HTMLElement) =>
  userEvent.click(within(root).getByRole("button", { name: "Back" }));

/** A scene takes seconds, and a background window slows it. */
export const eventually = (check: () => void) =>
  waitFor(check, { timeout: 15_000, interval: 16 });

/** Waits for the Double to show in the old hand, then to leave. */
export async function doubleLeaves(root: HTMLElement) {
  await eventually(() => expect(shown(oldPile(root))).toBe(true));
  await eventually(() => expect(shown(oldPile(root))).toBe(false));
}

/** "Palavra vale" is as wide as its number again, at its own size. */
const worthRests = (root: HTMLElement) =>
  getComputedStyle(part(root, "worth-number")!).scale === "1" &&
  part(root, "worth-number")!.style.width === "";

/** The played card lifts, its icon lands beside the number, and the number counts up from `from` to `to`. */
export const playedCounts =
  (card: "bet" | "waiting", from: number, to: number) =>
  async ({ canvasElement: root }: { canvasElement: HTMLElement }) => {
    const icon = () => part(root, `icon-${card}`);
    const flying = () => part(root, "flying-icon");
    await expect(stageWorth(root)).toBe(String(from));
    const values = record(() => stageWorth(root));
    const touches = record(() => {
      const mark = [flying(), icon()].find(shown);
      if (!mark || mark === flying()) return false;
      return (
        mark.getBoundingClientRect().left <=
        part(root, "worth-number")!.getBoundingClientRect().right
      );
    });
    const twice = record(() => shown(flying()) && shown(icon()));
    await act(root);
    await eventually(() => expect(shown(flying())).toBe(true));
    await eventually(() => expect(shown(icon())).toBe(true));
    await eventually(() => expect(stageWorth(root)).toBe(String(to)));
    await eventually(() => expect(worthRests(root)).toBe(true));
    await settled(root);
    await expect(flying()).toBeNull();
    const seen = values.stop().map(Number);
    await expect(seen[0]).toBe(from);
    await expect(seen.at(-1)).toBe(to);
    await expect(seen.length).toBeGreaterThan(4);
    await expect(seen).toEqual([...seen].sort((a, b) => a - b));
    await expect(touches.stop()).toEqual([false]);
    await expect(twice.stop()).toEqual([false]);
  };

/** Plays the card, then undoes it at rest: its icon flies back and the number counts down from `from` to `to`. */
export const undoneCounts =
  (card: "bet" | "waiting", from: number, to: number) =>
  async ({ canvasElement: root }: { canvasElement: HTMLElement }) => {
    const flying = () => part(root, "flying-icon");
    await act(root);
    await eventually(() => expect(stageWorth(root)).toBe(String(from)));
    await eventually(() => expect(worthRests(root)).toBe(true));
    await settled(root);
    const icon = part(root, `icon-${card}`)!.getBoundingClientRect();
    const values = record(() => stageWorth(root));
    await undo(root);
    await eventually(() => expect(flying()).not.toBeNull());
    // From where the icon was, so nothing jumps.
    await expect(near(atStart(flying()!), icon)).toBe(true);
    await eventually(() => expect(flying()).toBeNull());
    await eventually(() => expect(stageWorth(root)).toBe(String(to)));
    await eventually(() => expect(worthRests(root)).toBe(true));
    await settled(root);
    const seen = values.stop().map(Number);
    await expect(seen[0]).toBe(from);
    await expect(seen.length).toBeGreaterThan(4);
    await expect(seen).toEqual([...seen].sort((a, b) => b - a));
  };

/** How many times the real badge grows, until `stop()`. */
export function badgePops(root: HTMLElement) {
  const big = record(() => {
    const badge = realPile(root)?.querySelector('[data-part="double-badge"]');
    return !!badge && parseFloat(getComputedStyle(badge).scale) > 1;
  });
  return { stop: () => big.stop().filter(Boolean).length };
}

/** Plays the next action: the Double never moves, in the old hand or the real one. */
export async function staysPut(root: HTMLElement) {
  const tops = record(() => {
    const el = [oldPile(root), realPile(root)].find(shown);
    return el ? Math.round(el.getBoundingClientRect().top) : null;
  });
  await act(root);
  await eventually(() => expect(shown(oldPile(root))).toBe(true));
  await eventually(() => expect(oldPile(root)).toBeNull());
  const seen = tops.stop().filter((top) => top !== null);
  await expect(new Set(seen).size).toBe(1);
}
