import { useEffectEvent, useLayoutEffect, useRef } from "react";

import { reducedMotion } from "../animations/motion";
import type { GameState } from "../engine/types";
import { roundStartSounds } from "../sounds/cues";
import { playSounds } from "../sounds/player";

/**
 * Plays the new word's sound. Only `App` calls it: the first round starts as
 * the lobby gives way to the game's screen, which can't tell a new game from a
 * loaded one. Silent with no game before (`undefined` while loading) and on
 * the TV, which passes `null`.
 */
export function useRoundStart(
  state: GameState | null | undefined,
  /** Returns what stops a sound still to come. Only stories pass one. */
  play: typeof playSounds = playSounds,
): void {
  const last = useRef(state);
  const playNew = useEffectEvent(() => {
    if (!last.current || !state) return;
    const cues = roundStartSounds(last.current, state, reducedMotion());
    return cues.length > 0 ? play(cues) : undefined;
  });
  // Only the number of words, so a pause or a new screen mode doesn't stop the
  // sound. An undo of the round does.
  useLayoutEffect(() => playNew(), [state?.usedWords.length]);
  // After the one above, which needs the state before.
  useLayoutEffect(() => {
    last.current = state;
  }, [state]);
}
