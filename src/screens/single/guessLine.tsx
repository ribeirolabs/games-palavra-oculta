import { HostControls } from "../../components/HostControls/HostControls";
import { t } from "../../i18n";
import { useGuessTyping } from "../guessTyping";
import type { MomentProps } from "../moment";
import { PausedLine } from "./PausedLine";
import { undoAction } from "./undoAction";

const board = { look: "stage" } as const;

/** A typed word guess, the turn's or a Cut In's: its word, control line and keys. */
export function useGuessLine({
  view,
  dispatch,
  guess,
  setGuess,
  text,
  onCheck,
  onCancel,
}: Pick<MomentProps, "view" | "dispatch"> & {
  /** Letters typed so far; null while no guess is open. */
  guess: string | null;
  setGuess: (guess: string) => void;
  /** The line's status, translated. */
  text: string;
  /** Called only once every hidden tile has a letter. */
  onCheck: (filledGuess: string) => void;
  /** Without it, the last action is Desfazer and Esc does nothing. */
  onCancel?: () => void;
}) {
  // The host's pause keeps the typed letters, but stops the typing.
  const paused = view.pauseReasons.includes("manual");
  const { word, typing } = useGuessTyping({
    view,
    dispatch,
    guess,
    setGuess,
    board,
    stopped: paused,
    onCheck,
    onCancel,
  });

  if (!typing) return {};
  const { left, submit, erase, addLetter } = typing;
  return {
    word,
    controls: paused ? (
      <PausedLine view={view} dispatch={dispatch} />
    ) : (
      <HostControls
        tone="gold"
        status={{
          text,
          detail:
            left === 0
              ? t("ui-host-controls.ready")
              : left === 1
                ? t("ui-host-controls.oneLetterLeft")
                : t("ui-host-controls.lettersLeft", { n: left }),
          detailTone: left === 0 ? "gold" : "plain",
        }}
        actions={[
          {
            label: t("ui-host-controls.check"),
            keys: [t("ui-host-controls.keyEnter")],
            shortcut: "Enter",
            tone: left === 0 ? "gold" : "outline",
            disabled: left !== 0,
            onClick: submit,
          },
          {
            label: t("ui-host-controls.erase"),
            keys: [t("ui-host-controls.keyErase")],
            shortcut: "Backspace",
            onClick: erase,
          },
          onCancel
            ? {
                label: t("ui-host-controls.cancel"),
                keys: [t("ui-host-controls.keyEsc")],
                shortcut: "Escape",
                onClick: onCancel,
              }
            : undoAction(view, dispatch),
        ]}
        onMenu={() =>
          dispatch({ type: "setPause", reason: "menu", paused: true })
        }
      />
    ),
    addLetter,
  };
}
