import { config } from "../../engine/config";
import { timeLeft } from "../../engine/timer";
import type { PublicTimer } from "../../engine/types";
import { t } from "../../i18n";
import { bar } from "./variants";

interface TurnTimerProps {
  timer: PublicTimer;
  /** From the caller, so a story can show any moment. */
  now: number;
}

/** The gold bar at the bottom of the current player's panel. */
export function TurnTimer({ timer, now }: TurnTimerProps) {
  const ms = timeLeft(timer, now);
  const seconds = Math.ceil(ms / 1000);
  const paused = timer.endsAt === null;
  const warning = seconds <= config.timerWarningSeconds;
  const percent = (ms / timer.durationMs) * 100;
  const { track, fill } = bar({
    tone: paused ? "grey" : warning ? "red" : "gold",
  });

  return (
    <div
      role="progressbar"
      aria-label={t("ui-turn-timer.bar")}
      aria-valuemin={0}
      aria-valuemax={Math.ceil(timer.durationMs / 1000)}
      aria-valuenow={seconds}
      className={track()}
    >
      <div className={fill()} style={{ width: `${percent}%` }} />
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
  );
}
