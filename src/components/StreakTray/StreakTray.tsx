import { t } from "../../i18n";
import { streakTray } from "./variants";

export interface StreakTrayProps {
  /** Correct letters in a row: `PublicPlayer.streak`. */
  streak: number;
  /** `Settings.streakLength`, 3 to 5. */
  length: number;
  /** `tv` (default): the current player's tray. `compact`: the admin's row. */
  size?: "tv" | "compact";
}

function Diamond({
  filled,
  className,
}: {
  filled: boolean;
  className: string;
}) {
  return (
    <svg
      data-part="diamond"
      aria-hidden="true"
      viewBox="0 0 40 40"
      className={className}
    >
      {filled ? (
        <>
          <path className="fill-gold-525" d="M20 0L40 20 20 40 0 20z" />
          <path className="fill-gold-145" d="M20 4V20H4z" />
          <path className="fill-gold-260" d="M20 4L36 20H20z" />
          <path className="fill-gold-375" d="M4 20H20V36z" />
          <path className="fill-gold-510" d="M20 20H36L20 36z" />
          <path className="fill-gold-215" d="M20 11L29 20 20 29 11 20z" />
        </>
      ) : (
        <>
          <path className="fill-brass-540" d="M20 0L40 20 20 40 0 20z" />
          <path className="fill-ink" d="M20 4L36 20 20 36 4 20z" />
          <path className="fill-wood-880" d="M20 13L33 23 20 36 7 23z" />
        </>
      )}
    </svg>
  );
}

export function StreakTray({ streak, length, size = "tv" }: StreakTrayProps) {
  const filled = Math.min(streak, length);
  const slots = streakTray({ size });
  const label = t(
    size === "tv" ? "ui-streak-tray.label" : "ui-streak-tray.short",
    { count: filled, length },
  );

  return (
    <div role="img" aria-label={label} className={slots.root()}>
      <div className={slots.diamonds()}>
        {Array.from({ length }, (_, i) => (
          <Diamond key={i} filled={i < filled} className={slots.diamond()} />
        ))}
      </div>
      {size === "tv" && (
        <div data-part="card-slot" className={slots.card()}>
          <svg
            aria-hidden="true"
            viewBox="0 0 20 26"
            className="block h-[23px] w-[18px] flex-none fill-brass-540"
          >
            <path d="M10 0L20 13 10 26 0 13z" />
          </svg>
        </div>
      )}
    </div>
  );
}
