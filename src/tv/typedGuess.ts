import { useEffect, useSyncExternalStore } from "react";

import type { PublicView } from "../engine/types";

const KEY = "palavra-oculta:typed-guess";

/**
 * Names the word guess that can be typed now, or null. A miss changes it even
 * when the same player keeps the turn, and so does a tile that opens or closes.
 */
export function guessKey(view: PublicView): string | null {
  const { phase } = view;
  const guesser =
    phase.kind === "turn"
      ? view.turn?.player
      : phase.kind === "cutInGuess"
        ? phase.player
        : undefined;
  const player = view.players.find((p) => p.id === guesser);
  if (!player) return null;
  const hidden = view.tiles.filter((tile) => tile === null).length;
  return [
    view.roundNumber,
    phase.kind,
    player.id,
    hidden,
    player.wrongGuesses,
  ].join(":");
}

/**
 * For the admin panel: sends the letters typed so far to the TV window, outside
 * the game record, so undo and the history never see them. Only what the host
 * typed goes in, never the word.
 */
export function usePublishGuess(key: string | null, guess: string | null) {
  useEffect(() => {
    if (key === null || guess === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ key, guess }));
  }, [key, guess]);
  useEffect(() => {
    const stop = () => localStorage.removeItem(KEY);
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      stop();
    };
  }, []);
}

function subscribe(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

const getSnapshot = () => localStorage.getItem(KEY);

/** For the TV: the letters typed for the guess `view` waits for, if any. */
export function useTypedGuess(view: PublicView): string | undefined {
  const stored = useSyncExternalStore(subscribe, getSnapshot);
  if (stored === null) return undefined;
  try {
    const { key, guess } = JSON.parse(stored);
    // A leftover from another turn has another key.
    return key === guessKey(view) && /^[A-Z]*$/.test(guess) ? guess : undefined;
  } catch {
    return undefined;
  }
}
