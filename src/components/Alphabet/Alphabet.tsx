import {
  PANEL_FADE,
  PANEL_HOLD,
} from "../../animations/anim-remove-letters.timing";
import type { Letter, LetterState } from "../../engine/types";
import { t } from "../../i18n";
import { shade } from "../WordBoard/variants";
import { grid, key, pickButton, sign, well } from "./variants";

// The engine has no runtime list of letters.
const alphabet = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"] as Letter[];

interface AlphabetProps {
  letters: Record<Letter, LetterState>;
  /** "stage": 13 per row (TV and single screen). "admin": as wide as its place, 7 or 9 per row. */
  size?: "stage" | "admin";
  /** When given, unused keys are buttons that call it. */
  onLetter?: (letter: Letter) => void;
  /** Filling in a word guess: banned keys are buttons too, since the word may hold them. */
  guess?: boolean;
  /**
   * Picking a letter for a card. "open": keys that aren't buttons are darkened.
   * "paused": every key is grey; pass no `onLetter`.
   */
  pick?: "open" | "paused";
  /** No letter can be called now: the uncalled ones are grey, and none is a button. */
  off?: boolean;
  /** Letters a card has just removed: bright red for a moment, then their own look. */
  highlight?: readonly Letter[];
  /** A button's accessible name. Default: calling the letter. */
  buttonLabel?: (letter: Letter) => string;
}

export function Alphabet({
  letters,
  size = "stage",
  onLetter,
  guess = false,
  pick,
  off = false,
  highlight = [],
  buttonLabel = (letter) =>
    t(
      guess
        ? "ui-alphabet.guess"
        : size === "admin"
          ? "ui-alphabet.callAdmin"
          : "ui-alphabet.call",
      { letter },
    ),
}: AlphabetProps) {
  const shading = pick && shade({ by: pick });

  return (
    <div
      role="group"
      aria-label={t("ui-alphabet.group")}
      aria-disabled={off || undefined}
      className={grid({ size })}
    >
      {alphabet.map((letter) => {
        const state = letters[letter];
        // A letter removed by a card looks like a wrong one (technical.md).
        const look =
          state === "removed"
            ? "wrong"
            : off && state === "unused"
              ? "off"
              : state;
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

        if (
          !off &&
          onLetter &&
          (state === "unused" || (guess && state === "banned"))
        ) {
          return pick ? (
            <button
              key={letter}
              type="button"
              aria-label={buttonLabel(letter)}
              className={pickButton({
                className: size === "stage" ? well() : undefined,
              })}
              onClick={() => onLetter(letter)}
            >
              <div className={key({ size, state: look, pickable: true })}>
                {letter}
              </div>
            </button>
          ) : (
            <button
              key={letter}
              type="button"
              aria-label={buttonLabel(letter)}
              className={key({ size, state: look, clickable: true })}
              onClick={() => onLetter(letter)}
            >
              {letter}
              {banned}
            </button>
          );
        }

        // Read-only and pick stage keys sit in a well (tv-round); clickable screens have none (single-screen), even while off.
        const inWell = size === "stage" && !off && (pick || !onLetter);
        const highlighted = highlight.includes(letter);
        const tile = (
          <div
            key={letter}
            role="img"
            aria-label={t(`ui-alphabet.${state}`, { letter })}
            className={key({
              size,
              state: look,
              highlighted,
              className: inWell ? undefined : shading,
            })}
            style={
              highlighted
                ? {
                    animationDelay: `${PANEL_HOLD}s`,
                    animationDuration: `${PANEL_FADE}s`,
                  }
                : undefined
            }
          >
            {letter}
            {banned}
          </div>
        );
        return inWell ? (
          <div key={letter} className={well({ className: shading })}>
            {tile}
          </div>
        ) : (
          tile
        );
      })}
    </div>
  );
}
