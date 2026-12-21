import { useState } from "react";

import { HostControls } from "../../../components/HostControls/HostControls";
import { WordBoard } from "../../../components/WordBoard/WordBoard";
import { StagePick } from "../../../components/XRayPick/XRayPick";
import { heldByHost } from "../../../engine/reduce";
import type { CardPlay } from "../../../engine/types";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { pickCancel } from "../../pickCancel";
import { isCovered } from "../covered";
import { PausedLine } from "../PausedLine";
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
  const { window, usable } = pickCancel(view, now);
  const canCancel = usable && !held;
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
          cancel={{ window, onCancel: cancel }}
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
          <PausedLine view={view} dispatch={dispatch} />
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
            actions={[undoAction(view, dispatch)]}
            onMenu={onMenu}
          />
        )
      }
    />
  );
}
