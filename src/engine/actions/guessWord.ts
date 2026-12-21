import { offerAfterMiss } from "../afterMiss";
import { allCards } from "../cards";
import { afterWipe } from "../cards/all-or-nothing";
import { doubleTimes } from "../cards/double";
import { afterReveal } from "../getting";
import { closeRound, roundOver } from "../round";
import { setPauseReason } from "../timer";
import { passTheTurn } from "../turn";
import type {
  ActionHandlers,
  ActionMeta,
  GameState,
  PlayerId,
  RoundState,
} from "../types";
import { guessPoints, maxWrongGuessesOf } from "../view";
import { fold, hiddenPositions } from "../word";

/** rules.md: typed guesses ignore accents; spaces and hyphens are always shown. */
function letters(text: string): string {
  return fold(text).replace(/[^A-Z]/g, "");
}

/**
 * rules.md, Scoring: double the letters still hidden. The guesser's streak
 * goes up and carries into the next round, and the round ends.
 */
function scoreGuess(
  state: GameState,
  round: RoundState,
  guesser: PlayerId,
  meta: ActionMeta,
): GameState {
  const hidden = hiddenPositions(round.word, round.revealed);
  // Before `guessPoints` ends the Doubles.
  const times = doubleTimes(state, guesser);
  const { state: scored, points } = guessPoints(state, guesser);
  const paid: GameState = {
    ...scored,
    players: scored.players.map((p) =>
      p.id === guesser
        ? {
            ...p,
            score: p.score + points,
            roundPoints: p.roundPoints + points,
            streak: p.streak + 1,
          }
        : p,
    ),
    round: scored.round && {
      ...scored.round,
      revealed: [...scored.round.revealed, ...hidden],
    },
  };
  const afterGuess = (worth: number) =>
    allCards().reduce(
      (s, card) => card.afterGuessScored?.(s, guesser, worth) ?? s,
      paid,
    );
  const roundPointsOf = (s: GameState) =>
    s.players.find((p) => p.id === guesser)?.roundPoints ?? 0;
  /** What the guesser keeps of `worth` after the Tolls. */
  const kept = (worth: number, after: GameState) =>
    worth - (roundPointsOf(paid) - roundPointsOf(after));
  const next = afterGuess(points);
  // rules.md, Round end: what the guesser kept, minus what they would have
  // kept of the word without Double, after the same Tolls.
  const plain = points / times;
  const doublePoints =
    times > 1 ? kept(points, next) - kept(plain, afterGuess(plain)) : 0;
  const tolls = next.players.flatMap(({ id, roundPoints }, i) => {
    const points = roundPoints - paid.players[i]!.roundPoints;
    return id !== guesser && points > 0 ? [{ player: id, points }] : [];
  });
  // The events play in order: the word and its points, then the cards earned.
  return afterReveal(
    closeRound(
      next,
      {
        kind: "guessed",
        by: guesser,
        points,
        ...(tolls.length > 0 && { tolls }),
        ...(doublePoints > 0 && { doublePoints, doubleTimes: times }),
      },
      hidden,
    ),
    { player: guesser, positions: hidden, source: "guess" },
    meta,
  );
}

/**
 * rules.md, Turns: a wrong guess counts toward the limit, and a player who
 * reaches it is out for the round. Card hooks see the miss already counted.
 */
function countMiss(state: GameState, guesser: PlayerId): GameState {
  const counted = {
    ...state,
    players: state.players.map((p) =>
      p.id === guesser ? { ...p, wrongGuesses: p.wrongGuesses + 1 } : p,
    ),
  };
  const next = allCards().reduce(
    (s, card) => card.guessMissed?.(s, guesser) ?? s,
    counted,
  );
  const limit = maxWrongGuessesOf(next, guesser);
  return {
    ...next,
    players: next.players.map((p) =>
      p.id === guesser && p.wrongGuesses >= limit ? { ...p, out: true } : p,
    ),
  };
}

/**
 * Refuses by returning `state`. The guesser is the turn player, or in
 * `cutInGuess` the Cut In player; `by`, when given, must name them.
 */
function resolveGuess(
  state: GameState,
  by: PlayerId | undefined,
  correct: boolean,
  meta: ActionMeta,
): GameState {
  const { phase, turn, round } = state;
  if (!turn || !round) return state;
  if (phase.kind !== "turn" && phase.kind !== "cutInGuess") return state;
  const cutIn = phase.kind === "cutInGuess";
  const guesser = phase.kind === "cutInGuess" ? phase.player : turn.player;
  if (by !== undefined && by !== guesser) return state;
  // cards.md: nothing else happens while a full-hand choice waits; the
  // details band covers the screen until the host closes it.
  if (state.pendingCards.length > 0 || state.cardDetails !== null) return state;
  if (correct) return scoreGuess(state, round, guesser, meta);
  // cards.md, Cut In: a miss counts as the guesser's own, and the turn
  // player's turn goes on untouched.
  const missed = countMiss(state, guesser);
  // rules.md, Round end: the last player still in going out ends it.
  const end = roundOver(missed);
  if (end) return closeRound(missed, end);
  if (cutIn)
    return setPauseReason(
      { ...missed, phase: { kind: "turn" } },
      "reaction",
      false,
      meta.now,
    );
  return (
    offerAfterMiss(missed, guesser, meta) ??
    passTheTurn(missed, afterWipe(missed, guesser, meta.now, true))
  );
}

const handlers = {
  guessWord: (state, { guess, by, now, seed }) => {
    if (!state.round || letters(guess) === "") return state;
    const correct = letters(guess) === letters(state.round.word);
    return resolveGuess(state, by, correct, { now, seed });
  },
  judgeGuess: (state, { correct, by, now, seed }) =>
    resolveGuess(state, by, correct, { now, seed }),
} satisfies ActionHandlers;

export default handlers;
