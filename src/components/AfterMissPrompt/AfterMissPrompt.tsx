import type { CardId, Letter, PublicTimer } from "../../engine/types";
import { t } from "../../i18n";
import { TurnPaused } from "../AdminChoice/AdminChoice";
import { ChoiceOption, SkipArt } from "../AdminChoice/ChoiceOption";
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
  /** Admin: the host's pause, the menu or the peek is on, so both choices are off. */
  locked?: boolean;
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
  locked = false,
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
        // anim-letter hides it until the letter shows as wrong.
        data-part="after-miss"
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

  return (
    <section aria-label={t("ui-after-miss-prompt.region")} className={s.root()}>
      <div className={s.row()}>
        <CountdownRing timer={countdown} now={now} size="xs" />
        {text}
        {turnTimer && <TurnPaused turnTimer={turnTimer} now={now} />}
      </div>
      <div className={s.options()}>
        {cards.map((card) => (
          <ChoiceOption
            key={card}
            tone="use"
            art={<Card card={face(card)} className="[zoom:0.9]" />}
            label={t("ui-after-miss-prompt.use", {
              card: t(`i18n-cards.${card}.name`),
            })}
            detail={detailOf(card, playerName) ?? undefined}
            disabled={locked}
            onClick={() => onUse?.(card)}
          />
        ))}
        <ChoiceOption
          tone="decline"
          art={<SkipArt />}
          label={t("ui-after-miss-prompt.decline")}
          detail={
            nextPlayerName
              ? t("ui-after-miss-prompt.declineDetail", {
                  name: nextPlayerName,
                })
              : t("ui-after-miss-prompt.declineDetailNoName")
          }
          disabled={locked}
          onClick={() => onDecline?.()}
        />
      </div>
    </section>
  );
}
