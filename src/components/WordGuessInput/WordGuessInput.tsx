import { useRef } from "react";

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
        value={value}
        onChange={(e) =>
          onChange(
            fold(e.target.value)
              .replace(/[^A-Z]/g, "")
              .slice(0, hidden),
          )
        }
        onKeyDown={(e) => {
          if (e.key === "Enter" && value.length === hidden) onSubmit();
          else if (e.key === "Escape") onCancel();
        }}
      />
    </div>
  );
}
