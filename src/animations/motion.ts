import {
  placeAt,
  placesOf,
  wellOf,
  type Places,
  type Waiting,
} from "../components/StageFooter/wells";
import type { CardId, Letter, PlayerId } from "../engine/types";
import { t } from "../i18n";
import { BACKDROP_IN, FLY_UP } from "./anim-card-play.timing";
import {
  DROP,
  SCORE_POP,
  TOSS,
  TOSS_LANDS,
  TOSS_UP,
} from "./anim-played-card.timing";
import {
  POINTS_CHANGE,
  POINTS_IN,
  POINTS_OUT,
  pointsGap,
} from "./anim-tile-points.timing";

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
      const animation = target?.animate(keyframes, {
        delay: at * 1000,
        duration: duration * 1000,
        easing,
        fill,
      });
      if (animation) running.push(animation);
      return animation;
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

export const centre = ({ x, y, w, h }: Box) => ({ x: x + w / 2, y: y + h / 2 });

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

export type Play = ReturnType<typeof timeline>["play"];

/** A played card waits this far out of its well. */
export const LIFTED = 28;
/** And a bet that no longer counts, this far. */
export const SETTLED = 8;

/** The art of a card at this box. */
export const artOf = ({ x, y, w }: Box): Box => {
  const k = w / 186;
  return { x: x + 55 * k, y: y + 51 * k, w: 76 * k, h: 76 * k };
};

/** The word says no: it shakes its head. */
export const sayNo = (
  play: Play,
  board: Element | null | undefined,
  at: number,
) =>
  play(
    board,
    [0, 16, -13, 9, -5, 0].map((x) => ({
      translate: `${x}px 0`,
      easing: ease.io,
    })),
    at,
    0.35,
  );

/** The points on the closed tiles under `word`, left to right. */
export const pointsOn = (word: Element | null | undefined) => [
  ...(word?.querySelectorAll('[data-part="tile-points"]') ?? []),
];

/** When the last wave of them starts, on the animations' clock. */
let waveAt = -Infinity;

/** Whether an undo finds them on the word: not before their wave starts. */
export const pointsArrived = () => animationTime() >= waveAt;

/** They arrive one by one, and wait hidden until then. */
export function pointsIn(play: Play, badges: Element[], at: number) {
  waveAt = animationTime() + at * 1000;
  const gap = pointsGap(badges.length);
  badges.forEach((badge, i) =>
    play(
      badge,
      [
        { scale: 0.6, opacity: 0 },
        { scale: 1, opacity: 1 },
      ],
      at + gap * i,
      POINTS_IN,
      ease.back,
    ),
  );
}

/** They have another number. No larger: the tile's edge would cut them. */
export function pointsChange(play: Play, badges: Element[], at: number) {
  for (const badge of badges)
    play(badge, [{ scale: 1.1 }, { scale: 1 }], at, POINTS_CHANGE, ease.io);
}

export function pointsOut(play: Play, badges: Element[], at: number) {
  for (const badge of badges)
    play(
      badge,
      [
        { scale: 1, opacity: 1 },
        { scale: 0.6, opacity: 0 },
      ],
      at,
      POINTS_OUT,
      ease.inn,
    );
}

/** A Double doubles something: its badge swells and comes back. */
export const popBadge = (
  play: Play,
  pile: Element | null | undefined,
  at: number,
) =>
  play(
    pile?.querySelector('[data-part="double-badge"]'),
    [{ scale: 1 }, { scale: 1.2 }, { scale: 1 }],
    at,
    SCORE_POP,
  );

/** A played card is used up: it drops from its `lift` to 40 px under its place, fading. */
export const dropCard = (
  play: Play,
  pile: Element | null | undefined,
  at: number,
  lift = LIFTED,
) =>
  play(
    pile,
    [
      { translate: "0 0", opacity: 1 },
      { translate: `0 ${lift + 40}px`, opacity: 0 },
    ],
    at,
    DROP,
    ease.inn,
  );

/** Its icon, when it doesn't pay, drops with it. */
export const dropIcon = (
  play: Play,
  icon: Element | null | undefined,
  at: number,
) =>
  play(
    icon,
    [
      { transform: "none", opacity: 1 },
      { transform: "translateY(64px)", opacity: 0 },
    ],
    at,
    DROP,
    ease.inn,
  );

/** An icon that pays is tossed into `score`, growing on the way up. */
export function tossIcon(
  play: Play,
  icon: Element | null | undefined,
  score: Element,
  layer: HTMLElement,
  at: number,
) {
  if (!icon) return;
  const [from, to] = [icon, score].map((el) => centre(toLayer(el, layer)));
  play(
    icon,
    [
      { translate: "0 0" },
      { translate: `${to!.x - from!.x}px ${to!.y - from!.y}px` },
    ],
    at,
    TOSS,
    ease.io,
  );
  track(play, icon, { scale: 1 }, [
    [at, TOSS_UP, { scale: 2.1 }, ease.out],
    [at + TOSS_UP, TOSS - TOSS_UP, { scale: 0.7 }, ease.inn],
  ]);
  play(icon, [{ opacity: 1 }, { opacity: 0 }], at + TOSS_LANDS - 0.04, 0.06);
}

/** A bet that stops counting: from its 28 px lift, in full color, to how the hand draws it. */
export const dropBet = (
  play: Play,
  bet: Element | null | undefined,
  at: number,
  duration: number,
) =>
  play(
    bet,
    [{ top: "-28px", filter: "brightness(1) saturate(1)" }, {}],
    at,
    duration,
    ease.io,
  );

/** `letter`'s tile in the first alphabet under `root`: the 26 are in order. */
export const tileOf = (root: HTMLElement, letter: Letter) =>
  root.querySelector(`[role="group"][aria-label="${t("ui-alphabet.group")}"]`)
    ?.children[letter.charCodeAt(0) - "A".charCodeAt(0)];

/** The footer's well where the card at `index` of the current player's hand sits. */
export const handWell = (
  main: HTMLElement,
  index: number,
  waiting: Waiting,
): HTMLElement | undefined =>
  handGroup(main)?.children[wellOf(index, waiting)] as HTMLElement | undefined;

/** The box of a card in a well with this box, in from it as in the footer. */
function inWell({ x, y, w, h }: Box): Box {
  const pad = (w * 6) / 189;
  return { x: x + pad, y: y + pad, w: w - 2 * pad, h: h - 2 * pad };
}

/** Where a card lies in `well`, in `layer`'s canvas px. */
export const cardInWell = (well: HTMLElement, layer: HTMLElement): Box =>
  inWell(toLayer(well, layer));

/** The footer's hand. */
const handGroup = (main: HTMLElement) =>
  main.querySelector<HTMLElement>(
    `[role="group"][aria-label="${t("ui-stage-footer.hand")}"]`,
  );

/**
 * The `i`-th well's box when the hand had `places` of them, which the stage may
 * no longer draw: they share the hand's width, 12 px apart, centred in height.
 */
function oldWell(hand: Box, places: Places, i: number): Box {
  const k = hand.w / 591;
  const w = ((591 - 12 * (places - 1)) / places) * k;
  const h = (w * 252) / 189;
  return {
    x: hand.x + i * (w + 12 * k),
    y: hand.y + (hand.h - h) / 2,
    w,
    h,
  };
}

/** Where the card that left `index` of the hand lay. `held` cards are still in it. */
export function leftFrom(
  main: HTMLElement,
  layer: HTMLElement,
  index: number,
  held: number,
  waiting: Waiting,
): Box | undefined {
  const hand = handGroup(main);
  return hand
    ? inWell(
        oldWell(
          toLayer(hand, layer),
          placesOf(held + 1, waiting),
          wellOf(index, waiting),
        ),
      )
    : undefined;
}

/** The big card of the details that a card is being played from, if any. */
let bigCard: { player: PlayerId; card: CardId; box: Box } | null = null;

/** Records where the big card is, for its scene to start there. Call the result when the details are gone. */
export function playFromDetails(from: NonNullable<typeof bigCard>) {
  bigCard = from;
  return () => {
    bigCard = null;
  };
}

/** Where a card that was just played starts, when it was from its open details. */
export const detailsBox = (player: PlayerId, card: CardId): Box | undefined =>
  bigCard?.player === player && bigCard.card === card ? bigCard.box : undefined;

/** The card that is flying up to the top now, or whose attack board is closing, if any. */
let flight: { start: number; index: number } | null = null;

/**
 * The animations' own clock, in ms. A move started now counts from this frame's
 * time, which is a little before `performance.now()`, so the flight is timed on
 * it too, or a scene that takes over would find the card a frame behind.
 */
const animationTime = () =>
  Number(document.timeline.currentTime ?? performance.now());

/** Records that the card at `index` of the hand just left for its pick. Call the result when its scene ends. */
export function startFlight(index: number) {
  flight = { start: animationTime(), index };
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
    elapsed: (animationTime() - flight.start) / 1000,
    index: flight.index,
  };

/**
 * Where a card flying up is after `elapsed` seconds. `from` is the card's box in
 * its old well (`cardInWell`), not the well's, which is bigger.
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

/** A pick's backdrop under `root` fades in from `at`: the veil, unless one is there already, the text and the card's gold ring. */
export function backdropIn(
  play: Play,
  root: HTMLElement,
  at: number,
  dark = false,
) {
  for (const part of dark ? ["pick-text"] : ["pick-veil", "pick-text"])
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

/** How long the hand takes to open a new place. */
export const GLIDE = 0.25;

/** A name in a hand of four or five places is drawn this much bigger than in one of three. */
const nameSize = (places: Places) => (places > 3 ? 37 / 32 : 1);

/** The Double's badge in a hand of five places, beside the one it has in three and four. */
const badgeSize = (places: Places) => (places === 5 ? 0.784 : 1);

/** The name of a card that flies from the hand or to it has the size it has there on that end. */
export function sizeName(
  play: Play,
  card: Element,
  hand: HandChange,
  at: number,
  duration: number,
  easing: string,
) {
  const out = hand.change === "out";
  const size = nameSize(
    out ? placesBefore(hand) : placesOf(hand.held, hand.waiting),
  );
  if (size === 1) return;
  const frames = [{ scale: size }, { scale: 1 }];
  play(
    card.querySelector('[data-part="card-name"]'),
    out ? frames : frames.reverse(),
    at,
    duration,
    easing,
  );
}

/** One card left the hand or came into it, or `cards` came in, and `held` are in it now. */
export interface HandChange {
  /** The card's place in the hand: before it left, or now that it is in. */
  index: number;
  change: "out" | "in";
  held: number;
  /** How many came in at once, `index` the last of them. Default: one. */
  cards?: number;
  waiting: Waiting;
}

const placesBefore = ({ change, held, cards = 1, waiting }: HandChange) =>
  placesOf(held + (change === "out" ? 1 : -cards), waiting);

/** Whether the hand has more places than before, or fewer. */
export const placesChange = (hand: HandChange) =>
  placesOf(hand.held, hand.waiting) !== placesBefore(hand);

/**
 * The hand's other cards move from where they were before the change. With as
 * many places as before, only the cards move. With more or fewer, the places
 * move and change size with all they hold, and new ones open from the gap.
 * `reached` is how far an earlier move the other way had got.
 */
export function moveHand(
  play: Play,
  main: HTMLElement,
  layer: HTMLElement,
  hand: HandChange,
  at: number,
  duration: number,
  reached = 1,
) {
  const group = handGroup(main);
  if (!group) return;
  const { index, change, held, cards = 1, waiting } = hand;
  const box = toLayer(group, layer);
  const now = placesOf(held, waiting);
  const was = placesBefore(hand);
  const resized = now !== was;

  [...group.children].forEach((well, i) => {
    const place = placeAt(i, waiting);
    const isNew =
      change === "in" && (place === index || (cards > 1 && i >= was));
    const before =
      typeof place === "string" || place < index
        ? i
        : wellOf(change === "out" ? place + 1 : place - 1, waiting);
    const to = toLayer(well, layer);
    if (!resized) {
      const card = well.firstElementChild;
      if (isNew || before === i || !(card instanceof HTMLElement)) return;
      // The card has its own zoom, and its translate is zoomed with it.
      const k = toLayer(card, layer).w / card.offsetWidth;
      const dx = ((oldWell(box, was, before).x - to.x) / k) * reached;
      play(
        card,
        [{ translate: `${dx}px 0px` }, { translate: "0px 0px" }],
        at,
        duration,
        ease.io,
      );
      return;
    }
    const k = to.w / (well as HTMLElement).offsetWidth;
    // A new place opens from between its neighbors.
    const old = oldWell(box, was, isNew ? Math.min(i, was) : before);
    const from = isNew
      ? { x: old.x - 6 * k, y: centre(old).y, w: 0, h: 0 }
      : old;
    const [a, b] = [centre(from), centre(to)];
    const scale = 1 + (from.w / to.w - 1) * reached;
    // Above the next place, as the pile is while nothing moves.
    const zIndex = typeof place === "string" ? "1" : "0";
    play(
      well,
      [
        {
          translate: `${((a.x - b.x) / k) * reached}px ${((a.y - b.y) / k) * reached}px`,
          scale,
          zIndex,
        },
        { translate: "0px 0px", scale: 1, zIndex },
      ],
      at,
      duration,
      ease.io,
    );
    const inside = (name: string, from: Keyframe, rest: Keyframe) => {
      for (const el of well.querySelectorAll(`[data-part="${name}"]`))
        play(el, [from, rest], at, duration, ease.io);
    };
    const name = nameSize(was) / nameSize(now);
    inside("card-name", { scale: 1 + (name - 1) * reached }, { scale: 1 });
    if (typeof place === "number") return;
    // The lift and the second one's offset keep their size, and the badge has its places'.
    const keeps = (x: number, y: number) =>
      `${x * (1 / scale - 1)}px ${y * (1 / scale - 1)}px`;
    inside(
      "waiting-double",
      { translate: keeps(0, -28) },
      { translate: "0 0" },
    );
    inside(
      "waiting-bet",
      { translate: keeps(0, waiting.bet?.closed ? -8 : -28) },
      { translate: "0 0" },
    );
    inside(
      "second-double",
      { translate: keeps(16, -14) },
      { translate: "0 0" },
    );
    const badge = 1 + (badgeSize(was) / badgeSize(now) - 1) * reached;
    // From the card's corner, 22 px inside the badge's.
    const transformOrigin = "calc(100% - 22px) 22px";
    inside(
      "double-badge",
      { scale: badge / scale, transformOrigin },
      { scale: 1, transformOrigin },
    );
  });
}
