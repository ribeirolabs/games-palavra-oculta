import { config } from "../../engine/config";
import { isPaused, timeLeft } from "../../engine/timer";
import type { PublicTimer } from "../../engine/types";
import { t } from "../../i18n";
import { bar, disc } from "./variants";

interface TurnTimerProps {
  timer: PublicTimer;
  /** From the caller, so a story can show any moment. */
  now: number;
}

/** The gold bar at the bottom of the current player's panel. */
export function TurnTimer({ timer, now }: TurnTimerProps) {
  const ms = timeLeft(timer, now);
  const seconds = Math.ceil(ms / 1000);
  const paused = isPaused(timer, now);
  const warning = seconds <= config.timerWarningSeconds;
  const percent = (ms / timer.durationMs) * 100;
  const { track, fill } = bar({
    tone: paused ? "grey" : warning ? "red" : "gold",
  });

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
          className={fill()}
          style={{ width: `${percent}%` }}
        />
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
      {warning && <Countdown seconds={seconds} paused={paused} />}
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
