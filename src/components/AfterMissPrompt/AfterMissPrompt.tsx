import { timeLeft } from "../../engine/timer";
import type { CardId, Letter, PublicTimer } from "../../engine/types";
import { t } from "../../i18n";
import { Card } from "../Card/Card";
import { CountdownRing } from "../CountdownRing/CountdownRing";
import { prompt } from "./variants";

export type Miss = { kind: "letter"; letter: Letter } | { kind: "guess" };

export interface AfterMissPromptProps {
  /** "stage": over the TV and single screen. "admin": the admin's center. */
  layout: "stage" | "admin";
  playerName: string;
  /** `phase.cards`: Second Chance, Banned Letter or both. */
  cards: CardId[];
  /** The `afterMiss` phase's optional `missed`; without it, "Nina errou". */
  miss?: Miss;
  /** `view.countdown`, the after-miss timer. */
  countdown: PublicTimer;
  now: number;
  /** Admin: `view.turnTimer`, for "45 vez em pausa". */
  turnTimer?: PublicTimer | null;
  /** Admin: the name under "Não usar" ("A vez passa para Davi"). */
  nextPlayerName?: string | null;
  /** Admin only: the choice buttons. */
  onUse?: (card: CardId) => void;
  onDecline?: () => void;
  /** Stage layout on the single screen: open a card's details. */
  onOpenCard?: (card: CardId) => void;
}

function title(name: string, miss?: Miss) {
  if (!miss) return t("ui-after-miss-prompt.missed", { name });
  return miss.kind === "letter"
    ? t("ui-after-miss-prompt.missedLetter", { name, letter: miss.letter })
    : t("ui-after-miss-prompt.missedGuess", { name });
}

function detailOf(card: CardId, name: string) {
  if (card === "second-chance")
    return t("ui-after-miss-prompt.secondChanceDetail", { name });
  if (card === "banned-letter")
    return t("ui-after-miss-prompt.bannedLetterDetail");
  return null;
}

const face = (card: CardId) =>
  ({ faceDown: false, card, roundsLeft: null }) as const;

/** The 5-second pause after a miss by a player holding Second Chance or Banned Letter. */
export function AfterMissPrompt({
  layout,
  playerName,
  cards,
  miss,
  countdown,
  now,
  turnTimer,
  nextPlayerName,
  onUse,
  onDecline,
  onOpenCard,
}: AfterMissPromptProps) {
  const s = prompt({ layout });
  const [only] = cards;
  const ask =
    cards.length === 1 && only
      ? t("ui-after-miss-prompt.askOne", {
          card: t(`i18n-cards.${only}.name`),
        })
      : t("ui-after-miss-prompt.askBoth");
  const text = (
    <div className="min-w-0">
      <div className={s.title()}>{title(playerName, miss)}</div>
      <div className={s.ask()}>{ask}</div>
    </div>
  );

  if (layout === "stage") {
    return (
      <section
        aria-label={t("ui-after-miss-prompt.region")}
        className={s.root()}
      >
        <div aria-hidden="true" className={s.veil()} />
        <div className={s.row()}>
          {cards.map((card) => (
            <div key={card} className={s.card()}>
              <Card
                card={face(card)}
                onClick={onOpenCard && (() => onOpenCard(card))}
                className="[zoom:1.7]"
              />
            </div>
          ))}
          {text}
          <div className="relative shrink-0">
            <div
              aria-hidden="true"
              className="absolute -inset-[38.85px] bg-[radial-gradient(closest-side,color-mix(in_srgb,var(--color-gold-260)_45%,transparent),transparent)] opacity-60"
            />
            {/* The single-screen board is still gold at 4; only zero turns red. */}
            <CountdownRing
              timer={countdown}
              now={now}
              size="md"
              warnSeconds={0}
            />
          </div>
        </div>
      </section>
    );
  }

  const turnSeconds = turnTimer
    ? Math.ceil(timeLeft(turnTimer, now) / 1000)
    : null;

  return (
    <section aria-label={t("ui-after-miss-prompt.region")} className={s.root()}>
      <div className={s.row()}>
        <CountdownRing timer={countdown} now={now} size="xs" />
        {text}
        {turnSeconds !== null && (
          <div className="ml-auto flex shrink-0 items-center gap-2 text-xl/[25px] text-brass-305">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
              <path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor" />
            </svg>
            <span>
              {turnSeconds} {t("ui-after-miss-prompt.turnPaused")}
            </span>
          </div>
        )}
      </div>
      <div className={s.options()}>
        {cards.map((card, i) => {
          const detail = detailOf(card, playerName);
          return (
            <button
              key={card}
              type="button"
              aria-keyshortcuts={String(i + 1)}
              onClick={() => onUse?.(card)}
              className={s.option({ tone: "use" })}
            >
              <span aria-hidden="true">
                <Card card={face(card)} className="[zoom:0.9]" />
              </span>
              <span className="flex flex-col items-center">
                <span className={s.optionLabel()}>
                  {t("ui-after-miss-prompt.use", {
                    card: t(`i18n-cards.${card}.name`),
                  })}
                </span>
                {detail && <span className={s.optionDetail()}>{detail}</span>}
              </span>
              <span aria-hidden="true" className={s.key()}>
                {i + 1}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          aria-keyshortcuts="Escape"
          onClick={onDecline}
          className={s.option({ tone: "decline" })}
        >
          <span className="flex h-56.5 items-center">
            <svg aria-hidden="true" width="92" height="92" viewBox="0 0 24 24">
              <path
                d="M4 4l10 8-10 8zM16 4h4v16h-4z"
                className="fill-brass-305"
              />
            </svg>
          </span>
          <span className="flex flex-col items-center">
            <span className={s.optionLabel()}>
              {t("ui-after-miss-prompt.decline")}
            </span>
            <span className={s.optionDetail()}>
              {nextPlayerName
                ? t("ui-after-miss-prompt.declineDetail", {
                    name: nextPlayerName,
                  })
                : t("ui-after-miss-prompt.declineDetailNoName")}
            </span>
          </span>
          <span aria-hidden="true" className={s.key()}>
            {t("ui-after-miss-prompt.keyEsc")}
          </span>
        </button>
      </div>
    </section>
  );
}
