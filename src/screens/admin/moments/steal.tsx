import {
  AdminMoment,
  NamedText,
} from "../../../components/AdminMoment/AdminMoment";
import { PickActions } from "../../../components/AdminMoment/PickActions";
import { StealPicker } from "../../../components/StealPicker/StealPicker";
import { config } from "../../../engine/config";
import { heldByHost } from "../../../engine/reduce";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { pickCancel } from "../../pickCancel";
import { stealChoice, type StealChoice } from "../../steal";

/** "Qual carta de Davi?" over the target's cards, with the target moment's header. Clicks only: no keys (screens.md, Admin keyboard). */
const Steal: Moment = (props) => {
  const { view } = props;
  const choice = stealChoice(view);
  // Open card details and a waiting card take the center, as in the turn.
  if (!choice || view.cardDetails !== null || view.pendingCards.length > 0)
    return null;
  return <StealMoment {...props} choice={choice} />;
};

export default Steal;

function StealMoment({
  view,
  dispatch,
  choice,
}: MomentProps & { choice: StealChoice }) {
  const now = useNow();
  const { thief, target, pickable } = choice;
  const { pauseReasons } = view;
  const paused = pauseReasons.includes("manual");
  // The engine refuses the pick until the hold ends.
  const held = pauseReasons.some((r) => heldByHost.includes(r));
  const cancel = pickCancel(view, now);

  return (
    <AdminMoment
      timer={view.turnTimer}
      now={now}
      warnSeconds={config.timerWarningSeconds}
      title={
        <NamedText
          text={t("ui-steal-picker.which")}
          name={view.players.find((p) => p.id === target)?.name ?? ""}
        />
      }
      // It reads as a heading: no closing period.
      subtitle={t("i18n-cards.card-steal.short").replace(/\.$/, "")}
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
          onCancel={
            cancel.usable && !held
              ? () => dispatch({ type: "undo" })
              : undefined
          }
          window={cancel.window}
          now={now}
        />
      }
    >
      <StealPicker
        layout="admin"
        thief={thief}
        target={target}
        players={view.players}
        pickable={pickable}
        onPick={
          held
            ? undefined
            : (card) => dispatch({ type: "chooseSteal", from: target, card })
        }
      />
    </AdminMoment>
  );
}
