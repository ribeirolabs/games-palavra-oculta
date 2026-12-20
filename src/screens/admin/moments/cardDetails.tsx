import {
  AdminMoment,
  NamedText,
} from "../../../components/AdminMoment/AdminMoment";
import {
  CardDetails,
  CardDetailsClose,
} from "../../../components/CardDetails/CardDetails";
import { cardName } from "../../../components/CardDetails/cardName";
import { config } from "../../../engine/config";
import type { PublicCardDetails } from "../../../engine/types";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";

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
    <AdminMoment
      opaque
      timer={turnTimer}
      now={now}
      warnSeconds={config.timerWarningSeconds}
      title={t("wire-card-details.onTv", { card: cardName(details.card) })}
      subtitle={
        <NamedText
          text={t(
            turnTimer
              ? "wire-card-details.ownerPaused"
              : "ui-card-details.owner",
          )}
          name={owner}
        />
      }
      actions={
        <CardDetailsClose layout="admin" onClose={close} showEsc={!covered} />
      }
    >
      <CardDetails layout="admin" card={details.card} owner={owner} />
    </AdminMoment>
  );
}

const CardDetailsMoment: Moment = (props) =>
  props.view.cardDetails ? (
    <Details {...props} details={props.view.cardDetails} />
  ) : null;

export default CardDetailsMoment;
