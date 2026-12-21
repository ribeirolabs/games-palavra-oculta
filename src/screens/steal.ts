import { isDefense } from "../engine/deck";
import type {
  ActionInput,
  CardId,
  PlayerId,
  PublicCard,
  PublicView,
} from "../engine/types";

export interface StealChoice {
  thief: PlayerId;
  target: PlayerId;
  /** The target's cards the thief can take, in hand order. */
  pickable: CardId[];
  canCancel: boolean;
}

/**
 * The steps of a Card Steal's play that can open the pick. After anything
 * else, such as `playerLeaves`, undo would take back something other than the
 * play (decision 110).
 */
const playSteps: readonly (ActionInput["type"] | null)[] = [
  "chooseTarget",
  "letAttackThrough",
  "playDefense",
  "chooseRedirectTarget",
];

/** The open Card Steal pick, for all three screens' steal moments; `null` when there is none. */
export function stealChoice(view: PublicView): StealChoice | null {
  const { phase, players, effects, lastActionType } = view;
  if (phase.kind !== "choosingSteal") return null;
  const thief = phase.play.player;
  const target = effects.find(
    (e) => e.card === "card-steal" && e.from === thief,
  )?.on;
  if (target === undefined) return null;

  const faceUp = (id: PlayerId) =>
    (players.find((p) => p.id === id)?.hand ?? []).flatMap((c: PublicCard) =>
      c.faceDown ? [] : [c.card],
    );
  // As `takeable` in card-steal.ts. The thief's face-down cards are always
  // defenses, so the masked hand is enough.
  const own = faceUp(thief);
  return {
    thief,
    target,
    pickable: faceUp(target).filter((c) => isDefense(c) || !own.includes(c)),
    canCancel: playSteps.includes(lastActionType),
  };
}
