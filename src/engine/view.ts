import { allCards } from "./cards";
import { toHeldCard } from "./hand";
import type {
  GameState,
  HeldCard,
  Letter,
  LetterState,
  PlayerId,
  PublicCard,
  PublicGameEvent,
  PublicTimer,
  PublicView,
  RoundState,
  Timer,
} from "./types";
import { hiddenCount, mask, positionsOf } from "./word";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as Letter[];

/** A face-down card loses its id, so no screen can tell which defense it is. */
function publicCard(held: HeldCard): PublicCard {
  return held.faceUp
    ? { faceDown: false, card: held.card, roundsLeft: held.roundsLeft }
    : { faceDown: true };
}

/** The wrong-guess limit after every card's hook (Extra Life). */
export function maxWrongGuessesOf(state: GameState, player: PlayerId): number {
  return allCards().reduce(
    (max, card) => card.maxWrongGuesses?.(state, player, max) ?? max,
    state.settings.maxWrongGuesses,
  );
}

// Field by field, so `onExpire` (an action) never reaches a screen.
function publicTimer(timer: Timer | null): PublicTimer | null {
  if (!timer) return null;
  const { id, kind, owner, durationMs, endsAt, remainingMs } = timer;
  return { id, kind, owner, durationMs, endsAt, remainingMs };
}

function letterState(round: RoundState | null, letter: Letter): LetterState {
  if (!round) return "unused";
  if (round.called.includes(letter))
    return positionsOf(round.word, letter).length > 0 ? "correct" : "wrong";
  if (round.removed.includes(letter)) return "removed";
  if (round.banned.some((b) => b.letter === letter)) return "banned";
  return "unused";
}

function tiles(state: GameState): (string | null)[] {
  const { round } = state;
  if (!round) return [];
  // rules.md: the word is revealed at the round end.
  const revealed =
    state.phase.kind === "roundEnd"
      ? mask(round.word, []).map((_, i) => i)
      : round.revealed;
  return mask(round.word, revealed);
}

/** For the TV: no hidden letter, no face-down defense, no typed guess. */
export function publicView(state: GameState): PublicView {
  const { round, settings } = state;
  return {
    phase: state.phase,
    settings,
    roundNumber: state.roundNumber,
    players: state.players.map(({ hand, streak, ...player }) => ({
      ...player,
      hand: hand.map(publicCard),
      streak: settings.shop ? null : streak,
      maxWrongGuesses: maxWrongGuessesOf(state, player.id),
    })),
    tiles: tiles(state),
    category: round && settings.hints ? round.category : null,
    prizePosition: round?.prizePosition ?? null,
    letters: Object.fromEntries(
      alphabet.map((letter) => [letter, letterState(round, letter)]),
    ) as Record<Letter, LetterState>,
    turn: state.turn,
    nextPlayer: null,
    effects: state.effects,
    pendingCards: state.pendingCards.map((pending) => ({
      ...pending,
      card: publicCard(toHeldCard(pending.card)),
    })),
    cardDetails: state.cardDetails,
    events: state.events.map((event): PublicGameEvent =>
      event.kind === "cardEarned"
        ? { ...event, card: publicCard(toHeldCard(event.card)) }
        : event,
    ),
    turnTimer: publicTimer(state.turnTimer),
    countdown: publicTimer(state.countdown),
    pauseReasons: state.pauseReasons,
    lastActionType: state.lastAction?.type ?? null,
    wordValue: round ? 2 * hiddenCount(round.word, round.revealed) : 0,
  };
}
