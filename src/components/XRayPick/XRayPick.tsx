import type { ReactNode } from "react";

import { config } from "../../engine/config";
import { timeLeft } from "../../engine/timer";
import type { CardId, PublicTimer } from "../../engine/types";
import { t } from "../../i18n";
import { adminTurn } from "../AdminTurn/variants";
import { Card } from "../Card/Card";
import { CountdownRing } from "../CountdownRing/CountdownRing";
import { stage } from "../Stage/variants";
import { adminPick, stagePick } from "./variants";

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
  onResume: () => void;
  /** The body right of the card: a 760 px wide box at the card's top. */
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
  onResume,
  children,
}: AdminPickProps) {
  const s = adminPick({ paused });
  const turn = adminTurn();
  const cancelOff = paused || !onCancel;
  const owner = t("ui-target-picker.cardOf", { name: playerName });

  return (
    <div className={s.root()}>
      <div className={s.head()}>
        <div className={turn.head()}>
          {turnTimer && (
            <CountdownRing
              timer={turnTimer}
              now={now}
              size="xs"
              warnSeconds={config.timerWarningSeconds}
            />
          )}
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className={turn.title()}>{title}</div>
            <div className={s.hint()}>{hint}</div>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-3">
            {paused && (
              <button
                type="button"
                onClick={onResume}
                className={turn.button()}
              >
                <svg
                  aria-hidden="true"
                  width={22}
                  height={22}
                  viewBox="0 0 24 24"
                  className="block shrink-0"
                >
                  <path d="M7 4l13 8-13 8z" fill="currentColor" />
                </svg>
                <span>{t("ui-host-controls.resume")}</span>
              </button>
            )}
            <button
              type="button"
              disabled={cancelOff}
              onClick={onCancel}
              className={turn.button({ disabled: cancelOff })}
            >
              <svg
                aria-hidden="true"
                width={22}
                height={22}
                viewBox="0 0 24 24"
                className="block shrink-0"
              >
                <path
                  d="M5 5l14 14M19 5L5 19"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={4}
                />
              </svg>
              <span>{t("ui-target-picker.cancel")}</span>
            </button>
          </div>
        </div>
      </div>
      <div className={s.card()}>
        <Card card={{ faceDown: false, card, roundsLeft: null }} />
        <div title={owner} className={s.owner()}>
          {owner}
        </div>
      </div>
      <div className={s.body()}>{children}</div>
    </div>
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
    <dl className="flex flex-col gap-5.5 pt-2.5 font-ui">
      {rules.map(([label, text]) => (
        <div key={label} className="flex flex-col gap-1">
          <dt className="text-lg/[22px] font-bold text-brass-305">
            {t(label)}
          </dt>
          <dd className="text-[22px]/7 text-cream-100">{t(text)}</dd>
        </div>
      ))}
    </dl>
  );
}
