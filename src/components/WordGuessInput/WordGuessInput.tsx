import { useRef, useState } from "react";

import { fold } from "../../engine/word";
import { t } from "../../i18n";
import { WordBoard } from "../WordBoard/WordBoard";

export interface WordGuessInputProps {
  /** PublicView.tiles: a hidden letter is null. */
  tiles: (string | null)[];
  prizePosition: number | null;
  /** Letters typed so far, A to Z, one per hidden tile, in order. */
  value: string;
  onChange: (value: string) => void;
  /** Enter, once every hidden tile has a letter. */
  onSubmit: () => void;
  /** Esc. */
  onCancel: () => void;
  /** As WordBoard: width the fan may take, default 1720. */
  maxWidth?: number;
}

export function WordGuessInput({
  tiles,
  prizePosition,
  value,
  onChange,
  onSubmit,
  onCancel,
  maxWidth,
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
        look="stage"
        tiles={tiles}
        prizePosition={prizePosition}
        maxWidth={maxWidth}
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
          if (e.key === "Enter" && value.length === hidden) onSubmit();
          else if (e.key === "Escape") onCancel();
        }}
      />
    </div>
  );
}
