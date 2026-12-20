import { Alphabet } from "../../../components/Alphabet/Alphabet";
import {
  HostControls,
  type HostAction,
} from "../../../components/HostControls/HostControls";
import { stage } from "../../../components/Stage/variants";
import { footer } from "../../../components/StageFooter/variants";
import { WordBoard } from "../../../components/WordBoard/WordBoard";
import { StagePick } from "../../../components/XRayPick/XRayPick";
import { heldByHost } from "../../../engine/reduce";
import type { CardPlay, Letter } from "../../../engine/types";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { isCovered } from "../covered";
import { SingleStage } from "../SingleScreen";
import { undoAction } from "../undoAction";

/** Banned Letter was played: the host clicks or types a free letter. */
const BannedLetter: Moment = (props) =>
  props.view.phase.kind === "choosingLetter" ? (
    <BannedLetterMoment {...props} play={props.view.phase.play} />
  ) : null;

export default BannedLetter;

function BannedLetterMoment({
  view,
  dispatch,
  play,
}: MomentProps & { play: CardPlay }) {
  const now = useNow();
  const covered = isCovered(view);
  const paused = view.pauseReasons.includes("manual");
  const held = view.pauseReasons.some((r) => heldByHost.includes(r));
  const open = !covered && !held;
  // Decision 110: Cancelar undoes the play, card and time back. Only that play,
  // never something else done while picking.
  const canCancel = view.lastActionType === "playCard" && !held;
  const choose = (letter: Letter) => dispatch({ type: "chooseLetter", letter });
  const cancel = () => dispatch({ type: "undo" });
  const resumeGame = () =>
    dispatch({ type: "setPause", reason: "manual", paused: false });

  const shortcuts: Shortcuts = {};
  if (!covered) {
    if (!held) {
      for (const letter of Object.keys(view.letters) as Letter[]) {
        if (view.letters[letter] === "unused")
          shortcuts[letter] = () => choose(letter);
      }
    }
    // Decision 127: Space resumes a pause, but never starts one during a pick.
    if (paused) shortcuts.Space = resumeGame;
    if (canCancel) shortcuts.Escape = cancel;
  }
  useShortcuts(shortcuts, { capture: true });

  const onMenu = () =>
    dispatch({ type: "setPause", reason: "menu", paused: true });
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
        <>
          <StagePick
            card={play.card}
            question={t("wire-card-letter.question")}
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
                dimmed={held}
              />
            }
          />
          {/* A copy of the footer's alphabet, over it and above the veil. */}
          <div className={stage().footer()}>
            <div className={footer().place()}>
              <div className={footer().alphabet()}>
                <Alphabet
                  letters={view.letters}
                  pick={held ? "paused" : "open"}
                  onLetter={open ? choose : undefined}
                  buttonLabel={(letter) =>
                    t("wire-card-letter.ban", { letter })
                  }
                />
              </div>
            </div>
          </div>
        </>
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
              text: t("wire-card-letter.choose"),
              detail: t("wire-card-letter.hint"),
            }}
            actions={canCancel ? [cancelAction, undo] : [undo]}
            onMenu={onMenu}
          />
        )
      }
    />
  );
}
