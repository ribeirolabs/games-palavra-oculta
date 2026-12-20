import { useState } from "react";

import { CardDetails } from "../../../components/CardDetails/CardDetails";
import { cardName } from "../../../components/CardDetails/cardName";
import {
  HostControls,
  type HostAction,
} from "../../../components/HostControls/HostControls";
import { heldByHost } from "../../../engine/reduce";
import type { CardId, PublicCardDetails } from "../../../engine/types";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { SingleStage } from "../SingleScreen";

/** The card over the real stage: the X, "Fechar" or Esc closes it, "Jogar" plays it. */
function Details({
  view,
  dispatch,
  details,
  playable,
}: MomentProps & { details: PublicCardDetails; playable: CardId[] }) {
  // Only the layers above this one: `isCovered` also counts this one.
  const covered =
    view.pauseReasons.includes("menu") || view.pauseReasons.includes("peek");
  const close = () => dispatch({ type: "closeCardDetails" });
  useShortcuts(covered ? {} : { Escape: close }, { capture: true });
  const owner = view.players.find((p) => p.id === details.owner);

  const { at, card } = details;
  // Played already (decision 133), even with another Dobro in hand to play.
  const waiting = at.kind === "waiting";
  const inTurnHand =
    view.phase.kind === "turn" &&
    (waiting || (at.kind ?? "hand") === "hand") &&
    details.owner === view.turn?.player;
  const play: HostAction[] =
    inTurnHand && !card.faceDown
      ? [
          {
            label: t("ui-admin-turn-controls.play"),
            tone: "gold",
            disabled:
              waiting ||
              !playable.includes(card.card) ||
              view.pauseReasons.some((r) => heldByHost.includes(r)),
            onClick: () => {
              // The engine refuses a card while its details are open.
              close();
              dispatch({
                type: "playCard",
                player: details.owner,
                card: card.card,
              });
            },
          },
        ]
      : [];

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
  const { cardDetails, playable } = props.view;
  // `playable` is empty while a card is open: keep the list from just before.
  // ponytail: empty after a reload with a card open, so Jogar stays grey until
  // the card is reopened. A `HostView` field would fix it.
  const [before, setBefore] = useState<CardId[]>([]);
  if (!cardDetails && before !== playable) setBefore(playable);
  return cardDetails ? (
    <Details {...props} details={cardDetails} playable={before} />
  ) : null;
};

export default CardDetailsMoment;
