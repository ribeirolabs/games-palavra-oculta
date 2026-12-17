import { CardDetails } from "../../../components/CardDetails/CardDetails";
import { HostControls } from "../../../components/HostControls/HostControls";
import { Stage } from "../../../components/Stage/Stage";
import type { PublicCardDetails } from "../../../engine/types";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";

/** Plain fallback until `wire-card-details`: read and close, no Jogar. */
function Details({
  view,
  dispatch,
  details,
}: MomentProps & { details: PublicCardDetails }) {
  const covered = view.pauseReasons.includes("menu");
  const close = () => dispatch({ type: "closeCardDetails" });
  useShortcuts(covered ? {} : { Escape: close }, { capture: true });
  const owner = view.players.find((p) => p.id === details.owner);

  return (
    <div className="fixed inset-0 z-20" inert={covered}>
      <Stage
        players={null}
        word={null}
        info={null}
        footer={null}
        overlay={
          <CardDetails
            card={details.card}
            owner={owner?.name ?? details.owner}
          />
        }
        controls={
          <HostControls
            status={{ text: t("ui-host-controls.paused"), tone: "quiet" }}
            actions={[
              {
                label: t("single-fallbacks.close"),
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
