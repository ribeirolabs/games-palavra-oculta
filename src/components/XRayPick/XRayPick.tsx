import type { ReactNode } from "react";

import { timeLeft } from "../../engine/timer";
import type { CardId, PublicTimer } from "../../engine/types";
import { t } from "../../i18n";
import { Card } from "../Card/Card";
import { stage } from "../Stage/variants";
import { stagePick } from "./variants";

export interface StagePickProps {
  card: CardId;
  /** "Qual posição?", "Qual letra?". */
  question: string;
  playerName: string;
  /** `view.turnTimer`. No timer line when null; "· parado" when `endsAt` is null. */
  turnTimer: PublicTimer | null;
  now: number;
  /** The WordBoard shown above the veil, at the stage's word slot. */
  word: ReactNode;
}

/** A card's pick on the stage's `overlay`: the veil, the word above it and the question. */
export function StagePick({
  card,
  question,
  playerName,
  turnTimer,
  now,
  word,
}: StagePickProps) {
  const stopped = turnTimer?.endsAt === null;
  const s = stagePick({ stopped });

  return (
    <div className={s.root()}>
      <div aria-hidden="true" className={s.veil()} />
      <div className={stage().word()}>{word}</div>
      <div className={s.top()}>
        <div className={s.card()}>
          <Card
            card={{ faceDown: false, card, roundsLeft: null }}
            className="[zoom:1.05]"
          />
        </div>
        <div className={s.text()}>
          <div className={s.headline()}>
            <div className={s.name()}>{playerName}</div>
            <div className={s.uses()}>
              {t("ui-x-ray-pick.uses", { card: t(`i18n-cards.${card}.name`) })}
            </div>
          </div>
          <div className={s.question()}>{question}</div>
          {turnTimer && (
            <div className={s.timer()}>
              <span className={s.seconds()}>
                {Math.ceil(timeLeft(turnTimer, now) / 1000)}
              </span>
              <span className={s.unit()}>
                {t("ui-target-picker.seconds")}
                {stopped && ` · ${t("ui-x-ray-pick.stopped")}`}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
