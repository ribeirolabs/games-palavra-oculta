import { HostControls } from "../../../components/HostControls/HostControls";
import { LetterPick } from "../../../components/LetterPick/LetterPick";
import { heldByHost } from "../../../engine/reduce";
import type { Letter } from "../../../engine/types";
import { useShortcuts, type Shortcuts } from "../../../hooks/useShortcuts";
import { useNow } from "../../../hooks/useTicker";
import { t } from "../../../i18n";
import type { Moment, MomentProps } from "../../moment";
import { pickCancel } from "../../pickCancel";
import { isCovered } from "../covered";
import { PausedLine } from "../PausedLine";
import { SingleStage } from "../SingleScreen";
import { undoAction } from "../undoAction";

/** Banned Letter was played: the host clicks or types a free letter. */
const BannedLetter: Moment = (props) =>
  props.view.phase.kind === "choosingLetter" ? (
    <BannedLetterMoment {...props} />
  ) : null;

export default BannedLetter;

function BannedLetterMoment({ view, dispatch }: MomentProps) {
  const now = useNow();
  const covered = isCovered(view);
  const paused = view.pauseReasons.includes("manual");
  const held = view.pauseReasons.some((r) => heldByHost.includes(r));
  const open = !covered && !held;
  const { window, usable } = pickCancel(view, now);
  const canCancel = usable && !held;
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

  return (
    <SingleStage
      view={view}
      inert={covered}
      // The pick draws the word above the veil, so the stage's slot stays empty.
      word={<></>}
      overlay={
        <LetterPick
          view={view}
          now={now}
          cancel={{ window, onCancel: cancel }}
          pick={held ? "paused" : "open"}
          onLetter={open ? choose : undefined}
          dimmed={held}
        />
      }
      controls={
        paused ? (
          <PausedLine view={view} dispatch={dispatch} />
        ) : (
          <HostControls
            tone="gold"
            status={{
              text: t("wire-card-letter.choose"),
              detail: t("wire-card-letter.hint"),
            }}
            actions={[undoAction(view, dispatch)]}
            onMenu={onMenu}
          />
        )
      }
    />
  );
}
