import { HostControls } from "../../../components/HostControls/HostControls";
import { IncomingCard } from "../../../components/IncomingCard/IncomingCard";
import { Stage } from "../../../components/Stage/Stage";
import { config } from "../../../engine/config";
import type { PublicPendingCard } from "../../../engine/types";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";

/** Plain fallback until `wire-incoming-card`: straight to the choice, no reveal. */
function Incoming({
  view,
  dispatch,
  pending,
}: MomentProps & { pending: PublicPendingCard }) {
  const covered =
    view.cardDetails !== null || view.pauseReasons.includes("menu");
  const player = view.players.find((p) => p.id === pending.player);
  const hand = player?.hand ?? [];
  const resolve = (discard: number | "new") =>
    dispatch({ type: "resolveIncomingCard", pending: pending.id, discard });

  return (
    <div className="fixed inset-0 z-10" inert={covered}>
      <Stage
        players={null}
        word={null}
        info={null}
        footer={null}
        overlay={
          <IncomingCard
            step="choose"
            playerName={player?.name ?? pending.player}
            card={pending.card}
            source={pending.source}
            hand={hand}
            onDiscard={resolve}
            onOpenCard={(which) =>
              dispatch({
                type: "openCardDetails",
                details:
                  which === "new"
                    ? { kind: "pending", id: pending.id }
                    : { owner: pending.player, index: which },
              })
            }
          />
        }
        controls={
          <HostControls
            status={{ text: t("ui-incoming-card.ask"), tone: "quiet" }}
            actions={[
              {
                label: t("ui-incoming-card.refuse"),
                tone: "outline",
                onClick: () => resolve("new"),
              },
              ...(hand.length < config.handSize
                ? [
                    {
                      label: t("single-fallbacks.keepNew"),
                      onClick: () => resolve(hand.length),
                    },
                  ]
                : []),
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

const IncomingCardMoment: Moment = (props) => {
  const pending = props.view.pendingCards[0];
  return pending ? <Incoming {...props} pending={pending} /> : null;
};

export default IncomingCardMoment;
