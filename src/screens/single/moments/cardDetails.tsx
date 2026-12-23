import { ClosedReason } from "../../../components/AdminTurn/ClosedReason";
import { CardDetails } from "../../../components/CardDetails/CardDetails";
import { cardName } from "../../../components/CardDetails/cardName";
import {
  HostControls,
  type HostAction,
} from "../../../components/HostControls/HostControls";
import { Stage } from "../../../components/Stage/Stage";
import type { PublicCardDetails } from "../../../engine/types";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import { useCardPlay } from "../../cardPlay";
import type { Moment, MomentProps } from "../../moment";

/** The card over the moment's own stage: the X, "Fechar" or Esc closes it, "Jogar" plays it. */
function Details({
  view,
  dispatch,
  details,
  cardPlay,
}: MomentProps & {
  details: PublicCardDetails;
  cardPlay: ReturnType<typeof useCardPlay>;
}) {
  // Only the layers above this one: `isCovered` also counts this one.
  const covered =
    view.pauseReasons.includes("menu") || view.pauseReasons.includes("peek");
  const close = () => dispatch({ type: "closeCardDetails" });
  useShortcuts(covered ? {} : { Escape: close }, { capture: true });
  const owner = view.players.find((p) => p.id === details.owner);

  const play: HostAction[] = cardPlay
    ? [
        {
          label: t("ui-admin-turn-controls.play"),
          tone: "gold",
          disabled: cardPlay.disabled,
          note: cardPlay.closedReason !== undefined && (
            <ClosedReason
              place="beside"
              card={cardPlay.reasonCard}
              reason={cardPlay.closedReason}
            />
          ),
          onClick: cardPlay.play,
        },
      ]
    : [];

  return (
    <div className="fixed inset-0 z-20" inert={covered}>
      <Stage
        clear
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
            }}
            actions={[
              ...play,
              {
                label: t("wire-card-details.close"),
                keys: [t("ui-host-controls.keyEsc")],
                shortcut: "Escape",
                tone: "neutral",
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

const CardDetailsMoment: Moment = (props) => {
  const cardPlay = useCardPlay(props.view, props.dispatch);
  const { cardDetails } = props.view;
  return cardDetails ? (
    <Details {...props} details={cardDetails} cardPlay={cardPlay} />
  ) : null;
};

export default CardDetailsMoment;
