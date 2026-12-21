import { useRef } from "react";

import { HostControls } from "../../components/HostControls/HostControls";
import { WordBoard } from "../../components/WordBoard/WordBoard";
import { fillGuess } from "../../components/WordGuessInput/fillGuess";
import { WordGuessInput } from "../../components/WordGuessInput/WordGuessInput";
import type { Letter } from "../../engine/types";
import { useShortcuts, type Shortcuts } from "../../hooks/useShortcuts";
import { t } from "../../i18n";
import { playClick } from "../../sounds/click";
import type { MomentProps } from "../moment";
import { isCovered } from "./covered";
import { PausedLine } from "./PausedLine";
import { togglePause } from "./turnState";
import { undoAction } from "./undoAction";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];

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
  const guessBox = useRef<HTMLDivElement>(null);
  const open = guess !== null;
  const typed = guess ?? "";
  const covered = isCovered(view);
  // The host's pause keeps the typed letters, but stops the typing.
  const paused = view.pauseReasons.includes("manual");
  const hidden = view.tiles.filter((tile) => tile === null).length;
  const left = hidden - typed.length;

  /** False when the key must be silent. */
  const submit = () => {
    if (left !== 0) return false;
    onCheck(fillGuess(view.tiles, typed));
  };
  // Back to the input, so Enter checks the guess instead of pressing the clicked button.
  const focusInput = () => guessBox.current?.querySelector("input")?.focus();
  /** False when the word is full. */
  const addLetter = (letter: Letter) => {
    if (left > 0) setGuess(typed + letter);
    focusInput();
    return left > 0;
  };
  const erase = () => {
    setGuess(typed.slice(0, -1));
    focusInput();
  };

  const shortcuts: Shortcuts = {};
  if (open && !covered && paused) {
    shortcuts.Space = () => togglePause(view, dispatch);
  } else if (open && !covered) {
    // For when a click elsewhere took the focus from the guess input.
    for (const letter of alphabet) shortcuts[letter] = () => addLetter(letter);
    shortcuts.Backspace = () => {
      erase();
      return false;
    };
    shortcuts.Enter = submit;
    if (onCancel) shortcuts.Escape = onCancel;
  }
  useShortcuts(shortcuts);

  if (!open) return {};
  return {
    word: (
      <div ref={guessBox}>
        {paused ? (
          <WordBoard
            look="stage"
            tiles={view.tiles}
            prizePosition={view.prizePosition}
            guess={typed}
          />
        ) : (
          <WordGuessInput
            tiles={view.tiles}
            prizePosition={view.prizePosition}
            value={typed}
            onChange={(next) => {
              if (next.length > typed.length) playClick();
              setGuess(next);
            }}
            onSubmit={() => {
              if (submit() !== false) playClick();
            }}
            onCancel={() => {
              if (!onCancel) return;
              playClick();
              onCancel();
            }}
          />
        )}
      </div>
    ),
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
    // Under a pause or once the word is full, the on-screen letters aren't buttons.
    addLetter: paused || left === 0 ? undefined : addLetter,
  };
}
