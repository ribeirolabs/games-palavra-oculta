import { startCancelWindow } from "../cancelWindow";
import { getCard } from "../cards";
import { setPauseReason } from "../timer";
import type {
  ActionHandlers,
  CardDefinition,
  CardId,
  CardNeeds,
  CardPlay,
  GameState,
  Phase,
  PlayerId,
} from "../types";

/** Whether the card's timing allows it now, before its own rules. */
function inTime(
  state: GameState,
  player: PlayerId,
  definition: CardDefinition,
): boolean {
  switch (definition.timing) {
    case "turn":
      // At any point of their own turn (owner decisions 156 and 172).
      return state.phase.kind === "turn" && state.turn?.player === player;
    case "anyTurn":
      // Pressure: at any point of any player's turn (owner decision 162).
      return state.phase.kind === "turn" && state.turn !== null;
    case "afterMiss":
      // No time check: at zero the pause waits for the host.
      return (
        state.phase.kind === "afterMiss" &&
        state.phase.player === player &&
        state.phase.cards.includes(definition.id)
      );
    case "outOfTurn":
      // Cut In: at any point of another player's turn (owner decision 157).
      return (
        state.phase.kind === "turn" &&
        state.turn !== null &&
        state.turn.player !== player
      );
    case "defense":
      return false;
  }
}

/** The card's definition when `player` can play it now. */
function playable(
  state: GameState,
  player: PlayerId,
  card: CardId,
): CardDefinition | undefined {
  if (state.pendingCards.length > 0 || state.cardDetails !== null) return;
  const owner = state.players.find((p) => p.id === player);
  // Out for the round or away: no turn, no Cut In, no Pressure.
  if (!owner || owner.out || owner.away) return;
  if (!owner.hand.some((h) => h.card === card)) return;
  const definition = getCard(card);
  if (!definition || definition.timing === "defense") return;
  if (!inTime(state, player, definition)) return;
  return definition.canPlay(state, player) ? definition : undefined;
}

export function canPlayCard(
  state: GameState,
  player: PlayerId,
  card: CardId,
): boolean {
  return playable(state, player, card) !== undefined;
}

type ChoosingKind = Extract<Phase, { play: CardPlay }>["kind"];

const choosing: Record<Exclude<CardNeeds, "nothing">, ChoosingKind> = {
  target: "choosingTarget",
  position: "choosingPosition",
  letter: "choosingLetter",
  steal: "choosingSteal",
};

/**
 * The card leaves the hand at once. A card with nothing to choose acts now;
 * the others open their choosing phase, which blocks a second card until the
 * choice is made.
 */
export default {
  playCard(state, { player, card, now, seed }) {
    const definition = playable(state, player, card);
    if (!definition) return state;
    let removed: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === player
          ? { ...p, hand: p.hand.filter((h) => h.card !== card) }
          : p,
      ),
    };
    if (definition.timing === "afterMiss") {
      // Close the pause after the miss here, so no card handles timers.
      removed = setPauseReason(
        { ...removed, phase: { kind: "turn" }, countdown: null },
        "afterMiss",
        false,
        now,
      );
    }
    if (definition.timing === "anyTurn") {
      // The turn player's time stops during the pick (owner decision 167).
      // The attack landing or ending starts it again.
      removed = setPauseReason(removed, "reaction", true, now);
    }
    const hand = state.players.find((p) => p.id === player)?.hand ?? [];
    const index = hand.findIndex((h) => h.card === card);
    const play: CardPlay = {
      player,
      card,
      roundsLeft: hand[index]?.roundsLeft ?? null,
    };
    if (definition.needs === "nothing")
      return definition.play(removed, { ...play, index }, { now, seed });
    // Pressure's pick stops the turn timer, so it has no cancel window (owner
    // decision 199).
    const opened: GameState =
      definition.timing === "anyTurn"
        ? {
            ...removed,
            turn: removed.turn && { ...removed.turn, cancelFromMs: null },
          }
        : startCancelWindow(removed, now);
    return {
      ...opened,
      phase: { kind: choosing[definition.needs], play },
      events: [
        ...removed.events,
        { id: removed.nextId, kind: "cardPlayed", player, card, index },
      ],
      nextId: removed.nextId + 1,
    };
  },
} satisfies ActionHandlers;
