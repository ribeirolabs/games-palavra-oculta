import type { Letter, LetterState } from "../../engine/types";
import { t } from "../../i18n";
import { grid, key, sign, well } from "./variants";

// The engine has no runtime list of letters.
const alphabet = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"] as Letter[];

interface AlphabetProps {
  letters: Record<Letter, LetterState>;
  /** "stage": 13 per row (TV and single screen). "admin": 7 per row. */
  size?: "stage" | "admin";
  /** When given, unused keys are buttons that call it. */
  onLetter?: (letter: Letter) => void;
}

export function Alphabet({ letters, size = "stage", onLetter }: AlphabetProps) {
  return (
    <div
      role="group"
      aria-label={t("ui-alphabet.group")}
      className={grid({ size })}
    >
      {alphabet.map((letter) => {
        const state = letters[letter];
        // A letter removed by a card looks like a wrong one (technical.md).
        const look = state === "removed" ? "wrong" : state;
        const banned = state === "banned" && (
          <div className={sign({ size })}>
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              strokeWidth={3}
            >
              <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8" />
            </svg>
          </div>
        );

        if (onLetter && state === "unused") {
          return (
            <button
              key={letter}
              type="button"
              aria-label={t(
                size === "admin" ? "ui-alphabet.callAdmin" : "ui-alphabet.call",
                {
                  letter,
                },
              )}
              className={key({ size, state: look, clickable: true })}
              onClick={() => onLetter(letter)}
            >
              {letter}
            </button>
          );
        }

        const tile = (
          <div
            key={letter}
            role="img"
            aria-label={t(`ui-alphabet.${state}`, { letter })}
            className={key({ size, state: look })}
          >
            {letter}
            {banned}
          </div>
        );
        // Read-only stage keys sit in a well (tv-round); clickable screens have none (single-screen).
        return size === "stage" && !onLetter ? (
          <div key={letter} className={well()}>
            {tile}
          </div>
        ) : (
          tile
        );
      })}
    </div>
  );
}
