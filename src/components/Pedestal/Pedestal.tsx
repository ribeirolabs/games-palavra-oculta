import type { ReactNode } from "react";

import { t } from "../../i18n";
import { CardArt } from "../CardArt/CardArt";
import { inStep } from "../idle";
import { bodyHeights, pedestal } from "./variants";

export interface PedestalProps {
  name: string;
  score: number;
  /** The highest score on screen; sets the height when `height` is missing. */
  topScore: number;
  size: "round" | "podium";
  medal?: "gold" | "silver" | "bronze"; // none when absent
  /** Podium only: the number at the bottom, with "1º lugar" as its label. */
  place?: number;
  /** Round only: word points just won, on the gold band. */
  gain?: number;
  /** Round only, never with `gain`: points taken with Toll, on the rust band. */
  toll?: number;
  /** Round only: the round's letter points, on the grey band under the gold or rust one. */
  letters?: number;
  /** Round only: what Double gave, on the brass band under all the others. */
  double?: number;
  /** Round only: the body's height in px, from `pedestalHeights`. */
  height?: number;
  /** Shown right of the name, such as the free-card mark. */
  badge?: ReactNode;
}

export function Pedestal({
  name,
  score,
  topScore,
  size,
  medal,
  place,
  gain,
  toll,
  letters,
  double,
  height,
  badge,
}: PedestalProps) {
  const s = pedestal({ size, medal: medal ?? "none" });
  const [min, max] = bodyHeights[size];
  const winner = size === "podium" && medal === "gold";
  const light = winner && (
    <div aria-hidden="true" className={s.light()}>
      <div ref={inStep} className={s.beam()} />
    </div>
  );
  const ratio = topScore > 0 ? Math.min(score / topScore, 1) : 0;

  return (
    <div className={s.root()}>
      <div className={s.header()}>
        <span className={s.name()}>{name}</span>
        {badge && <span className="shrink-0">{badge}</span>}
      </div>
      <div className={s.cap()}>{light}</div>
      <div
        className={s.body()}
        style={{ height: height ?? min + (max - min) * ratio }}
      >
        {gain !== undefined && (
          <div data-part="word" className={s.gain()}>
            +{gain}
          </div>
        )}
        {toll !== undefined && (
          <div data-part="toll" className={s.toll()}>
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
        {letters !== undefined && (
          <div data-part="letters" className={s.letters()}>
            <span className={s.lettersLabel()}>{t("ui-pedestal.letters")}</span>
            <span>+{letters}</span>
          </div>
        )}
        {double !== undefined && (
          <div data-part="double" className={s.double()}>
            <span
              role="img"
              aria-label={t("i18n-cards.double.name")}
              className={s.doubleIcon()}
            >
              <CardArt card="double" className="size-full" />
            </span>
            +{double}
          </div>
        )}
        <div data-part="score" className={s.score()}>
          {score}
        </div>
        {place !== undefined && (
          <div className={s.place()}>
            <span aria-hidden="true">{place}</span>
            <span className="sr-only">{t("ui-pedestal.place", { place })}</span>
          </div>
        )}
        {light}
        {winner && <div ref={inStep} aria-hidden="true" className={s.halo()} />}
      </div>
    </div>
  );
}
