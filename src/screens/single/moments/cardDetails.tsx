import { CardDetails } from "../../../components/CardDetails/CardDetails";
import { HostControls } from "../../../components/HostControls/HostControls";
import type { PublicCard, PublicCardDetails } from "../../../engine/types";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { SingleStage } from "../SingleScreen";

/** A face-down card is only ever "Defesa", so no text tells which one it is. */
const cardName = (card: PublicCard) =>
  card.faceDown
    ? t("i18n-cards.type.defense")
    : t(`i18n-cards.${card.card}.name`);

/** The card over the real stage: the X, "Fechar" or Esc closes it. */
function Details({
  view,
  dispatch,
  details,
}: MomentProps & { details: PublicCardDetails }) {
  // Only the layers above this one: `isCovered` also counts this one.
  const covered =
    view.pauseReasons.includes("menu") || view.pauseReasons.includes("peek");
  const close = () => dispatch({ type: "closeCardDetails" });
  useShortcuts(covered ? {} : { Escape: close }, { capture: true });
  const owner = view.players.find((p) => p.id === details.owner);

  return (
    <div className="fixed inset-0 z-20" inert={covered}>
      <SingleStage
        view={view}
        overlay={
          <CardDetails
            card={details.card}
            owner={owner?.name ?? details.owner}
            onClose={close}
          />
        }
        controls={
          <HostControls
            status={{
              text: cardName(details.card),
              detail: t("ui-host-controls.paused"),
              tone: "quiet",
            }}
            actions={[
              {
                label: t("wire-card-details.close"),
                keys: [t("ui-host-controls.keyEsc")],
                shortcut: "Escape",
                onClick: close,
              },
            ]}
            onMenu={() =>
              dispatch({ type: "setPause", reason: "menu", paused: true })
            }
          />
        }
      />
    </div>
  );
}

const CardDetailsMoment: Moment = (props) =>
  props.view.cardDetails ? (
    <Details {...props} details={props.view.cardDetails} />
  ) : null;

export default CardDetailsMoment;
