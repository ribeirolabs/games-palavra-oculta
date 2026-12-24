import {
  AdminCountdown,
  TurnPaused,
} from "../../../components/AdminChoice/AdminChoice";
import { AdminMoment } from "../../../components/AdminMoment/AdminMoment";
import { PickActions } from "../../../components/AdminMoment/PickActions";
import { TargetPicker } from "../../../components/TargetPicker/TargetPicker";
import { heldByHost } from "../../../engine/reduce";
import type { Attack, PublicTimer } from "../../../engine/types";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";

/** host-panel, "Ataque esperando a defesa" and "Desvio: para quem vai o ataque". Clicks only: no keys (screens.md, Admin keyboard). */
const Reaction: Moment = (props) => {
  const { view } = props;
  const { phase, countdown } = view;
  // Open card details and a waiting card take the center, as in the turn.
  if (view.cardDetails !== null || view.pendingCards.length > 0) return null;
  if (phase.kind === "reaction" && countdown)
    return <Countdown {...props} attack={phase.attack} countdown={countdown} />;
  if (phase.kind === "choosingRedirectTarget")
    return <DeflectPick {...props} attack={phase.attack} />;
  return null;
};

export default Reaction;

/** The host answers also after zero: nothing moves on its own. */
function Countdown({
  view,
  dispatch,
  attack,
  countdown,
}: MomentProps & { attack: Attack; countdown: PublicTimer }) {
  const now = useNow();
  const { pauseReasons } = view;
  return (
    <AdminCountdown
      attack={attack}
      players={view.players}
      countdown={countdown}
      turnTimer={view.turnTimer}
      now={now}
      playable={view.playable}
      // The engine refuses both answers under these pauses.
      locked={pauseReasons.some((r) => heldByHost.includes(r))}
      onDefend={(card) =>
        dispatch({ type: "playDefense", card, by: attack.target })
      }
      onLetThrough={() => dispatch({ type: "letAttackThrough" })}
      onOpenAttack={() =>
        dispatch({ type: "openCardDetails", details: { kind: "attack" } })
      }
      onResume={
        pauseReasons.includes("manual")
          ? () =>
              dispatch({ type: "setPause", reason: "manual", paused: false })
          : undefined
      }
    />
  );
}

function DeflectPick({
  view,
  dispatch,
  attack,
}: MomentProps & { attack: Attack }) {
  const now = useNow();
  const { pauseReasons, turnTimer } = view;
  const paused = pauseReasons.includes("manual");
  // The engine refuses the pick until the hold ends.
  const held = pauseReasons.some((r) => heldByHost.includes(r));
  // Decision 110: Cancelar undoes the Deflect, back to the countdown. Only that
  // play, never something else done while picking.
  const canCancel = view.lastActionType === "playDefense" && !held;

  return (
    <AdminMoment
      // The pick has no clock, so no ring.
      timer={null}
      now={now}
      title={t("wire-reaction.title")}
      subtitle={t("wire-reaction.subtitle", {
        name:
          view.players.find((p) => p.id === attack.target)?.name ??
          attack.target,
        card: t(`i18n-cards.${attack.card}.name`),
      })}
      paused={paused}
      actions={
        <>
          {turnTimer && <TurnPaused turnTimer={turnTimer} now={now} />}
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
          />
        </>
      }
    >
      {/* No onOpenCard: the Deflect already left the hand, so it has no details. */}
      <TargetPicker
        layout="admin"
        redirect
        card="deflect"
        chooser={attack.target}
        players={view.players}
        nextPlayer={view.nextPlayer}
        pickable={view.targets}
        onPick={
          held
            ? undefined
            : (target) => dispatch({ type: "chooseRedirectTarget", target })
        }
      />
    </AdminMoment>
  );
}
