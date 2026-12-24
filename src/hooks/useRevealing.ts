import { useLayoutEffect, useState } from "react";

import {
  DIRECT_LENGTH,
  HIT_LENGTH,
  REDUCED_LENGTH as REDUCED_HIT,
} from "../animations/anim-attack-defend.timing";
import {
  FALLBACK_LENGTH,
  REVERSE_LENGTH,
} from "../animations/anim-attack-redirect.timing";
import { discardSteps } from "../animations/anim-discard.timing";
import {
  CHOOSE_AT,
  CHOOSE_HOLD,
  HAND_LENGTH,
  HELD_LENGTH,
  REDUCED_LENGTH,
  TRAY_CHOOSE_AT,
  TRAY_HAND_LENGTH,
} from "../animations/anim-earn-card.timing";
import { lastPlaceSeconds } from "../animations/anim-last-place.timing";
import { letterSteps } from "../animations/anim-letter.timing";
import { endedSeconds } from "../animations/anim-played-card.timing";
import { podiumSteps } from "../animations/anim-podium.timing";
import { boughtSeconds, shopHold } from "../animations/anim-shop.timing";
import { skipSeconds } from "../animations/anim-shop-skip.timing";
import { roundEndSteps } from "../animations/anim-round-end.timing";
import {
  LENGTH as STEAL_LENGTH,
  REDUCED_LENGTH as REDUCED_STEAL,
} from "../animations/anim-steal.timing";
import { reducedMotion } from "../animations/motion";
import type { PublicGameEvent, PublicView } from "../engine/types";
import { isHeldCard } from "../engine/view";

/**
 * The full-hand choice appears this long before the last scene ends, so the
 * bare stage never flashes between them. Keep it between 0.2, which a streak
 * card without its tray is counted too long, and 0.34, how long a full-hand
 * scene ends still.
 */
export const HANDOVER = 0.28;

/** How long one event's scene plays: only those a screen or a sound waits for. */
export function sceneSeconds(
  event: PublicGameEvent,
  view: PublicView,
  reduced: boolean,
): number {
  switch (event.kind) {
    case "letterRevealed":
      return reduced
        ? 0
        : letterSteps(event.positions.length, event.prize).length;
    case "cardEarned": {
      // Nothing is drawn for these.
      if (event.source === "shop" || event.source === "start") return 0;
      if (event.source === "steal")
        return reduced ? REDUCED_STEAL : STEAL_LENGTH;
      if (event.source === "lastPlace" && view.lastPlaceCards) return 0;
      // The moment takes over where the scene ends, not under its tail: two
      // veils together would darken the stage for a moment.
      if (event.waits && isHeldCard(event, view.players))
        return reduced
          ? 0
          : HELD_LENGTH + (view.events.at(-1)?.id === event.id ? HANDOVER : 0);
      if (reduced) return event.waits ? 0 : REDUCED_LENGTH;
      // Only the scene knows if the tray is on screen: the longer of the two.
      const tray = event.source === "streak";
      return event.waits
        ? (tray ? Math.max(TRAY_CHOOSE_AT, CHOOSE_AT) : CHOOSE_AT) + CHOOSE_HOLD
        : tray
          ? Math.max(TRAY_HAND_LENGTH, HAND_LENGTH)
          : HAND_LENGTH;
    }
    // Both can come before a steal's scene. Only a Deflect with nobody to pick
    // has something after it, so the other's length doesn't matter.
    case "attackRedirected":
      if (reduced) return 0;
      return event.defense === "reverse" ? REVERSE_LENGTH : FALLBACK_LENGTH;
    case "attackHit":
      return view.lastActionType === "letAttackThrough"
        ? reduced
          ? REDUCED_HIT
          : HIT_LENGTH
        : reduced
          ? 0
          : DIRECT_LENGTH;
    case "roundEnded":
      return reduced
        ? 0
        : roundEndSteps({
            end: event.end,
            revealed: event.revealed.length,
            players: view.players.length,
            freeCard: (view.afterRound?.lastPlace.length ?? 0) > 0,
          }).length;
    case "lastPlaceShown":
      return reduced ? 0 : lastPlaceSeconds(view.lastPlaceCards?.length ?? 1);
    case "incomingCardResolved":
      return reduced ? 0 : discardSteps(event.discard).length;
    case "allOrNothingEnded":
    case "doubleEnded":
      return reduced ? 0 : endedSeconds(event, view.events);
    case "shopBought": {
      if (!reduced) return boughtSeconds(event, view);
      // The still result, as anim-shop holds it.
      const earned = view.events.find(
        (e) =>
          e.id > event.id && e.kind === "cardEarned" && e.source === "shop",
      );
      return shopHold(
        view.phase.kind === "shop",
        earned?.kind === "cardEarned" && earned.card.faceDown,
      );
    }
    case "podium":
      return reduced ? 0 : podiumSteps(view.players.map((p) => p.score)).length;
    // The host's shop choices stay locked while it plays (decision 216).
    case "shopSkipped":
      return skipSeconds(event, view, reduced);
    default:
      return 0;
  }
}

/** How long the full-hand choice, the last-place cards' Continuar or the podium's Enter waits for the last action's scenes. */
export function revealSeconds(view: PublicView, reduced: boolean): number {
  const total = view.events.reduce(
    (sum, event) => sum + sceneSeconds(event, view, reduced),
    0,
  );
  // No full-hand choice comes at the podium: its wait lasts the whole scene.
  return reduced || total === 0 || view.phase.kind === "podium"
    ? total
    : total - HANDOVER;
}

/**
 * Whether the last action's scenes still play, by `AnimationQueue`'s rule:
 * events seen on mount are done, and an empty list (after an undo) resets the
 * ids seen. Mount it before the card arrives.
 */
export function useRevealing(view: PublicView): boolean {
  const highest = Math.max(0, ...view.events.map((event) => event.id));
  const seconds = revealSeconds(view, reducedMotion());
  const [seen, setSeen] = useState(highest);
  if (view.events.length === 0 && seen !== 0) setSeen(0);

  // A layout effect, as the scenes use, so both timers start together.
  useLayoutEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeen(highest), seconds * 1000);
    return () => clearTimeout(timer);
  }, [highest, seconds]);

  return seconds > 0 && highest > seen;
}
