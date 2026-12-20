import { HostControls } from "../../../components/HostControls/HostControls";
import { TargetPicker } from "../../../components/TargetPicker/TargetPicker";
import type { CardPlay, PlayerId } from "../../../engine/types";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { isCovered } from "../covered";
import { SingleStage } from "../SingleScreen";
import { undoAction } from "../undoAction";

/** Block, Curse, Toll or Card Steal is aimed: the host clicks a player or types their number. */
const Target: Moment = (props) =>
  props.view.phase.kind === "choosingTarget" ? (
    <TargetMoment {...props} play={props.view.phase.play} />
  ) : null;

export default Target;

function TargetMoment({
  view,
  dispatch,
  play,
}: MomentProps & { play: CardPlay }) {
  const now = useNow();
  const covered = isCovered(view);
  // Only a pause carried in by undo: the engine refuses the pick until it ends.
  const paused = view.pauseReasons.includes("manual");
  const pick = (target: PlayerId) => dispatch({ type: "chooseTarget", target });
  // Decision 110: Cancelar undoes the play, card and time back. Only that play,
  // never something else done while picking.
  const canCancel = view.lastActionType === "playCard" && !paused;
  const cancel = () => dispatch({ type: "undo" });
  const resume = () =>
    dispatch({ type: "setPause", reason: "manual", paused: false });
  const openCard = () =>
    dispatch({ type: "openCardDetails", details: { kind: "attack" } });

  const shortcuts: Shortcuts = {};
  if (!covered) {
    // Decision 127: Space resumes a pause, but never starts one during a pick.
    if (paused) shortcuts.Space = resume;
    // The numbers TargetPicker draws: pickable rows in turn order.
    else
      view.targets.forEach((target, i) => {
        shortcuts[String(i + 1)] = () => pick(target);
      });
    if (canCancel) shortcuts.Escape = cancel;
  }
  useShortcuts(shortcuts, { capture: true });

  return (
    <SingleStage
      view={view}
      inert={covered}
      overlay={
        <TargetPicker
          layout="stage"
          card={play.card}
          chooser={play.player}
          players={view.players}
          nextPlayer={view.nextPlayer}
          tiles={view.tiles}
          prizePosition={view.prizePosition}
          pickable={view.targets}
          onPick={paused ? undefined : pick}
          onCancel={canCancel ? cancel : undefined}
          onOpenCard={openCard}
          turnTimer={view.turnTimer}
          now={now}
        />
      }
      controls={
        <HostControls
          status={{
            text: t(
              paused
                ? "wire-card-position.gamePaused"
                : "wire-card-target.hint",
            ),
          }}
          actions={
            paused
              ? [
                  {
                    label: t("ui-host-controls.resume"),
                    keys: [t("ui-host-controls.keySpace")],
                    shortcut: "Space",
                    tone: "gold",
                    onClick: resume,
                  },
                  undoAction(view, dispatch),
                ]
              : [undoAction(view, dispatch)]
          }
          onMenu={() =>
            dispatch({ type: "setPause", reason: "menu", paused: true })
          }
        />
      }
    />
  );
}
