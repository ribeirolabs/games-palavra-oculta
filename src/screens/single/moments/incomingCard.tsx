import { HostControls } from "../../../components/HostControls/HostControls";
import { IncomingCard } from "../../../components/IncomingCard/IncomingCard";
import { config } from "../../../engine/config";
import type { PublicPendingCard } from "../../../engine/types";
import { isHeldCard } from "../../../engine/view";
import { useRevealing } from "../../../hooks/useRevealing";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { PausedLine } from "../PausedLine";
import { SingleStage } from "../SingleScreen";
import { undoAction } from "../undoAction";

/**
 * "Qual carta sai?" over the real stage: a red mark, or Esc to refuse the new
 * card. A held streak or prize card is only shown, until Continuar.
 */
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
  const shown = isHeldCard(pending, view.players);
  const keep = () => resolve(hand.length);
  const resume = () =>
    dispatch({ type: "setPause", reason: "manual", paused: false });
  useShortcuts(
    covered
      ? {}
      : paused
        ? { Space: resume }
        : shown
          ? { Enter: keep }
          : { Escape: refuse },
    { capture: true },
  );

  return (
    <div className="fixed inset-0 z-10" inert={covered}>
      <SingleStage
        view={view}
        inert={covered}
        overlay={
          <IncomingCard
            step={shown ? "reveal" : "choose"}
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
          paused ? (
            <PausedLine view={view} dispatch={dispatch} />
          ) : shown ? (
            <HostControls
              tone="gold"
              actions={[
                {
                  label: t("ui-host-controls.resume"),
                  keys: [t("ui-host-controls.keyEnter")],
                  shortcut: "Enter",
                  tone: "gold",
                  onClick: keep,
                },
                undoAction(view, dispatch),
              ]}
              onMenu={() =>
                dispatch({ type: "setPause", reason: "menu", paused: true })
              }
            />
          ) : (
            <HostControls
              status={{ text: t("ui-incoming-card.ask"), tone: "quiet" }}
              actions={[
                {
                  label: t("ui-incoming-card.refuse"),
                  keys: [t("ui-host-controls.keyEsc")],
                  shortcut: "Escape",
                  tone: "outline",
                  onClick: refuse,
                },
                ...(hand.length < config.handSize
                  ? [
                      {
                        label: t("single-fallbacks.keepNew"),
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
          )
        }
      />
    </div>
  );
}

const IncomingCardMoment: Moment = (props) => {
  // Before the return: it must be mounted when the card arrives.
  const revealing = useRevealing(props.view);
  const pending = props.view.pendingCards[0];
  // In a turn, the turn's own stage draws a held streak or prize card
  // (`useHeldCard`): a second stage would restart every animation on it.
  const byTurn =
    pending &&
    props.view.phase.kind === "turn" &&
    isHeldCard(pending, props.view.players);
  return pending && !revealing && !byTurn ? (
    <Incoming {...props} pending={pending} />
  ) : null;
};

export default IncomingCardMoment;
