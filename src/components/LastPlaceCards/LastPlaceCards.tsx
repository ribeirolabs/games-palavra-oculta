import type { PublicCard } from "../../engine/types";
import { t } from "../../i18n";
import { Card } from "../Card/Card";
import { cardName } from "../CardDetails/cardName";
import type { ShownCard } from "./shownCards";
import { held } from "./variants";

export interface LastPlaceCardsProps {
  /** In turn order. A face-down defense is masked by the view. */
  cards: ShownCard[];
  /** "stage": over the TV's stage, with the title. "admin": only the list, as wide as its place. */
  layout: "stage" | "admin";
  /** Opens a card's details. Not on the TV. */
  onOpenCard?: (card: ShownCard) => void;
}

const nobodyKnows = () => t("i18n-cards.faceDown.nobodyKnows");
const shortText = (card: PublicCard) =>
  card.faceDown ? nobodyKnows() : t(`i18n-cards.${card.card}.short`);

/** Who got which last-place card, until the host continues. */
export function LastPlaceCards({
  cards,
  layout,
  onOpenCard,
}: LastPlaceCardsProps) {
  const look =
    layout === "admin"
      ? "admin"
      : cards.length === 1
        ? "one"
        : cards.length <= 3
          ? "some"
          : "many";
  const s = held({ look });
  const rows = look === "admin" || look === "many";

  const list = (
    <ul className={s.list()}>
      {cards.map((shown) => {
        const face = (
          <Card
            card={shown.card}
            size={rows ? "mini" : "detail"}
            idle={rows ? undefined : "shown"}
            className={s.card()}
            onClick={onOpenCard && (() => onOpenCard(shown))}
          />
        );
        const name = (
          <span data-cut title={shown.name} className={s.name()}>
            {shown.name}
          </span>
        );
        return (
          <li key={shown.player} data-part="held-card" className={s.entry()}>
            {rows ? (
              <>
                {face}
                <div className={s.text()}>
                  <div className={s.names()}>
                    {name}
                    <span className={s.cardName()}>{cardName(shown.card)}</span>
                  </div>
                  <p className={s.detail()}>{shortText(shown.card)}</p>
                </div>
              </>
            ) : (
              <>
                {look === "some" && name}
                {face}
                {(look === "some" || shown.card.faceDown) && (
                  <p className={s.detail()}>
                    {shown.card.faceDown && nobodyKnows()}
                  </p>
                )}
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
  if (layout === "admin") return list;

  const tie = cards.length > 1;
  const title = tie
    ? t("fix-last-place-card-wait.titleTie")
    : t("ui-incoming-card.earned", { name: cards[0]?.name ?? "" });
  return (
    <section aria-label={title} className={s.root()}>
      <div data-part="veil" aria-hidden="true" className={s.veil()} />
      <div className={s.content()}>
        <div data-part="caption">
          <p className={s.title()}>{title}</p>
          {!tie && (
            <p className={s.source()}>{t("ui-incoming-card.lastPlace")}</p>
          )}
        </div>
        {list}
      </div>
    </section>
  );
}
