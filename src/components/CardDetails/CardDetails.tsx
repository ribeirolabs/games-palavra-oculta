import { config } from "../../engine/config";
import { defenses } from "../../engine/deck";
import type { PublicCard } from "../../engine/types";
import { t } from "../../i18n";
import { CardArt } from "../CardArt/CardArt";
import { info as infoStyles } from "./variants";

export interface CardDetailsProps {
  card: PublicCard;
  /** The owner's name: "Carta de Davi". */
  owner: string;
}

const sections = ["when", "effect", "ifMiss", "points", "limits"] as const;

/** The owner, the expiry and the rules. A face-down card shows the four defenses, never which one it is. */
function Info({ card, owner }: CardDetailsProps) {
  const s = infoStyles({ faceDown: card.faceDown });
  const ownerLine = (
    <div className={s.owner()}>
      {t("ui-card-details.owner", { name: owner })}
    </div>
  );

  if (card.faceDown) {
    return (
      <div className={s.root()}>
        <div className={s.head()}>
          {ownerLine}
          <div className={s.faceDownTitle()}>
            {t("i18n-cards.faceDown.title")}
          </div>
        </div>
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
    <div className={s.root()}>
      <div className={s.head()}>
        {ownerLine}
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
                <div
                  key={i}
                  className={infoStyles({ filled: i < roundsLeft }).pip()}
                />
              ))}
            </div>
          </div>
        )}
      </div>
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

export function CardDetails({ card, owner }: CardDetailsProps) {
  return <Info card={card} owner={owner} />;
}
