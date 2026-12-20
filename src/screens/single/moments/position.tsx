import { useState } from "react";

import {
  HostControls,
  type HostAction,
} from "../../../components/HostControls/HostControls";
import { WordBoard } from "../../../components/WordBoard/WordBoard";
import { StagePick } from "../../../components/XRayPick/XRayPick";
import { heldByHost } from "../../../engine/reduce";
import type { CardPlay } from "../../../engine/types";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { isCovered } from "../covered";
import { SingleStage } from "../SingleScreen";
import { undoAction } from "../undoAction";

/** X-Ray was played: the host clicks a hidden tile. */
const Position: Moment = (props) =>
  props.view.phase.kind === "choosingPosition" ? (
    <PositionMoment {...props} play={props.view.phase.play} />
  ) : null;

export default Position;

function PositionMoment({
  view,
  dispatch,
  play,
}: MomentProps & { play: CardPlay }) {
  const now = useNow();
  const [hover, setHover] = useState<number | null>(null);
  const covered = isCovered(view);
  const paused = view.pauseReasons.includes("manual");
  const held = view.pauseReasons.some((r) => heldByHost.includes(r));
  // Decision 110: Cancelar undoes the play, card and time back. Only that play,
  // never something else done while picking.
  const canCancel = view.lastActionType === "playCard" && !held;
  const cancel = () => dispatch({ type: "undo" });
  const resumeGame = () =>
    dispatch({ type: "setPause", reason: "manual", paused: false });

  const shortcuts: Shortcuts = {};
  if (!covered) {
    // Decision 127: Space resumes a pause, but never starts one during a pick.
    if (paused) shortcuts.Space = resumeGame;
    if (canCancel) shortcuts.Escape = cancel;
  }
  useShortcuts(shortcuts, { capture: true });

  const onMenu = () =>
    dispatch({ type: "setPause", reason: "menu", paused: true });
  const star = hover !== null && hover === view.prizePosition;
  const resume: HostAction = {
    label: t("ui-host-controls.resume"),
    keys: [t("ui-host-controls.keySpace")],
    shortcut: "Space",
    tone: "gold",
    onClick: resumeGame,
  };
  const cancelAction: HostAction = {
    label: t("ui-target-picker.cancel"),
    keys: [t("ui-host-controls.keyEsc")],
    shortcut: "Escape",
    icon: (
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
        <path
          d="M5 5l14 14M19 5L5 19"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
        />
      </svg>
    ),
    onClick: cancel,
  };
  const undo = undoAction(view, dispatch);

  return (
    <SingleStage
      view={view}
      inert={covered}
      // The pick draws the word above the veil, so the stage's slot stays empty.
      word={<></>}
      overlay={
        <StagePick
          card={play.card}
          question={t("ui-x-ray-pick.question")}
          playerName={
            view.players.find((p) => p.id === play.player)?.name ?? ""
          }
          turnTimer={view.turnTimer}
          now={now}
          word={
            <WordBoard
              look="stage"
              tiles={view.tiles}
              prizePosition={view.prizePosition}
              onPick={
                held
                  ? undefined
                  : (position) => dispatch({ type: "choosePosition", position })
              }
              dimmed={held}
              onPickHover={setHover}
            />
          }
        />
      }
      controls={
        paused ? (
          <HostControls
            status={{ text: t("wire-card-position.gamePaused") }}
            actions={[resume, undo]}
            onMenu={onMenu}
          />
        ) : (
          <HostControls
            tone="gold"
            status={{
              text: t("wire-card-position.choose"),
              detail: t(
                star ? "ui-x-ray-pick.starRule" : "wire-card-position.hint",
              ),
              detailTone: star ? "prize" : "plain",
            }}
            actions={canCancel ? [cancelAction, undo] : [undo]}
            onMenu={onMenu}
          />
        )
      }
    />
  );
}
