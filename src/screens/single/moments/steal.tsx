import { HostControls } from "../../../components/HostControls/HostControls";
import { StealPicker } from "../../../components/StealPicker/StealPicker";
import type { CardId } from "../../../engine/types";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { pickCancel } from "../../pickCancel";
import { stealChoice, type StealChoice } from "../../steal";
import { isCovered } from "../covered";
import { PausedLine } from "../PausedLine";
import { SingleStage } from "../SingleScreen";
import { undoAction } from "../undoAction";

/** A Card Steal got through: the host clicks one of the target's cards or types its number. */
const Steal: Moment = (props) => {
  const choice = stealChoice(props.view);
  return choice && <StealMoment {...props} choice={choice} />;
};

export default Steal;

function StealMoment({
  view,
  dispatch,
  choice,
}: MomentProps & { choice: StealChoice }) {
  const now = useNow();
  const { thief, target, pickable } = choice;
  const covered = isCovered(view);
  // Only a pause carried in by undo: the engine refuses the pick until it ends.
  const paused = view.pauseReasons.includes("manual");
  const { window, usable } = pickCancel(view, now);
  const canCancel = usable && !paused;
  const pick = (card: CardId) =>
    dispatch({ type: "chooseSteal", from: target, card });
  const cancel = () => dispatch({ type: "undo" });
  const resume = () =>
    dispatch({ type: "setPause", reason: "manual", paused: false });

  const shortcuts: Shortcuts = {};
  if (!covered) {
    if (paused) shortcuts.Space = resume;
    // The numbers StealPicker draws: pickable cards in hand order.
    else
      pickable.forEach((card, i) => {
        shortcuts[String(i + 1)] = () => pick(card);
      });
    if (canCancel) shortcuts.Escape = cancel;
  }
  useShortcuts(shortcuts, { capture: true });

  return (
    <SingleStage
      view={view}
      inert={covered}
      overlay={
        <StealPicker
          layout="stage"
          thief={thief}
          target={target}
          players={view.players}
          tiles={view.tiles}
          prizePosition={view.prizePosition}
          pickable={pickable}
          onPick={paused ? undefined : pick}
          onCancel={window || canCancel ? cancel : undefined}
          cancelWindow={window}
          enter={view.lastActionType !== "chooseTarget"}
          turnTimer={view.turnTimer}
          now={now}
        />
      }
      controls={
        paused ? (
          <PausedLine view={view} dispatch={dispatch} />
        ) : (
          <HostControls
            status={{ text: t("wire-card-steal.hint") }}
            actions={[undoAction(view, dispatch)]}
            onMenu={() =>
              dispatch({ type: "setPause", reason: "menu", paused: true })
            }
          />
        )
      }
    />
  );
}
