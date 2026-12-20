import { HostControls } from "../../../components/HostControls/HostControls";
import { IncomingCard } from "../../../components/IncomingCard/IncomingCard";
import { config } from "../../../engine/config";
import type { PublicPendingCard } from "../../../engine/types";
import { useRevealing } from "../../../hooks/useRevealing";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { SingleStage } from "../SingleScreen";
import { undoAction } from "../undoAction";

/** "Qual carta sai?" over the real stage: a red mark, or Esc to refuse the new card. */
function Incoming({
  view,
  dispatch,
  pending,
}: MomentProps & { pending: PublicPendingCard }) {
  // Only the layers above this one: `isCovered` also counts this one.
  const covered =
    view.cardDetails !== null ||
    view.pauseReasons.includes("menu") ||
    view.pauseReasons.includes("peek");
  // The engine refuses the choice under the host's pause.
  const paused = view.pauseReasons.includes("manual");
  const player = view.players.find((p) => p.id === pending.player);
  const hand = player?.hand ?? [];
  const resolve = (discard: number | "new") =>
    dispatch({ type: "resolveIncomingCard", pending: pending.id, discard });
  const refuse = () => resolve("new");
  const resume = () =>
    dispatch({ type: "setPause", reason: "manual", paused: false });
  useShortcuts(covered ? {} : paused ? { Space: resume } : { Escape: refuse }, {
    capture: true,
  });

  return (
    <div className="fixed inset-0 z-10" inert={covered}>
      <SingleStage
        view={view}
        inert={covered}
        overlay={
          <IncomingCard
            step="choose"
            playerName={player?.name ?? pending.player}
            card={pending.card}
            source={pending.source}
            hand={hand}
            onDiscard={paused ? undefined : resolve}
            onOpenCard={(which) =>
              dispatch({
                type: "openCardDetails",
                details:
                  which === "new"
                    ? { kind: "pending", id: pending.id }
                    : { kind: "hand", owner: pending.player, index: which },
              })
            }
          />
        }
        controls={
          <HostControls
            lead={
              paused
                ? {
                    label: t("ui-host-controls.resume"),
                    keys: [t("ui-host-controls.keySpace")],
                    shortcut: "Space",
                    tone: "outline",
                    onClick: resume,
                  }
                : undefined
            }
            status={{
              text: t(
                paused ? "ui-host-controls.paused" : "ui-incoming-card.ask",
              ),
              tone: "quiet",
            }}
            actions={[
              {
                label: t("ui-incoming-card.refuse"),
                keys: [t("ui-host-controls.keyEsc")],
                shortcut: "Escape",
                tone: "outline",
                disabled: paused,
                onClick: refuse,
              },
              ...(hand.length < config.handSize
                ? [
                    {
                      label: t("single-fallbacks.keepNew"),
                      disabled: paused,
                      onClick: () => resolve(hand.length),
                    },
                  ]
                : []),
              undoAction(view, dispatch),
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
  // Before the return: it must be mounted when the card arrives.
  const revealing = useRevealing(props.view);
  const pending = props.view.pendingCards[0];
  return pending && !revealing ? (
    <Incoming {...props} pending={pending} />
  ) : null;
};

export default IncomingCardMoment;
