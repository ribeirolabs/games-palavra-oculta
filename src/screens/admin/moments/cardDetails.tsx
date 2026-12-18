import { adminTurn } from "../../../components/AdminTurn/variants";
import {
  CardDetails,
  CardDetailsClose,
} from "../../../components/CardDetails/CardDetails";
import { CountdownRing } from "../../../components/CountdownRing/CountdownRing";
import { config } from "../../../engine/config";
import type { PublicCard, PublicCardDetails } from "../../../engine/types";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { AdminCenter } from "../AdminScreen";

/** A face-down card is only ever "Defesa", so no text tells which one it is. */
const cardName = (card: PublicCard) =>
  card.faceDown
    ? t("i18n-cards.type.defense")
    : t(`i18n-cards.${card.card}.name`);

const s = adminTurn();

/** The card open on the TV, as host-panel's "Carta aberta na TV". */
function Details({
  view,
  dispatch,
  details,
}: MomentProps & { details: PublicCardDetails }) {
  const now = useNow();
  const covered = view.pauseReasons.includes("menu");
  const close = () => dispatch({ type: "closeCardDetails" });
  useShortcuts(covered ? {} : { Escape: close }, { capture: true });
  const name = view.players.find((p) => p.id === details.owner)?.name;
  const owner = name ?? details.owner;
  const { turnTimer } = view;

  return (
    <AdminCenter>
      {/* Opaque, so a center moment that fails to hide can't show through. */}
      <div className={`relative z-10 min-h-full bg-stone ${s.root()}`}>
        <div className={s.head()}>
          {turnTimer && (
            <CountdownRing
              timer={turnTimer}
              now={now}
              size="xs"
              warnSeconds={config.timerWarningSeconds}
            />
          )}
          <div className="flex min-w-0 flex-col gap-0.5">
            <div className={s.title()}>
              {t("wire-card-details.onTv", { card: cardName(details.card) })}
            </div>
            <div title={owner} className={s.subtitle()}>
              {turnTimer
                ? t("wire-card-details.ownerPaused", { name: owner })
                : t("ui-card-details.owner", { name: owner })}
            </div>
          </div>
          <div className="ml-auto">
            <CardDetailsClose layout="admin" onClose={close} />
          </div>
        </div>
        <CardDetails layout="admin" card={details.card} owner={owner} />
      </div>
    </AdminCenter>
  );
}

const CardDetailsMoment: Moment = (props) =>
  props.view.cardDetails ? (
    <Details {...props} details={props.view.cardDetails} />
  ) : null;

export default CardDetailsMoment;
