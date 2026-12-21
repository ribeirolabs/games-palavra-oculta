import { AdminMoment } from "../../../components/AdminMoment/AdminMoment";
import { PickActions } from "../../../components/AdminMoment/PickActions";
import { TargetPicker } from "../../../components/TargetPicker/TargetPicker";
import { config } from "../../../engine/config";
import { heldByHost } from "../../../engine/reduce";
import type { CardPlay } from "../../../engine/types";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { pickCancel } from "../../pickCancel";

/** host-panel-responsive-target: "Bloqueio em quem?" over the player tiles. Clicks only: no keys (screens.md, Admin keyboard). */
const Target: Moment = (props) => {
  const { view } = props;
  // Open card details and a waiting card take the center, as in the turn.
  if (
    view.phase.kind !== "choosingTarget" ||
    view.cardDetails !== null ||
    view.pendingCards.length > 0
  )
    return null;
  return <TargetMoment {...props} play={view.phase.play} />;
};

export default Target;

function TargetMoment({
  view,
  dispatch,
  play,
}: MomentProps & { play: CardPlay }) {
  const now = useNow();
  const { pauseReasons } = view;
  const paused = pauseReasons.includes("manual");
  // The engine refuses the pick until the hold ends.
  const held = pauseReasons.some((r) => heldByHost.includes(r));
  const cancel = pickCancel(view, now);
  const canCancel = cancel.usable && !held;

  return (
    <AdminMoment
      timer={view.turnTimer}
      now={now}
      warnSeconds={config.timerWarningSeconds}
      title={t("wire-card-target.title", {
        card: t(`i18n-cards.${play.card}.name`),
      })}
      // It reads as a heading: no closing period.
      subtitle={t(`i18n-cards.${play.card}.short`).replace(/\.$/, "")}
      paused={paused}
      actions={
        <PickActions
          onResume={
            paused
              ? () =>
                  dispatch({
                    type: "setPause",
                    reason: "manual",
                    paused: false,
                  })
              : undefined
          }
          onCancel={canCancel ? () => dispatch({ type: "undo" }) : undefined}
          window={cancel.window}
          now={now}
        />
      }
    >
      <TargetPicker
        layout="admin"
        card={play.card}
        chooser={play.player}
        players={view.players}
        nextPlayer={view.nextPlayer}
        pickable={view.targets}
        onPick={
          held
            ? undefined
            : (target) => dispatch({ type: "chooseTarget", target })
        }
        onOpenCard={() =>
          dispatch({ type: "openCardDetails", details: { kind: "attack" } })
        }
      />
    </AdminMoment>
  );
}
