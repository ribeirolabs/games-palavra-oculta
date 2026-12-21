// Timings of the turn passing, in seconds (decision 101), and when it moves.
// Values from VZ in docs/design/animations/index.html, group "Troca de vez".
import { config } from "../engine/config";
import { timeLeft } from "../engine/timer";
import type { PlayerId, PublicGameEvent, PublicView } from "../engine/types";
import { activePlayer } from "../engine/view";
import { ease } from "./motion";
import { showsAt } from "../hooks/useBeforeLetter";

/**
 * The wooden plate goes to the new player in `go`, then dips `hit.y` px and
 * comes back. A look changing fades out in `out` and in over `in`; the new
 * player's starts `at`. The old hand drops card by card, `gap` apart, and the
 * new one rises from `hand`. With nobody on it, the plate falls in `fall`,
 * and the small look and the hand change from `fallSwap`.
 * The admin's wood slides in `admin`; the same player's bar refills in `refill`.
 */
export const SLIDE = {
  go: 0.55,
  out: 0.12,
  in: 0.2,
  at: 0.27,
  hit: { y: 7, down: 0.07, back: 0.2 },
  drop: 0.2,
  rise: 0.3,
  gap: 0.05,
  hand: 0.27,
  fall: 0.4,
  /** In a fall, when the small look goes and the hand rises. */
  fallSwap: 0.2,
  /** How far up the plate falls from, and how far the old hand drops, in px. */
  fallFrom: 250,
  dropBy: 290,
  admin: 0.3,
  refill: 0.3,
} as const;

/** The plate dips as it lands, and comes back: as the turn arrives, and as Second Chance keeps it. */
export const dip = [
  { translate: "0 0", easing: ease.out },
  {
    translate: `0 ${SLIDE.hit.y}px`,
    offset: SLIDE.hit.down / (SLIDE.hit.down + SLIDE.hit.back),
    easing: ease.io,
  },
  { translate: "0 0" },
];

/**
 * The plate going to `to`: from `from`, from above when `from` is null (a
 * fall), or a refill of the bar when `from` is `to`. `start` is on the
 * document's timeline, in ms, or null while it waits for the scenes to end.
 * `bar` (0 to 1) and `seconds` (in the warning only) are the old timer's then.
 * `chained` when it set off before the last one had landed.
 */
export interface TurnSlide {
  from: PlayerId | null;
  to: PlayerId;
  start: number | null;
  bar: number | null;
  seconds: number | null;
  chained: boolean;
}

/** The plate's motion on a view from `useTurnSlide`. */
export const slideOf = (view: PublicView) =>
  (view as PublicView & { slide?: TurnSlide | null }).slide ?? null;

/** The plate changes place: a slide or a fall, not a refill. */
export const moves = (slide: TurnSlide) => slide.from !== slide.to;

/**
 * Who is drawn on the plate: the old player while the slide is held (nobody
 * before a fall), so the look swaps as it sets off.
 */
export const drawnCurrent = <P>(current: P, slide: TurnSlide | null) =>
  slide && moves(slide) && slide.start === null ? slide.from : current;

/** Seconds from `start` until the plate is in its place, or the bar refilled. */
export const travelOf = (slide: TurnSlide) =>
  slide.from === null ? SLIDE.fall : moves(slide) ? SLIDE.go : SLIDE.refill;

/** When the plate is in its place, in ms; null while held. */
export const landsAt = (slide: TurnSlide) =>
  slide.start === null ? null : slide.start + travelOf(slide) * 1000;

/** When it has dipped and come back, in ms; null while held. */
export const endsAt = (slide: TurnSlide) => {
  const lands = landsAt(slide);
  if (lands === null) return null;
  return moves(slide)
    ? lands + (SLIDE.hit.down + SLIDE.hit.back) * 1000
    : lands;
};

const waits = (v: PublicView) =>
  v.players.some((p) => p.waitingDouble || p.waitingAllOrNothing);

/** Seconds until the action's result shows, or null when nothing shows one. */
function showTime(before: PublicView, view: PublicView): number | null {
  const event = view.events.find(
    (e: PublicGameEvent) => showsAt(e, view.events, false) !== null,
  );
  if (!event) return null;
  return showsAt(event, view.events, waits(before) && !waits(view));
}

const timerId = (v: PublicView) => Number(v.turnTimer?.id ?? -1);

/**
 * The plate's motion after `view`, from `slide` and the view `before` it.
 * `now` is on the document's timeline and `clock` on the timers' clock.
 */
export function nextSlide(
  slide: TurnSlide | null,
  before: PublicView,
  view: PublicView,
  now: number,
  clock: number,
  reduced: boolean,
): TurnSlide | null {
  if (reduced || !view.turn || before.phase.kind === "podium") return null;
  const to = view.turn.player;
  const chained =
    slide !== null && moves(slide) && (landsAt(slide) ?? Infinity) > now;
  const fall = (): TurnSlide => ({
    from: null,
    to,
    start: null,
    bar: null,
    seconds: null,
    chained,
  });
  if (view.roundNumber > before.roundNumber) return fall();
  const from = activePlayer(before);
  if (from === undefined) return null;
  if (!view.players.some((p) => p.id === from)) return fall();
  // A new turn for the same player has a higher timer id; the round end has none.
  if (from === to && (!before.turnTimer || timerId(view) <= timerId(before)))
    return slide;
  // A plate still on its way to them goes on; their bar is the plate's.
  if (from === to && chained && slide?.to === to) return slide;

  const shows = showTime(before, view);
  const timer = before.turnTimer;
  const left = timer && timeLeft(timer, clock);
  const seconds = left === null ? null : Math.ceil(left / 1000);
  return {
    from,
    to,
    // A refill with nothing to wait for (Pressure's cap) starts at once.
    start: shows !== null ? now + shows * 1000 : from === to ? now : null,
    bar: timer && left !== null ? left / timer.durationMs : null,
    seconds:
      seconds !== null && seconds <= config.timerWarningSeconds
        ? seconds
        : null,
    chained: from !== to && chained,
  };
}

/**
 * Starts a held slide at `now` once the scenes have nothing left to play for
 * `view` (`idle` is its own events list) and no last-place cards cover it.
 */
export function release(
  slide: TurnSlide | null,
  view: PublicView,
  idle: PublicGameEvent[] | null,
  now: number,
): TurnSlide | null {
  if (
    slide === null ||
    slide.start !== null ||
    idle !== view.events ||
    view.lastPlaceCards !== null
  )
    return slide;
  return { ...slide, start: now };
}

/**
 * Puts animations made for a slide on its time: on the document's timeline
 * from `start`, so a part drawn mid-slide picks it up, or paused at their
 * start while the slide is held.
 */
export function onSlideTime(animations: Animation[], start: number | null) {
  for (const animation of animations)
    if (start === null) {
      animation.pause();
      animation.currentTime = 0;
    } else animation.startTime = start;
}
