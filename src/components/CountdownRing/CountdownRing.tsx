import { timeLeft } from "../../engine/timer";
import type { PublicTimer } from "../../engine/types";
import { t } from "../../i18n";
import { geometry, ring, type RingSize } from "./variants";

interface CountdownRingProps {
  timer: PublicTimer;
  now: number;
  /** lg 416 (defense), md 250 (after a miss), sm 120 (shop), xs 92 (admin). */
  size: RingSize;
  /** Red at this many seconds or fewer. Default 4. */
  warnSeconds?: number;
  className?: string;
}

export function CountdownRing({
  timer,
  now,
  size,
  warnSeconds = 4,
  className,
}: CountdownRingProps) {
  const ms = timeLeft(timer, now);
  const seconds = Math.ceil(ms / 1000);
  const paused = timer.endsAt === null;
  const tone = paused ? "grey" : seconds <= warnSeconds ? "red" : "gold";
  const slots = ring({ tone, size });

  const g = geometry[size];
  const box = g.outer * 2;
  const circumference = 2 * Math.PI * g.ring;
  const fraction = timer.durationMs > 0 ? ms / timer.durationMs : 0;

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
      className={`relative shrink-0 ${className ?? ""}`}
      style={{ width: box, height: box }}
    >
      <svg
        aria-hidden="true"
        width={box}
        height={box}
        viewBox={`${-g.outer} ${-g.outer} ${box} ${box}`}
        className="block"
      >
        <circle r={g.outer} className={slots.outer()} />
        <circle
          r={g.ring}
          fill="none"
          strokeWidth={g.width}
          className={slots.track()}
        />
        <circle
          r={g.ring}
          fill="none"
          strokeWidth={g.width}
          strokeDasharray={`${fraction * circumference} ${circumference}`}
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
