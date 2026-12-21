import type { CardSource, PublicCard } from "../../engine/types";
import { t } from "../../i18n";
import { Card } from "../Card/Card";
import { handSlots, incoming } from "./variants";

export interface IncomingCardProps {
  playerName: string;
  /** The earned card; masked by the view when it is a face-down defense. */
  card: PublicCard;
  source: CardSource;
  /** The player's hand, from `view.players`. */
  hand: PublicCard[];
  /** "reveal": the card alone. "choose": the full-hand discard. */
  step: "reveal" | "choose";
  /** Single screen and admin: matches `resolveIncomingCard.discard`. */
  onDiscard?: (discard: number | "new") => void;
  /** Open a card's details: the new card or a hand index. */
  onOpenCard?: (which: number | "new") => void;
}

const sourceKey = {
  streak: "ui-incoming-card.streak",
  prize: "ui-incoming-card.prize",
  lastPlace: "ui-incoming-card.lastPlace",
  start: "ui-incoming-card.other",
  shop: "ui-incoming-card.other",
  capture: "ui-incoming-card.other",
  steal: "ui-incoming-card.other",
} as const satisfies Record<CardSource, string>;

/** A face-down card is only ever "Defesa", so no label tells which one it is. */
const nameOf = (card: PublicCard) =>
  card.faceDown
    ? t("i18n-cards.type.defense")
    : t(`i18n-cards.${card.card}.name`);

/** A 1920×1080 block for `Stage`'s overlay: the earned card, then the full-hand choice. */
export function IncomingCard({
  playerName,
  card,
  source,
  hand,
  step,
  onDiscard,
  onOpenCard,
}: IncomingCardProps) {
  const s = incoming({ step });
  const choose = step === "choose";
  const sourceLine = t(sourceKey[source]);

  return (
    <section aria-label={t("ui-incoming-card.region")} className={s.root()}>
      <div data-part="veil" aria-hidden="true" className={s.veil()} />
      <div data-part="new-card" className={s.newCard()}>
        <Card
          card={card}
          idle="shown"
          className="[zoom:2.3]"
          onClick={onOpenCard && (() => onOpenCard("new"))}
        />
        {choose && (
          <Mark
            big
            label={t("ui-incoming-card.refuse")}
            onClick={onDiscard && (() => onDiscard("new"))}
          />
        )}
      </div>
      {choose ? (
        <>
          {hand.map((held, i) => (
            <div
              key={i}
              data-part="hand-card"
              className={s.handCard({ className: handSlots[i] })}
            >
              <Card
                card={held}
                className="[zoom:0.95]"
                onClick={onOpenCard && (() => onOpenCard(i))}
              />
              <Mark
                label={t("ui-incoming-card.discard", { card: nameOf(held) })}
                onClick={onDiscard && (() => onDiscard(i))}
              />
            </div>
          ))}
          <div data-part="caption" className={s.caption()}>
            <p className={s.title()}>{t("ui-incoming-card.ask")}</p>
            <p className={s.line()}>
              {t("ui-incoming-card.fullHand", { name: playerName })}
            </p>
          </div>
        </>
      ) : (
        <div data-part="caption" className={s.caption()}>
          <p className={s.title()}>
            {t("ui-incoming-card.earned", { name: playerName })}
          </p>
          {sourceLine && <p className={s.line()}>{sourceLine}</p>}
          {card.faceDown && (
            <>
              <p className={s.line()}>{t("i18n-cards.faceDown.nobodyKnows")}</p>
              <p className={s.line()}>{t("i18n-cards.faceDown.reveal")}</p>
            </>
          )}
        </div>
      )}
    </section>
  );
}

/** The red cross on a card that can leave. A button only where someone chooses; on the TV it is decoration. */
function Mark({
  big = false,
  label,
  onClick,
}: {
  big?: boolean;
  label: string;
  onClick?: () => void;
}) {
  const className = incoming({ big, button: !!onClick }).mark();
  const icon = (
    <svg aria-hidden="true" viewBox="0 0 64 64" className="block size-full">
      <circle cx={32} cy={32} r={31} className="fill-ink" />
      <circle cx={32} cy={32} r={27} className="fill-wrong-585" />
      <path
        d="M22 22l20 20M42 22L22 42"
        className="stroke-white"
        strokeWidth={7}
        strokeLinecap="round"
      />
    </svg>
  );
  return onClick ? (
    <button
      type="button"
      data-part="mark"
      aria-label={label}
      onClick={onClick}
      className={className}
    >
      {icon}
    </button>
  ) : (
    <div data-part="mark" aria-hidden="true" className={className}>
      {icon}
    </div>
  );
}
