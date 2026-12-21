import { useLayoutEffect, useRef } from "react";

import { ease } from "../../animations/motion";
import {
  moves,
  onSlideTime,
  SLIDE,
  travelOf,
  type TurnSlide,
} from "../../animations/turn-slide.timing";
import { config } from "../../engine/config";
import { isPaused, timeLeft } from "../../engine/timer";
import type { PublicTimer } from "../../engine/types";
import { t } from "../../i18n";
import { bar, disc } from "./variants";

interface TurnTimerProps {
  timer: PublicTimer;
  /** From the caller, so a story can show any moment. */
  now: number;
  /** The plate on its way here, or the bar refilling: from `useTurnSlide`. */
  slide?: TurnSlide | null;
}

/**
 * The gold bar at the bottom of the current player's panel. On a slide it
 * goes from the old time to its own, red turning gold, while the old
 * countdown shrinks away; a new one shows as the plate lands.
 */
export function TurnTimer({ timer, now, slide }: TurnTimerProps) {
  const ms = timeLeft(timer, now);
  const seconds = Math.ceil(ms / 1000);
  const paused = isPaused(timer, now);
  const warning = seconds <= config.timerWarningSeconds;
  const percent = (ms / timer.durationMs) * 100;
  const tone = paused ? "grey" : warning ? "red" : "gold";
  const { track, fill } = bar({ tone });
  const glide = slide && slide.bar !== null ? slide : null;
  const old = glide && moves(glide) ? glide.seconds : null;
  // The old turn's red fades into the new gold.
  const red = old !== null && tone !== "red";
  const fillRef = useRef<HTMLDivElement>(null);
  const redRef = useRef<HTMLDivElement>(null);
  const oldRef = useRef<HTMLDivElement>(null);
  const discRef = useRef<HTMLDivElement>(null);
  const glideTo = `${percent}%`;
  useLayoutEffect(() => {
    if (!glide) return;
    const duration = travelOf(glide) * 1000;
    const timing = { duration, easing: ease.io, fill: "backwards" } as const;
    const from = `${glide.bar! * 100}%`;
    const made = [
      fillRef.current?.animate({ width: [from, glideTo] }, timing),
      redRef.current?.animate(
        { width: [from, glideTo], opacity: [1, 0] },
        { ...timing, fill: "forwards" },
      ),
      oldRef.current?.animate(
        { scale: [1, 0] },
        { duration: SLIDE.out * 1000, easing: ease.inn, fill: "forwards" },
      ),
      // A new countdown shows as the plate lands.
      moves(glide) &&
        discRef.current?.animate(
          { opacity: [0, 0] },
          { duration, fill: "backwards" },
        ),
    ].filter((a): a is Animation => !!a);
    onSlideTime(made, glide.start);
    return () => made.forEach((a) => a.cancel());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the bar's width moves with each tick: only the one at the slide's making counts
  }, [glide, red, old, timer.id]);

  return (
    <div className="relative w-full">
      <div
        role="progressbar"
        aria-label={t("ui-turn-timer.bar")}
        aria-valuemin={0}
        aria-valuemax={Math.ceil(timer.durationMs / 1000)}
        aria-valuenow={seconds}
        className={track()}
      >
        <div
          key={timer.id}
          ref={fillRef}
          className={fill()}
          style={{ width: `${percent}%` }}
        />
        {red && (
          <div
            ref={redRef}
            aria-hidden="true"
            className={`absolute top-0 left-0 ${bar({ tone: "red" }).fill()}`}
            style={{ width: `${percent}%` }}
          />
        )}
        {paused && !warning && (
          // Above the warning there is no disc, so the bar's tip carries the pause sign (single-screen).
          <div
            aria-hidden="true"
            className="absolute top-0.5 -ml-4.25 flex gap-1.25"
            style={{ left: `${percent}%` }}
          >
            <div className="h-3 w-1.5 bg-cream-145 ring-2 ring-ink" />
            <div className="h-3 w-1.5 bg-cream-145 ring-2 ring-ink" />
          </div>
        )}
      </div>
      {old !== null && (
        <div
          ref={oldRef}
          aria-hidden="true"
          className="absolute inset-x-0 top-0 origin-[50%_40px]"
        >
          <Countdown seconds={old} paused={paused} />
        </div>
      )}
      {warning && (
        <div ref={discRef}>
          <Countdown seconds={seconds} paused={paused} />
        </div>
      )}
    </div>
  );
}

/** The round countdown that hangs from the bar in the last seconds. */
function Countdown({ seconds, paused }: { seconds: number; paused: boolean }) {
  const { svg, ring, face } = disc({ tone: paused ? "grey" : "red" });
  return (
    <div
      role="timer"
      aria-label={t(
        paused ? "ui-turn-timer.discPaused" : "ui-turn-timer.disc",
        { n: seconds },
      )}
      className="absolute -top-2.5 left-1/2 z-10 size-25 -translate-x-1/2"
    >
      <svg aria-hidden="true" viewBox="0 0 100 100" className={svg()}>
        <circle cx="50" cy="50" r="50" className="fill-ink" />
        <circle cx="50" cy="50" r="48.5" className={ring()} />
        <circle cx="50" cy="50" r="45" className="fill-ink" />
        <circle cx="50" cy="50" r="43" className={face()} />
      </svg>
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center font-ui text-[74px] leading-25 font-bold text-cream-50"
      >
        {seconds}
      </div>
      {paused && (
        <div
          aria-hidden="true"
          className="absolute -right-1.5 -bottom-1.5 flex size-7.5 items-center justify-center gap-1 rounded-full bg-ink"
        >
          <div className="h-3.5 w-1 bg-cream-300" />
          <div className="h-3.5 w-1 bg-cream-300" />
        </div>
      )}
    </div>
  );
}
