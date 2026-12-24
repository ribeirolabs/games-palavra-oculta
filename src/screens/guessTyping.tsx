import { useRef, type KeyboardEvent, type ReactNode } from "react";

import { WordBoard } from "../components/WordBoard/WordBoard";
import { fillGuess } from "../components/WordGuessInput/fillGuess";
import {
  WordGuessInput,
  type GuessBoard,
} from "../components/WordGuessInput/WordGuessInput";
import type { HostView, Letter } from "../engine/types";
import { useShortcuts, type Shortcuts } from "../hooks/useShortcuts";
import { playClick } from "../sounds/click";
import type { Dispatch } from "../storage/useGame";
import { isCovered } from "./single/covered";
import { togglePause } from "./single/turnState";
import { canUndo, undoKeys } from "./undo";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];

/** An open typed guess, for the controls around the word. */
export interface GuessTyping {
  /** Hidden tiles still without a letter. */
  left: number;
  /** The letters stay, but nothing types, checks or erases. */
  stopped: boolean;
  /** False when the key must be silent. */
  submit: () => false | undefined;
  erase: () => void;
  /** Undefined when the on-screen letters aren't buttons: stopped, or the word is full. */
  addLetter?: (letter: Letter) => void;
}

/** Typing a word guess on the word, the turn's or a Cut In's: its board and keys, on both screens. */
export function useGuessTyping({
  view,
  dispatch,
  guess,
  setGuess,
  board,
  stopped,
  onCheck,
  onCancel,
}: {
  view: HostView;
  dispatch: Dispatch;
  /** Letters typed so far; null while no guess is open. */
  guess: string | null;
  setGuess: (guess: string) => void;
  board: GuessBoard;
  stopped: boolean;
  /** Called only once every hidden tile has a letter. */
  onCheck: (filledGuess: string) => void;
  /** Without it, Esc does nothing. */
  onCancel?: () => void;
}): { word?: ReactNode; typing?: GuessTyping } {
  const guessBox = useRef<HTMLDivElement>(null);
  const open = guess !== null;
  const typed = guess ?? "";
  const covered = isCovered(view);
  const hidden = view.tiles.filter((tile) => tile === null).length;
  const left = hidden - typed.length;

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
  if (open && !covered && view.pauseReasons.includes("manual")) {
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
  const tiles = { tiles: view.tiles, prizePosition: view.prizePosition };
  return {
    word: (
      <div ref={guessBox}>
        {stopped ? (
          <WordBoard {...board} {...tiles} guess={typed} />
        ) : (
          <WordGuessInput
            {...tiles}
            board={board}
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
    typing: {
      left,
      stopped,
      submit,
      erase,
      addLetter: stopped || left === 0 ? undefined : addLetter,
    },
  };
}

/**
 * The undo moments skip keys typed in an input, so a Cut In guess catches its
 * input's Ctrl Z with this. Off the input, the undo moment takes it.
 */
export const undoInInput =
  (view: HostView, dispatch: Dispatch) => (e: KeyboardEvent) => {
    if (e.defaultPrevented || e.nativeEvent.isComposing) return;
    const combo =
      (e.ctrlKey ? "Ctrl+" : "") +
      (e.metaKey ? "Meta+" : "") +
      e.key.toUpperCase();
    if (
      e.altKey ||
      e.shiftKey ||
      e.repeat ||
      !(undoKeys as readonly string[]).includes(combo) ||
      !canUndo(view)
    )
      return;
    e.preventDefault();
    playClick();
    dispatch({ type: "undo" });
  };
