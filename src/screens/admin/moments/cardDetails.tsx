import { useId } from "react";

import {
  AdminMoment,
  NamedText,
} from "../../../components/AdminMoment/AdminMoment";
import { adminButton, riseIn } from "../../../components/AdminMoment/variants";
import { ClosedReason } from "../../../components/AdminTurn/ClosedReason";
import {
  CardDetails,
  CardDetailsClose,
} from "../../../components/CardDetails/CardDetails";
import { cardName } from "../../../components/CardDetails/cardName";
import { fadeOff } from "../../../components/HostControls/variants";
import { config } from "../../../engine/config";
import type { PublicCardDetails } from "../../../engine/types";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import { useCardPlay } from "../../cardPlay";
import type { Moment, MomentProps } from "../../moment";

/** The card open on the TV, as host-panel's "Carta aberta na TV". */
function Details({
  view,
  dispatch,
  details,
  cardPlay,
  typing,
}: MomentProps & {
  details: PublicCardDetails;
  cardPlay: ReturnType<typeof useCardPlay>;
}) {
  const now = useNow();
  const reasonId = useId();
  const covered = view.pauseReasons.includes("menu");
  // No card is played while the turn's guess is typed under the details.
  const playOff = cardPlay?.disabled || typing?.open !== undefined;
  const close = () => dispatch({ type: "closeCardDetails" });
  useShortcuts(covered ? {} : { Escape: close }, { capture: true });
  const name = view.players.find((p) => p.id === details.owner)?.name;
  const owner = name ?? details.owner;
  const { turnTimer } = view;

  return (
    <AdminMoment
      opaque
      // Only on opening: on closing, the turn's controls are ready at once.
      className={riseIn}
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
        // From the top, so Jogar stays level with Fechar when a reason hangs under it.
        <div className="flex flex-wrap items-start gap-2.5">
          {cardPlay && (
            <div className="flex flex-col items-center gap-1">
              <button
                type="button"
                disabled={playOff}
                aria-describedby={
                  cardPlay.closedReason === undefined ? undefined : reasonId
                }
                onClick={cardPlay.play}
                className={adminButton({
                  disabled: playOff,
                  className: fadeOff({ off: playOff }),
                })}
              >
                {t("ui-admin-turn-controls.play")}
              </button>
              {cardPlay.closedReason !== undefined && (
                // Where a long title wouldn't fit beside it, it takes two lines,
                // the last one in the space under the head.
                <div className="@max-[755px]:-mb-3 @max-[755px]:max-w-24">
                  <ClosedReason
                    id={reasonId}
                    card={cardPlay.reasonCard}
                    reason={cardPlay.closedReason}
                  />
                </div>
              )}
            </div>
          )}
          <CardDetailsClose layout="admin" onClose={close} showEsc={!covered} />
        </div>
      }
    >
      <CardDetails layout="admin" card={details.card} owner={owner} />
    </AdminMoment>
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
