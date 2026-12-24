import { config } from "./config";
import type { Phase, PublicTimer, PublicView } from "./types";

// The suspense before an attacked player's face-down defenses show. The state
// has them face up at once; the screens draw them face down until their turn.
// Every time counts back from the countdown's `heldUntil`, so all tabs agree.

const { suspense, next, turn, edge } = config.defenseRevealSeconds;

/** From the first shake to the end of the last turn, for `count` face-down defenses. */
export const revealSeconds = (count: number): number =>
  count === 0 ? 0 : suspense + next * (count - 1) + turn;

/** The countdown waits for a scene, and nobody can answer yet. A pause ends the wait. */
export const isRevealing = (
  timer: Pick<PublicTimer, "endsAt" | "heldUntil">,
): boolean => timer.heldUntil !== undefined && timer.endsAt !== null;

export interface RevealTime {
  /** The defense's place in the target's hand. */
  index: number;
  turnsAt: number;
  /** Its face is seen from here. */
  showsAt: number;
}

/** When each face-down defense turns up, in hand order. */
export function revealTimes(
  phase: Phase,
  countdown: Pick<PublicTimer, "heldUntil"> | null,
): RevealTime[] {
  const end = countdown?.heldUntil;
  if (phase.kind !== "reaction" || !phase.revealed || end === undefined)
    return [];
  const { revealed } = phase;
  return revealed.map((index, i) => {
    const after = turn + next * (revealed.length - 1 - i);
    const turnsAt = end - Math.round(after * 1000);
    return { index, turnsAt, showsAt: turnsAt + Math.round(edge * 1000) };
  });
}

/**
 * The view as the room may see it at `now`: a defense whose turn hasn't come
 * is face down, in the hand and in its open details, and nothing is playable,
 * since that would tell which ones they are. Once the wait is over it is the
 * same view, with no `heldUntil`.
 */
export function hideUnrevealed<V extends PublicView>(view: V, now: number): V {
  const { phase, countdown, cardDetails } = view;
  if (phase.kind !== "reaction" || countdown?.heldUntil === undefined)
    return view;
  if (now >= countdown.heldUntil)
    return { ...view, countdown: { ...countdown, heldUntil: undefined } };

  const { target } = phase.attack;
  const hidden = revealTimes(phase, countdown)
    .filter(({ showsAt }) => now < showsAt)
    .map(({ index }) => index);
  const at = cardDetails?.at;
  const detailsHidden =
    at !== undefined &&
    (at.kind ?? "hand") === "hand" &&
    "index" in at &&
    at.owner === target &&
    hidden.includes(at.index);
  return {
    ...view,
    players: view.players.map((p) =>
      p.id === target
        ? {
            ...p,
            hand: p.hand.map((card, i) =>
              hidden.includes(i) ? { faceDown: true as const } : card,
            ),
          }
        : p,
    ),
    cardDetails:
      cardDetails && detailsHidden
        ? { ...cardDetails, card: { faceDown: true } }
        : cardDetails,
    ...("playable" in view && { playable: [] }),
  };
}
