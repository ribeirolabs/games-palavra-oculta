import type { ReactNode } from "react";

import { t } from "../../i18n";
import { CardArt } from "../CardArt/CardArt";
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
  /** Round only, never with `gain`: points taken with Toll, on the rust band. */
  toll?: number;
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
  toll,
  badge,
}: PedestalProps) {
  const s = pedestal({ size, medal: medal ?? "none" });
  const [min, max] = heights[size];
  const ratio = topScore > 0 ? Math.min(score / topScore, 1) : 0;

  return (
    <div className={s.root()}>
      <div className={s.header()}>
        <span className={s.name()}>{name}</span>
        {badge && <span className="shrink-0">{badge}</span>}
      </div>
      <div className={s.cap()} />
      <div className={s.body()} style={{ height: min + (max - min) * ratio }}>
        {gain !== undefined && <div className={s.gain()}>+{gain}</div>}
        {toll !== undefined && (
          <div className={s.toll()}>
            <span
              role="img"
              aria-label={t("i18n-cards.toll.name")}
              className={s.tollIcon()}
            >
              <CardArt card="toll" className="size-full" />
            </span>
            +{toll}
          </div>
        )}
        <div className={s.score()}>{score}</div>
        {place !== undefined && (
          <div className={s.place()}>
            <span aria-hidden="true">{place}</span>
            <span className="sr-only">{t("ui-pedestal.place", { place })}</span>
          </div>
        )}
      </div>
    </div>
  );
}
