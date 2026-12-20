import { useLayoutEffect, useRef } from "react";

import { timeLeft } from "../../engine/timer";
import type { PublicTimer } from "../../engine/types";
import { t } from "../../i18n";
import { geometry, ring, ringTone, type RingSize } from "./variants";

/**
 * How far the arc runs past `now` before it waits for the next one: longer than
 * the 250 ms of `useNow`, short enough to stop in a scene that freezes the clock.
 */
const RUN_MS = 400;

interface CountdownRingProps {
  timer: PublicTimer;
  now: number;
  /** lg 416 (defense), md 250 (after a miss), sm 120 (shop), xs 66 (admin), or what `--ring` says. */
  size: RingSize;
  /** Red at this many seconds or fewer. Default 4. */
  warnSeconds?: number;
  /** xs only: a brass number, for a clock that waits on someone else's move. */
  quiet?: boolean;
  className?: string;
}

export function CountdownRing({
  timer,
  now,
  size,
  warnSeconds = 4,
  quiet = false,
  className,
}: CountdownRingProps) {
  const arc = useRef<SVGCircleElement>(null);
  // `now` can be a tick older than a timer that just resumed: it never has more left than it started with.
  const ms = Math.min(timer.remainingMs, timeLeft(timer, now));
  const seconds = Math.ceil(ms / 1000);
  const paused = timer.endsAt === null;
  const slots = ring({ tone: ringTone(timer, now, warnSeconds), size, quiet });

  const g = geometry[size];
  const circumference = 2 * Math.PI * g.ring;
  const perMs = timer.durationMs > 0 ? circumference / timer.durationMs : 0;

  // `now` comes in ticks; between them the arc keeps draining on its own.
  useLayoutEffect(() => {
    if (paused || ms === 0) return;
    const run = Math.min(RUN_MS, ms);
    const dash = (left: number) => ({
      strokeDasharray: `${left * perMs} ${circumference}`,
    });
    const drain = arc.current?.animate([dash(ms), dash(ms - run)], {
      duration: run,
      fill: "forwards",
    });
    return () => drain?.cancel();
  }, [ms, paused, perMs, circumference]);

  return (
    <div
      role="timer"
      aria-label={t(
        seconds === 1
          ? paused
            ? "ui-countdown-ring.labelOnePaused"
            : "ui-countdown-ring.labelOne"
          : paused
            ? "ui-countdown-ring.labelPaused"
            : "ui-countdown-ring.label",
        { n: seconds },
      )}
      className={`${slots.root()} ${className ?? ""}`}
    >
      <svg
        aria-hidden="true"
        viewBox={`${-g.box / 2} ${-g.box / 2} ${g.box} ${g.box}`}
        className="block size-full overflow-visible"
      >
        <circle r={g.outer} className={slots.outer()} />
        <circle
          r={g.ring}
          fill="none"
          strokeWidth={g.width}
          className={slots.track()}
        />
        <circle
          ref={arc}
          r={g.ring}
          fill="none"
          strokeWidth={g.width}
          strokeDasharray={`${ms * perMs} ${circumference}`}
          transform="rotate(-90)"
          className={slots.arc()}
        />
        <circle r={g.face} className={slots.face()} />
      </svg>
      <div
        aria-hidden="true"
        className={`absolute inset-0 grid place-items-center ${slots.number()}`}
      >
        {seconds}
      </div>
    </div>
  );
}
