import { useEffect, useEffectEvent, useLayoutEffect, useRef } from "react";

import { reducedMotion } from "../animations/motion";
import {
  closedDetails,
  playedFromDetails,
} from "../animations/played-from-details";
import { ground } from "../animations/undone-play";
import type { PublicView } from "../engine/types";
import {
  attackOpenSounds,
  attackWarningSounds,
  selfPlaySounds,
  soundsFor,
  turnSounds,
  wrongWordSounds,
} from "../sounds/cues";
import { playSounds, prepareOnGesture } from "../sounds/player";

/**
 * Plays the last action's sounds, a wrong word guess, a card with no event and the turn passing, in time with their scenes, by `AnimationQueue`'s
 * rule: events seen on mount are silent, and an empty list (after an undo)
 * resets the ids seen. Only the host's window calls it, never the TV.
 */
export function useSounds(
  view: PublicView,
  /** Returns what stops the sounds still to come. Only stories pass one. */
  play: typeof playSounds = playSounds,
) {
  useEffect(prepareOnGesture, []);

  const highest = Math.max(0, ...view.events.map((event) => event.id));
  const seen = useRef(highest);
  // The view before: the effects below read it before the last one moves it on.
  const last = useRef(view);
  // Details a closing view left. CardDetailsMotion keeps them through its close
  // scene, about 0.3 s; here only for the view right after.
  const closed = useRef<ReturnType<typeof closedDetails>>(null);
  // The sword of an attack's board: only an undo stops it, never the pick.
  const sword = useRef<(() => void) | null>(null);
  const playNew = useEffectEvent(() => {
    const details = last.current.cardDetails ?? closed.current;
    const fromDetails = playedFromDetails(details, last.current, view);
    // All the new ones: a letter can come before the card or round end it brings.
    const fresh = view.events.filter((event) => event.id > seen.current);
    const cues = fresh.flatMap((event) =>
      soundsFor(event, view, reducedMotion(), fromDetails),
    );
    const opens = fresh.flatMap((event) =>
      attackOpenSounds(event, view, reducedMotion()),
    );
    if (opens.length > 0) sword.current = play(opens);
    seen.current = highest;
    return cues.length > 0 ? play(cues) : undefined;
  });

  // A layout effect, as the scenes use, so both start together.
  useLayoutEffect(() => playNew(), [highest]);

  // The turn passing has no event. Its own effect, so the menu, which empties
  // the events, doesn't stop it: the plate goes on too.
  const playTurn = useEffectEvent(() => {
    const cues = turnSounds(last.current, view, reducedMotion());
    return cues.length > 0 ? play(cues) : undefined;
  });
  useLayoutEffect(() => playTurn(), [view.turn?.player]);
  // A defense countdown opening has no event. Before the effect that moves
  // `last` on, which it compares with.
  const playWarning = useEffectEvent(() => {
    const cues = attackWarningSounds(last.current, view, reducedMotion());
    return cues.length > 0 ? play(cues) : undefined;
  });
  useLayoutEffect(() => playWarning(), [view.countdown?.id]);
  // A card's help still to come, and the scene it waits for: it drops with it.
  const helping = useRef<{ stop: () => void; ground: string } | null>(null);
  const playEventless = useEffectEvent(() => {
    // An undo empties the events and leaves the pick. A pick that opens a
    // countdown has no events either, so it is told apart: the sword must
    // sound the same whatever the target holds.
    if (
      sword.current &&
      view.events.length === 0 &&
      view.phase.kind !== "choosingTarget" &&
      view.lastActionType !== "chooseTarget"
    ) {
      sword.current();
      sword.current = null;
    }
    if (helping.current && helping.current.ground !== ground(view)) {
      helping.current.stop();
      helping.current = null;
    }
    const wrong = wrongWordSounds(last.current, view);
    // At once, so there is nothing to stop.
    if (wrong.length > 0) play(wrong);
    const self = selfPlaySounds(last.current, view, reducedMotion());
    if (self.length > 0)
      helping.current = { stop: play(self), ground: ground(view) };
  });
  useEffect(
    () => () => {
      helping.current?.stop();
      helping.current = null;
      sword.current?.();
      sword.current = null;
    },
    [],
  );
  // After the one above, which needs the view before.
  useLayoutEffect(() => {
    playEventless();
    closed.current = closedDetails(last.current, view);
    last.current = view;
  }, [view]);
}
