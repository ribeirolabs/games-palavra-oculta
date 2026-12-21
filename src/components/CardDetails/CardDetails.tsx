import { config } from "../../engine/config";
import { defenses } from "../../engine/deck";
import type { PublicCard } from "../../engine/types";
import { t } from "../../i18n";
import { CardArt } from "../CardArt/CardArt";
import { Card } from "../Card/Card";
import { adminButton, keyChip } from "../AdminMoment/variants";
import { cardDetails } from "./variants";

export interface CardDetailsProps {
  card: PublicCard;
  /** The owner's name: "Carta de Davi". */
  owner: string;
  /**
   * stage (default): the full-stage overlay on the TV and the single screen.
   * admin: the center column block. Its moment header already names the owner,
   * so the block shows a rare card's expiry and the rules.
   */
  layout?: "stage" | "admin";
  /**
   * Stage only: draws the X at the stage's top right (the single screen). The
   * TV passes none. The admin draws `CardDetailsClose` in its moment header.
   */
  onClose?: () => void;
}

/** stage: the stone X alone. admin: the gold "Fechar na TV" with its Esc chip. */
export function CardDetailsClose({
  layout,
  onClose,
  showEsc = true,
}: {
  layout: "stage" | "admin";
  onClose: () => void;
  /** False while Esc isn't bound, as under the menu. */
  showEsc?: boolean;
}) {
  const s = cardDetails({ layout: "stage" });
  const stage = layout === "stage";
  return (
    <button
      type="button"
      data-part={stage ? "details-close" : undefined}
      aria-keyshortcuts={showEsc ? "Escape" : undefined}
      aria-label={stage ? t("wire-card-details.close") : undefined}
      onClick={onClose}
      className={stage ? s.close() : adminButton({ tone: "gold" })}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className={stage ? s.closeIcon() : undefined}
      >
        <path
          d="M5 5l14 14M19 5L5 19"
          fill="none"
          stroke="currentColor"
          strokeWidth={4}
        />
      </svg>
      {!stage && (
        <>
          <span>{t("ui-card-details.close")}</span>
          {showEsc && (
            <span aria-hidden="true" className={keyChip}>
              {t("ui-host-controls.keyEsc")}
            </span>
          )}
        </>
      )}
    </button>
  );
}

const sections = ["when", "effect", "ifMiss", "points", "limits"] as const;

/** The owner, the expiry and the rules. A face-down card shows the four defenses, never which one it is. */
function Info({ card, owner, layout }: CardDetailsProps) {
  const s = cardDetails({ layout, faceDown: card.faceDown });
  const showHead = layout !== "admin";
  const ownerLine = (
    <div className={s.owner()}>
      {t("ui-card-details.owner", { name: owner })}
    </div>
  );

  if (card.faceDown) {
    return (
      <div className={s.info()}>
        {showHead && (
          <div className={s.head()}>
            {ownerLine}
            <div className={s.faceDownTitle()}>
              {t("i18n-cards.faceDown.title")}
            </div>
          </div>
        )}
        <div className={s.intro()}>
          <b className={s.introLead()}>{t("i18n-cards.faceDown.oneOfFour")}</b>{" "}
          {t("i18n-cards.faceDown.nobodyKnows")}
        </div>
        <div className={s.defenses()}>
          {defenses.map((id) => (
            <div key={id} className={s.defense()}>
              <div className={s.defenseName()}>
                <div className={s.medallion()}>
                  <CardArt card={id} className={s.defenseIcon()} />
                </div>
                {t(`i18n-cards.${id}.name`)}
              </div>
              <div className={s.defenseText()}>
                {t(`i18n-cards.${id}.effect`)}
              </div>
            </div>
          ))}
        </div>
        <div className={s.intro()}>{t("i18n-cards.faceDown.reveal")}</div>
      </div>
    );
  }

  const { card: id, roundsLeft } = card;
  return (
    <div className={s.info()}>
      {(showHead || roundsLeft !== null) && (
        <div className={s.head()}>
          {showHead && ownerLine}
          {roundsLeft !== null && (
            <div className={s.expiry()}>
              <Hourglass className={s.hourglass()} />
              <span>
                {roundsLeft === 1
                  ? t("ui-card-details.expiresThisRound")
                  : t("ui-card-details.expiresIn", { n: roundsLeft })}
              </span>
              <div
                role="img"
                aria-label={t("ui-card.roundsLeft", {
                  left: roundsLeft,
                  total: config.rareExpiryRounds,
                })}
                className={s.pips()}
              >
                {Array.from({ length: config.rareExpiryRounds }, (_, i) => (
                  <div key={i} className={s.pip({ filled: i < roundsLeft })} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      <div className={s.sections()}>
        {sections
          .map((section) => ({
            section,
            text: t(`i18n-cards.${id}.${section}`),
          }))
          .filter(({ text }) => text !== "")
          .map(({ section, text }) => (
            <div key={section} className={s.section()}>
              <div className={s.sectionTitle()}>
                {t(`i18n-cards.section.${section}`)}
              </div>
              <div className={s.sectionText()}>{text}</div>
            </div>
          ))}
      </div>
    </div>
  );
}

function Hourglass({ className }: { className: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className={className}>
      <path
        fillRule="evenodd"
        d="M7 3h26v5h-3c0 6-3 9-7 12 4 3 7 6 7 12h3v5H7v-5h3c0-6 3-9 7-12-4-3-7-6-7-12H7zM14 8c.5 4 3 6 6 8.5C23 14 25.5 12 26 8zM20 23.5c-2.5 2-5 4.5-5.5 8.5h11c-.5-4-3-6.5-5.5-8.5z"
      />
    </svg>
  );
}

export function CardDetails({
  card,
  owner,
  layout = "stage",
  onClose,
}: CardDetailsProps) {
  const s = cardDetails({ layout });
  // A rare card's rounds left show once, in the band, not also on the card's edge.
  const big: PublicCard = card.faceDown ? card : { ...card, roundsLeft: null };

  if (layout === "admin") {
    return (
      <section aria-label={t("ui-card-details.dialog")} className={s.root()}>
        <Card card={big} size="detail" className={s.card()} />
        <div className={s.text()}>
          <Info card={card} owner={owner} layout={layout} />
        </div>
      </section>
    );
  }

  return (
    <div
      role="dialog"
      aria-label={t("ui-card-details.dialog")}
      className={s.root()}
    >
      {/* CardDetailsMotion moves these parts. */}
      <div
        data-part="details-veil"
        aria-hidden="true"
        className={s.backdrop()}
      />
      <div data-part="details-band" className={s.band()}>
        <div className={s.text()}>
          <Info card={card} owner={owner} layout={layout} />
        </div>
      </div>
      <div data-part="details-card" className={s.cardSlot()}>
        <Card card={big} size="detail" idle="shown" className={s.card()} />
      </div>
      {onClose && <CardDetailsClose layout="stage" onClose={onClose} />}
    </div>
  );
}
