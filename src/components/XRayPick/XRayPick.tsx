import type { ReactNode } from "react";

import { config } from "../../engine/config";
import { timeLeft } from "../../engine/timer";
import type { CardId, PublicTimer } from "../../engine/types";
import { t } from "../../i18n";
import { AdminMoment } from "../AdminMoment/AdminMoment";
import { LeadCard } from "../AdminMoment/LeadCard";
import { PickActions } from "../AdminMoment/PickActions";
import { pick } from "../AdminMoment/variants";
import { CancelPill } from "../CancelWindow/CancelPill";
import { Card } from "../Card/Card";
import { inStep } from "../idle";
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
  /** The cancel window after the seconds. No `onCancel` on the TV. */
  cancel?: { window: PublicTimer | null; onCancel?: () => void };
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
  cancel,
  word,
}: StagePickProps) {
  const stopped = turnTimer?.endsAt === null;
  const s = stagePick({ stopped });

  return (
    <div className={s.root()}>
      <div data-part="pick-veil" aria-hidden="true" className={s.veil()} />
      <div data-part="pick-lit" className={stage().word()}>
        {word}
      </div>
      <div className={s.top()}>
        <div ref={inStep} data-part="pick-card" className={s.card()}>
          <Card
            card={{ faceDown: false, card, roundsLeft: null }}
            className="[zoom:1.05]"
          />
        </div>
        <div data-part="pick-text" className={s.text()}>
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
              {cancel?.window && (
                <div className={s.cancel()}>
                  <CancelPill
                    window={cancel.window}
                    now={now}
                    onCancel={cancel.onCancel}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export interface AdminPickProps {
  card: CardId;
  /** "Raio-X: qual posição?", "Letra proibida: qual letra?". */
  title: string;
  hint: string;
  playerName: string;
  turnTimer: PublicTimer | null;
  now: number;
  /** The host's own pause, the one Continuar clears. The ring doesn't read it: any pause greys it. */
  paused: boolean;
  /** When missing, Cancelar is disabled. */
  onCancel?: () => void;
  /** The cancel window, as a bar on Cancelar. */
  window?: PublicTimer | null;
  onResume: () => void;
  /** The body, beside the card. */
  children: ReactNode;
}

/** A card's pick in the admin's center: the question, the card and the caller's body. */
export function AdminPick({
  card,
  title,
  hint,
  playerName,
  turnTimer,
  now,
  paused,
  onCancel,
  window,
  onResume,
  children,
}: AdminPickProps) {
  return (
    <AdminMoment
      timer={turnTimer}
      now={now}
      warnSeconds={config.timerWarningSeconds}
      title={title}
      subtitle={hint}
      paused={paused}
      actions={
        <PickActions
          onResume={paused ? onResume : undefined}
          onCancel={paused ? undefined : onCancel}
          window={window}
          now={now}
        />
      }
    >
      <div className={pick}>
        <LeadCard card={{ faceDown: false, card, roundsLeft: null }}>
          {t("ui-target-picker.cardOf", { name: playerName })}
        </LeadCard>
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </AdminMoment>
  );
}

const rules = [
  ["i18n-cards.section.effect", "ui-x-ray-pick.effect"],
  ["i18n-cards.section.points", "ui-x-ray-pick.points"],
  ["ui-x-ray-pick.starLabel", "ui-x-ray-pick.starRule"],
] as const;

/** X-Ray's three rules, as `AdminPick`'s children. */
export function XRayRules() {
  return (
    <dl className="flex flex-col gap-4 pt-1.5 font-ui">
      {rules.map(([label, text]) => (
        <div key={label} className="flex flex-col gap-0.5">
          <dt className="text-sm/[18px] font-bold text-brass-305">
            {t(label)}
          </dt>
          <dd className="text-base/5 text-cream-100">{t(text)}</dd>
        </div>
      ))}
    </dl>
  );
}
