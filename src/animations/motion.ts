import { wellOf, type WaitingDouble } from "../components/StageFooter/wells";
import type { Letter } from "../engine/types";
import { t } from "../i18n";
import { BACKDROP_IN, FLY_UP, HAND_SLIDE } from "./anim-card-play.timing";
import { DROP, FLY, SCORE_POP } from "./anim-double.timing";

// Shared timing and placement for the `anim-*` files. Times are in seconds
// and positions in canvas px, as in docs/design/animations/index.html.

/** The design's four easings. */
export const ease = {
  out: "cubic-bezier(0.33, 1, 0.68, 1)",
  io: "cubic-bezier(0.65, 0, 0.35, 1)",
  inn: "cubic-bezier(0.32, 0, 0.67, 0)",
  // The design's 1 + 2.4(p − 1)³ + 1.4(p − 1)², exactly.
  back: "cubic-bezier(0.3333, 1.4667, 0.6667, 1)",
};

/** The design's easings as functions, for the moves drawn frame by frame. */
export const curve = {
  out: (p: number) => 1 - (1 - p) ** 3,
  io: (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2),
  inn: (p: number) => p ** 3,
  back: (p: number) => 1 + 2.4 * (p - 1) ** 3 + 1.4 * (p - 1) ** 2,
};

/** Moves and timers for one effect, all cancelled by `stop()`. */
export function timeline(fill: FillMode = "both") {
  const running: Animation[] = [];
  const timers: ReturnType<typeof setTimeout>[] = [];
  let stopped = false;
  const after = (at: number, fn: () => void) => {
    timers.push(setTimeout(fn, at * 1000));
  };
  return {
    after,
    play(
      target: Element | null | undefined,
      keyframes: Keyframe[],
      at: number,
      duration: number,
      easing = "linear",
    ) {
      if (target)
        running.push(
          target.animate(keyframes, {
            delay: at * 1000,
            duration: duration * 1000,
            easing,
            fill,
          }),
        );
    },
    /** Shows `from`, then counts up to `to`. */
    count(text: Node, from: number, to: number, at: number, duration: number) {
      text.nodeValue = String(from);
      after(at, () => {
        const start = performance.now();
        const step = (now: number) => {
          if (stopped) return;
          const p = Math.min(Math.max(now - start, 0) / 1000 / duration, 1);
          text.nodeValue = String(Math.round(from + (to - from) * curve.io(p)));
          if (p < 1) requestAnimationFrame(step);
        };
        step(start);
      });
    },
    stop() {
      stopped = true;
      running.forEach((animation) => animation.cancel());
      timers.forEach(clearTimeout);
    },
  };
}

/** A move from the current value to `value` over `duration`, from `at`. */
export type Step = [
  at: number,
  duration: number,
  value: Keyframe,
  easing?: string,
];

/**
 * One animation for one element's track, like the design's `to()` calls in a
 * row: it holds between steps, so a later step can't fill back over an earlier
 * one. One per element and property: with fill "both", a later track on the
 * same property would cover an earlier one at every time.
 */
export function track(
  play: ReturnType<typeof timeline>["play"],
  el: Element | null | undefined,
  from: Keyframe,
  steps: Step[],
) {
  // A jump lasts JUMP: two keyframes at one offset would pick the wrong one at the ends.
  const len = (d: number) => Math.max(d, JUMP);
  const t0 = steps[0]![0];
  const last = steps[steps.length - 1]!;
  const span = last[0] + len(last[1]) - t0;
  const frames: Keyframe[] = [];
  let value = from;
  let offset = 0;
  // Rounding can put a step's end an ulp past the next step's start.
  const next = (t: number) =>
    (offset = Math.min(1, Math.max(offset, (t - t0) / span)));
  for (const [at, duration, to, easing = "linear"] of steps) {
    frames.push({ ...value, offset: next(at), easing });
    value = to;
    frames.push({ ...value, offset: next(at + len(duration)) });
  }
  play(el, frames, t0, span);
}

export const reducedMotion = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Where the real screen parts live: the closest `main`. */
export const partsRoot = (el: Element | null): HTMLElement | null =>
  el?.closest("main") ?? null;

/** A box in canvas px. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** `el`'s box in `layer`'s canvas px, with the layer's zoom divided out. */
export function toLayer(el: Element, layer: Element): Box {
  const rect = el.getBoundingClientRect();
  const base = layer.getBoundingClientRect();
  const k = base.width / 1920;
  return {
    x: (rect.x - base.x) / k,
    y: (rect.y - base.y) / k,
    w: rect.width / k,
    h: rect.height / k,
  };
}

/** How much taller than 1080 the layer is: parts pinned to the bottom sit this much lower. */
export const extraHeight = (layer: HTMLElement): number =>
  layer.offsetHeight - 1080;

/**
 * The box `el` would have untransformed: a tilt doesn't inflate it. Call it
 * before the first `play()` on `el`, since its first frames apply at once.
 */
export function home(el: HTMLElement, layer: HTMLElement): Box {
  const { x, y, w, h } = toLayer(el, layer);
  // `currentCSSZoom` is recent; where missing, a factor of 1 is exact inside the layer.
  const zoomOf = (e: HTMLElement) =>
    (e.currentCSSZoom as number | undefined) ?? 1;
  const zoom = zoomOf(el) / zoomOf(layer);
  const width = el.offsetWidth * zoom;
  const height = el.offsetHeight * zoom;
  return {
    x: x + w / 2 - width / 2,
    y: y + h / 2 - height / 2,
    w: width,
    h: height,
  };
}

/** Puts a card measured at `from` on the reference's top-left (x, y), scale and tilt. */
export function place(
  from: Box,
  x: number,
  y: number,
  s: number,
  r = 0,
): Keyframe {
  const dx = x + 93 * s - (from.x + from.w / 2);
  const dy = y + 126 * s - (from.y + from.h / 2);
  return {
    translate: `${dx}px ${dy}px`,
    scale: String((186 * s) / from.w),
    rotate: `${r}deg`,
  };
}

/** Played over this many seconds, linear: one frame every 0.05 s. */
export const SHAKE = 0.25;

/** How long an instant step in a `track` lasts: 1 ms, too short to see. */
export const JUMP = 0.001;

/** The design's camera shake, `a` px wide. */
export const shake = (a: number): Keyframe[] => [
  { translate: "0 0" },
  ...[1, -0.8, 0.5, -0.3, 0].map((m) => ({
    translate: `${a * m}px ${-0.4 * a * m}px`,
  })),
];

/** The stage's parts that a scene covers with the view from before. */
export interface StageParts {
  board?: HTMLElement;
  boardBox?: Box;
  /** The row of panels. */
  row?: HTMLElement;
  players?: Box;
  infoLine?: HTMLElement;
  info?: Box;
  hand?: Box;
  /** The hand and the offers, which already show the action's result. */
  early: Element[];
}

/** Finds them in the real screen, `main`, with their boxes in `layer`. */
export function stageParts(main: HTMLElement, layer: HTMLElement): StageParts {
  const find = (selector: string) =>
    main.querySelector<HTMLElement>(selector) ?? undefined;
  const group = (label: string) =>
    find(`[role="group"][aria-label="${label}"]`);
  const box = (el?: HTMLElement) => el && toLayer(el, layer);
  const board = group(t("ui-word.board"));
  const row = find('[data-part="players"]');
  const infoLine = find('[data-part="info"]');
  const hand = group(t("ui-stage-footer.hand"));
  return {
    board,
    boardBox: box(board),
    row,
    players: box(row),
    infoLine,
    info: box(infoLine),
    hand: box(hand),
    early: [
      ...(hand ? [hand] : []),
      ...main.querySelectorAll(
        '[data-part="after-miss"], [data-part="cut-in"]',
      ),
    ],
  };
}

/** The score in the `index`-th panel of a copied row, by PlayerPanel's TV layout. */
export const panelScore = (copy: Element | null, index: number) =>
  copy?.querySelector<HTMLElement>(
    `[data-part="players"] > :nth-child(${index + 1}) > :first-child > :last-child > :first-child`,
  ) ?? undefined;

type Play = ReturnType<typeof timeline>["play"];

/** A Double that scores: its badge swells, then the pile flies to `to`, landing at `landAt`, and fades there. */
export function flyDouble(
  play: Play,
  pile: HTMLElement | null,
  to: Box,
  layer: HTMLElement,
  landAt: number,
) {
  if (!pile) return;
  const from = toLayer(pile, layer);
  const k = from.w / pile.offsetWidth;
  const dx = (to.x + to.w / 2 - from.x - from.w / 2) / k;
  const dy = (to.y + to.h / 2 - from.y - from.h / 2) / k;
  play(
    pile.querySelector('[data-part="double-badge"]'),
    [{ scale: 1 }, { scale: 1.2 }, { scale: 1 }],
    landAt - FLY - SCORE_POP,
    SCORE_POP,
  );
  play(
    pile,
    [
      { translate: "0 0", scale: 1 },
      // As small as a card that anim-earn-card flies to a panel
      { translate: `${dx}px ${dy}px`, scale: 0.3 },
    ],
    landAt - FLY,
    FLY,
    ease.io,
  );
  play(pile, [{ opacity: 1 }, { opacity: 0 }], landAt - 0.05, 0.06);
}

/** A Double that is lost: the pile drops from its 28 px lift to 40 px under its slot, fading. */
export function dropDouble(play: Play, pile: HTMLElement | null, at: number) {
  play(
    pile,
    [
      { translate: "0 0", opacity: 1 },
      { translate: "0 68px", opacity: 0 },
    ],
    at,
    DROP,
    ease.inn,
  );
}

/** `letter`'s tile in the first alphabet under `root`: the 26 are in order. */
export const tileOf = (root: HTMLElement, letter: Letter) =>
  root.querySelector(`[role="group"][aria-label="${t("ui-alphabet.group")}"]`)
    ?.children[letter.charCodeAt(0) - "A".charCodeAt(0)];

/** The footer's well where the card at `index` of the current player's hand sits. */
export const handWell = (
  main: HTMLElement,
  index: number,
  waiting: WaitingDouble,
): HTMLElement | undefined =>
  main.querySelector<HTMLElement>(
    `[role="group"][aria-label="${t("ui-stage-footer.hand")}"]`,
  )?.children[wellOf(index, waiting)] as HTMLElement | undefined;

/** Where a card lies in `well`, 6 px inside it, in `layer`'s canvas px. */
export function cardInWell(well: HTMLElement, layer: HTMLElement): Box {
  const { x, y, w, h } = toLayer(well, layer);
  return { x: x + 6, y: y + 6, w: w - 12, h: h - 12 };
}

/** The card that is flying up to the top now, or whose attack board is closing, if any. */
let flight: { start: number; index: number } | null = null;

/** Records that the card at `index` of the hand just left for its pick. Call the result when its scene ends. */
export function startFlight(index: number) {
  flight = { start: performance.now(), index };
  return () => {
    flight = null;
  };
}

/**
 * The seconds since the running flight up started, and the hand index the card
 * left. `null` when none is running. A scene that takes over must read it while
 * it first renders: the flight's own cleanup runs right after.
 */
export const cardFlight = (): { elapsed: number; index: number } | null =>
  flight && {
    elapsed: (performance.now() - flight.start) / 1000,
    index: flight.index,
  };

/**
 * Where a card flying up is after `elapsed` seconds. `from` is the card's box in
 * its old well (`cardInWell`), not the well's, which is 6 px bigger on each side.
 */
export function flightBox(from: Box, rest: Box, elapsed: number): Box {
  const p = curve.out(Math.min(elapsed / FLY_UP, 1));
  const mix = (a: number, b: number) => a + (b - a) * p;
  return {
    x: mix(from.x, rest.x),
    y: mix(from.y, rest.y),
    w: mix(from.w, rest.w),
    h: mix(from.h, rest.h),
  };
}

/** The shadow around a card, a ring or a glow, fades in place from `at`. */
export function shadowIn(play: Play, card: Element, at: number) {
  const shadow = getComputedStyle(card).boxShadow;
  play(
    card,
    [
      // The same shadows with every color clear
      { boxShadow: shadow.replace(/[\w-]+\([^)]*\)/g, "transparent") },
      { boxShadow: shadow },
    ],
    at,
    BACKDROP_IN,
    ease.io,
  );
}

/** A pick's backdrop under `root` fades in from `at`: the veil, the text and the card's gold ring. */
export function backdropIn(play: Play, root: HTMLElement, at: number) {
  for (const part of ["pick-veil", "pick-text"])
    play(
      root.querySelector(`[data-part="${part}"]`),
      [{ opacity: 0 }, { opacity: 1 }],
      at,
      BACKDROP_IN,
      ease.io,
    );
  const card = root.querySelector('[data-part="pick-card"]');
  if (card) shadowIn(play, card, at);
}

/** The held cards right of the one that left `index` slide from their old wells, from `at`. */
export function slideHand(
  play: Play,
  main: HTMLElement,
  layer: HTMLElement,
  index: number,
  waiting: WaitingDouble,
  at: number,
) {
  for (let i = index; i < 3; i++) {
    const well = handWell(main, i, waiting);
    const old = handWell(main, i + 1, waiting);
    const card = well?.firstElementChild;
    if (!old || !(card instanceof HTMLElement)) continue;
    // The card has its own zoom, and its translate is zoomed with it.
    const k = toLayer(card, layer).w / card.offsetWidth;
    const dx = (toLayer(old, layer).x - toLayer(well!, layer).x) / k;
    play(
      card,
      [{ translate: `${dx}px 0` }, { translate: "0 0" }],
      at,
      HAND_SLIDE,
      ease.io,
    );
  }
}
