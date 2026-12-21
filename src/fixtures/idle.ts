import { expect, waitFor } from "storybook/test";

import { reduce } from "../engine/reduce";
import { startTimer } from "../engine/timer";
import type {
  ActionInput,
  GameState,
  HeldCard,
  ScreenMode,
} from "../engine/types";
import { makePlayer, makeRound, makeState, sampleSettings } from ".";
import { down, up } from "./wire-reaction";

// Games at rest, and how their loops of `src/theme/idle.css` are read, for the
// stories of the idle motion.

export interface IdleSetup {
  players?: 3 | 8;
  /** Nina's held cards. By default a rare, a common and a face-down one. */
  hand?: HeldCard[];
  /** A played Double waits in Nina's first well, and a Tudo ou nada in the next. */
  waiting?: boolean;
  /** Left of her 60 s. */
  seconds?: number;
}

const names = ["Bia", "Nina", "Davi", "Rui", "Leo", "Caio", "Lia", "Teca"];

/** Nina to play, second in the row. The last player is out, still with cards. */
export function idleGame(
  {
    players = 3,
    hand = [up("toll"), up("x-ray"), down("shield")],
    waiting = false,
    seconds = 45,
  }: IdleSetup,
  screenMode: ScreenMode,
  now: number,
): GameState {
  const effect = {
    from: "nina",
    on: "nina",
    sinceRound: 3,
    spent: false,
  } as const;
  return startTimer(
    makeState({
      settings: { ...sampleSettings, screenMode },
      players: names.slice(0, players).map((name, i) =>
        makePlayer(name.toLowerCase(), {
          name,
          score: 5 + i,
          out: i === players - 1,
          hand:
            name === "Nina"
              ? hand
              : [up("block"), down(i % 2 ? "shield" : "reverse"), up("curse")],
        }),
      ),
      round: makeRound({
        word: "aeroporto",
        category: "places",
        called: ["A", "T", "M"],
        revealed: [0, 7],
        prizePosition: 4,
        startingPlayer: "bia",
      }),
      roundNumber: 3,
      turn: { player: "nina" },
      effects: waiting
        ? [
            { ...effect, id: 1, card: "double", slot: 0 },
            { ...effect, id: 2, card: "all-or-nothing", slot: 1 },
          ]
        : [],
      nextId: 100,
    }),
    "turnTimer",
    { kind: "turn", owner: "nina", durationMs: 60_000 },
    now - (60 - seconds) * 1000,
  );
}

export type Step = (state: GameState, now: number) => GameState;

export const act =
  (...actions: ActionInput[]): Step =>
  (state, now) =>
    actions.reduce((s, a) => reduce(s, { ...a, now, seed: 1 }), state);

/** The same change with nothing to play. */
export const silently =
  (step: Step): Step =>
  (state, now) => ({ ...step(state, now), events: [] });

export const pause = (paused: boolean) =>
  act({ type: "setPause", reason: "manual", paused });

/** The idle loops under `root`. */
export const loopsOf = (root: Element) =>
  root
    .getAnimations({ subtree: true })
    .filter(
      (a): a is CSSAnimation =>
        a instanceof CSSAnimation && a.animationName.startsWith("idle-"),
    );

const targetOf = (loop: Animation) =>
  (loop.effect as KeyframeEffect).target as HTMLElement;

/** The elements of a kind that have a loop: `idle-float`, `idle-mini`, `idle-tile`... */
export const moving = (root: Element, kind: string) =>
  loopsOf(root)
    .map(targetOf)
    .filter((el) => el.classList.contains(kind));

export type Amount = "row" | "hand" | "word" | "card" | "turn";

/** How far a kind moves now, from 0 to 1. */
export const amount = (kind: Amount) =>
  Number(
    getComputedStyle(document.documentElement).getPropertyValue(
      `--idle-${kind}`,
    ),
  );

/** Ends the settling or growing under way. The loops follow on the next frame. */
export const finishAmounts = async () => {
  const root = document.documentElement;
  // Starts the transitions of the last change.
  getComputedStyle(root).getPropertyValue("--idle-row");
  for (const change of root.getAnimations()) change.finish();
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
};

/** Where the amounts are going: row, hand, word and card. */
export const settles = async (
  row: number,
  hand: number,
  word: number,
  card = 0,
) => {
  await finishAmounts();
  await expect((["row", "hand", "word", "card"] as const).map(amount)).toEqual([
    row,
    hand,
    word,
    card,
  ]);
};

/** The settling or growing under way takes this long, in ms. */
export const settlingTime = (kind: Amount) => {
  getComputedStyle(document.documentElement).getPropertyValue(`--idle-${kind}`);
  const change = document.documentElement
    .getAnimations()
    .find(
      (a) =>
        a instanceof CSSTransition && a.transitionProperty === `--idle-${kind}`,
    );
  return change?.effect?.getTiming().duration;
};

/** What `read` finds with a loop stopped at `seconds` of its own time, which then goes on. */
export function poseAt<T>(
  el: HTMLElement,
  seconds: number,
  read: (el: HTMLElement) => T,
): T {
  const loops = el
    .getAnimations()
    .filter((a) => a instanceof CSSAnimation && a.animationName);
  const times = loops.map((a) => a.currentTime);
  for (const a of loops) {
    const { delay, duration } = a.effect!.getTiming();
    // A loop later: a time before 0 shows nothing.
    a.currentTime = seconds * 1000 + Number(delay) + Number(duration);
  }
  const value = read(el);
  loops.forEach((a, i) => {
    a.currentTime = times[i]!;
    a.startTime = 0;
  });
  return value;
}

/** The turn to the sides and up or down of a face, in degrees. */
export function anglesOf(el: HTMLElement) {
  const m = new DOMMatrix(getComputedStyle(el).transform);
  // rotateY(a) rotateX(b): m13 is -sin a, m11 cos a, m23 cos a sin b and m22 cos b.
  return {
    side: (Math.atan2(-m.m13, m.m11) * 180) / Math.PI,
    up: (Math.atan2(m.m23 / m.m11, m.m22) * 180) / Math.PI,
  };
}

/** For `beforeEach`: nothing moves at rest, so a story can measure what turns. */
export const still = () => {
  const style = document.createElement("style");
  style.textContent = `:root { transition: none !important; ${["row", "hand", "word", "card"].map((kind) => `--idle-${kind}: 0 !important;`).join(" ")} }`;
  document.head.append(style);
  return () => style.remove();
};

/** Checks on the next frames until it holds. */
export const soon = (check: () => void | Promise<void>) =>
  waitFor(check, { timeout: 15_000, interval: 16 });
