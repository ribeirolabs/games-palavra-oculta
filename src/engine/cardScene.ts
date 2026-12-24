import { config } from "./config";
import type { Action, DefenseCardId, GameEvent } from "./types";

const wait = config.cardWaitSeconds;

/** Seconds a Reverse's scene plays, or a Deflect's with nobody to pick. */
export const redirectSeconds = (defense: DefenseCardId): number =>
  defense === "reverse" ? wait.reversed : wait.deflected;

/** Seconds the TV plays one event of a card taking effect; 0 for any other. */
function eventSeconds(event: GameEvent, action: Action): number {
  switch (event.kind) {
    case "lettersRemoved": {
      const next = event.letters.length - 1;
      return (
        wait.removed +
        (next > 0 ? wait.removedSeveral + wait.removedNext * next : 0)
      );
    }
    case "doublePlayed":
    case "allOrNothingPlayed":
      return wait.waiting;
    case "letterRevealed":
      // X-Ray: a called letter is no card.
      return action.type === "choosePosition"
        ? wait.revealed + wait.revealedNext * (event.positions.length - 1)
        : 0;
    case "letterBanned":
      return wait.banned;
    case "attackHit":
      return action.type === "letAttackThrough" ? wait.letThrough : wait.hit;
    case "attackDefended":
      return event.defense === "capture" ? wait.capture : wait.shield;
    case "attackRedirected":
      return redirectSeconds(event.defense);
    case "cardEarned":
      return event.source === "steal" ? wait.stolen : 0;
    default:
      return 0;
  }
}

/** Second Chance and Extra Life act with no event. */
function silentSeconds(action: Action): number {
  if (action.type !== "playCard") return 0;
  if (action.card === "second-chance") return wait.secondChance;
  return action.card === "extra-life" ? wait.extraLife : 0;
}

/**
 * rules.md, Turns: how long the turn timer waits for the card this action made
 * take effect; 0 without one. Its scenes play one after the other. A card
 * opening its pick has none: choosing takes the player's own time.
 */
export function cardSceneMs(
  events: readonly GameEvent[],
  action: Action,
): number {
  const seconds = events.reduce(
    (sum, event) => sum + eventSeconds(event, action),
    silentSeconds(action),
  );
  return Math.round(seconds * 1000);
}
