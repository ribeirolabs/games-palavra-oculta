import type { ReactNode } from "react";

import { t } from "../../i18n";
import { pedestal } from "./variants";

export interface PedestalProps {
  name: string;
  score: number;
  /** The highest score on screen; sets the height. */
  topScore: number;
  size: "round" | "podium";
  medal?: "gold" | "silver" | "bronze"; // none when absent
  /** Podium only: the number at the bottom, with "1º lugar" as its label. */
  place?: number;
  /** Round only: points just won, on the gold band. */
  gain?: number;
  /** Shown right of the name, such as the free-card mark. */
  badge?: ReactNode;
}

/** Body height in px at score 0 and at the top score. */
const heights = { round: [74, 284], podium: [0, 606] } as const;

export function Pedestal({
  name,
  score,
  topScore,
  size,
  medal,
  place,
  gain,
  badge,
}: PedestalProps) {
  const s = pedestal({ size, medal: medal ?? "none" });
  const [min, max] = heights[size];
  const ratio = topScore > 0 ? Math.min(score / topScore, 1) : 0;

  return (
    <div className={s.root()}>
      <div className="mb-2 flex max-w-full items-center gap-3.5">
        <span className={s.name()}>{name}</span>
        {badge && <span className="shrink-0">{badge}</span>}
      </div>
      <div className={s.cap()} />
      <div className={s.body()} style={{ height: min + (max - min) * ratio }}>
        {gain !== undefined && <div className={s.gain()}>+{gain}</div>}
        <div className={s.score()}>{score}</div>
        {place !== undefined && (
          <div
            className={s.place()}
            aria-label={t("ui-pedestal.place", { place })}
          >
            {place}
          </div>
        )}
      </div>
    </div>
  );
}
