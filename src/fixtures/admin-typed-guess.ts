import type { GameState } from "../engine/types";
import { publicView } from "../engine/view";
import { guessKey } from "../tv/typedGuess";

const KEY = "palavra-oculta:typed-guess";

/** What the admin panel's window sends the TV while the host types `guess`. */
export function sendGuess(state: GameState, guess: string) {
  const old = localStorage.getItem(KEY);
  const value = JSON.stringify({ key: guessKey(publicView(state)), guess });
  localStorage.setItem(KEY, value);
  // The browser only tells the other windows.
  window.dispatchEvent(
    new StorageEvent("storage", { key: KEY, oldValue: old, newValue: value }),
  );
}

export const forgetGuess = () => localStorage.removeItem(KEY);
