import { useRef, useState } from "react";

import { fold } from "../../engine/word";
import { t } from "../../i18n";
import { WordBoard } from "../WordBoard/WordBoard";

/** The word it types on: the stage's fan or the host panel's flat tiles. */
export type GuessBoard = { look: "stage" } | { look: "host"; word: string };

export interface WordGuessInputProps {
  /** Default: the stage's. */
  board?: GuessBoard;
  /** PublicView.tiles: a hidden letter is null. */
  tiles: (string | null)[];
  prizePosition: number | null;
  /** Letters typed so far, A to Z, one per hidden tile, in order. */
  value: string;
  onChange: (value: string) => void;
  /** Enter, once every hidden tile has a letter. Not Shift + Enter, which judges a Cut In on the host panel. */
  onSubmit: () => void;
  /** Esc. */
  onCancel: () => void;
}

export function WordGuessInput({
  board = { look: "stage" },
  tiles,
  prizePosition,
  value,
  onChange,
  onSubmit,
  onCancel,
}: WordGuessInputProps) {
  const input = useRef<HTMLInputElement>(null);
  const hidden = tiles.filter((letter) => letter === null).length;
  // While an accent is being composed, the raw text stays here so the
  // composition isn't cut; it is folded and sent once it ends.
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (raw: string) =>
    onChange(
      fold(raw)
        .replace(/[^A-Z]/g, "")
        .slice(0, hidden),
    );

  return (
    // The input inside takes the keys; a click on the word only refocuses it.
    <div onClick={() => input.current?.focus()}>
      <WordBoard
        {...board}
        tiles={tiles}
        prizePosition={prizePosition}
        guess={value}
      />
      <input
        ref={input}
        className="sr-only"
        autoFocus
        autoComplete="off"
        aria-label={t("ui-word-guess-input.input")}
        spellCheck={false}
        autoCorrect="off"
        value={draft ?? value}
        onCompositionStart={(e) => setDraft(e.currentTarget.value)}
        onCompositionEnd={(e) => {
          setDraft(null);
          commit(e.currentTarget.value);
        }}
        onChange={(e) =>
          draft !== null ? setDraft(e.target.value) : commit(e.target.value)
        }
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Enter" && !e.shiftKey && value.length === hidden)
            onSubmit();
          else if (e.key === "Escape") onCancel();
        }}
      />
    </div>
  );
}
