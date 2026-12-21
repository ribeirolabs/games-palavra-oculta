import { allCards } from "../cards";
import { addDoublePart, doublePart } from "../cards/double";
import { offerAfterMiss } from "../afterMiss";
import { config } from "../config";
import { afterReveal } from "../getting";
import { closeRound, roundOver } from "../round";
import { addTurnTime, holdTurnTimer } from "../timer";
import { passTheTurn } from "../turn";
import type { ActionHandlers, GameState, Letter, PlayerId } from "../types";
import { positionsOf } from "../word";

/** Runs every card's `scoreLetter`, threading the state and the points. */
function scoreLetter(
  state: GameState,
  player: PlayerId,
  points: number,
): { state: GameState; points: number } {
  return allCards().reduce(
    (acc, card) => card.scoreLetter?.(acc.state, player, acc.points) ?? acc,
    { state, points },
  );
}

/** rules.md, Turns: a player calls a letter on their turn. */
export default {
  callLetter(state, { letter, now, seed }) {
    const { round, turn, settings } = state;
    if (state.phase.kind !== "turn" || !turn || !round) return state;
    // cards.md: while a full-hand choice waits, nothing else happens.
    if (state.pendingCards.length > 0 || state.cardDetails !== null)
      return state;
    const player = state.players.find((p) => p.id === turn.player);
    if (!player) return state;
    if (!callable(state, letter)) return state;
    if (
      settings.maxWrongLetters !== null &&
      player.wrongLetters >= settings.maxWrongLetters
    )
      return state;

    const positions = positionsOf(round.word, letter);
    if (positions.length === 0) return missLetter(state, letter, now, seed);

    const scored = scoreLetter(state, player.id, positions.length);
    const s = scored.state;
    const part = doublePart(s, player.id, scored.points);
    const sRound = s.round ?? round;
    const prize =
      sRound.prizePosition !== null &&
      positions.includes(sRound.prizePosition) &&
      !sRound.prizeLost;
    const revealed: GameState = {
      ...s,
      players: s.players.map((p) =>
        p.id === player.id
          ? addDoublePart(
              {
                ...p,
                score: p.score + scored.points,
                roundPoints: p.roundPoints + scored.points,
                streak: p.streak + 1,
              },
              part,
            )
          : p,
      ),
      round: {
        ...sRound,
        revealed: [...sRound.revealed, ...positions],
        called: [...sRound.called, letter],
      },
      events: [
        ...s.events,
        {
          id: s.nextId,
          kind: "letterRevealed",
          player: player.id,
          letter,
          positions,
          prize,
          points: scored.points,
        },
      ],
      nextId: s.nextId + 1,
    };
    const rewarded = afterReveal(
      // Before getting: a card that fills the hand pauses the timer.
      addTurnTime(revealed, config.correctLetterSeconds * 1000, now),
      { player: player.id, positions, source: "letter" },
      { now, seed },
    );
    const earned = holdTurnTimer(
      rewarded,
      streakSceneMs(rewarded, positions.length),
      now,
    );
    return roundOver(earned)?.kind === "completed"
      ? closeRound(earned, { kind: "completed", by: player.id })
      : earned;
  },
} satisfies ActionHandlers;

/** How long a letter that earned a streak card plays, with its cards; else 0. */
function streakSceneMs(state: GameState, tiles: number): number {
  const cards = state.events.filter((e) => e.kind === "cardEarned");
  if (!cards.some((e) => e.source === "streak")) return 0;
  const { letter, nextTile, card } = config.streakWaitSeconds;
  const seconds = letter + nextTile * (tiles - 1) + card * cards.length;
  return Math.round(seconds * 1000);
}

/** Not called yet (X-Ray's letters count), not removed, not banned (by anyone). */
function callable(state: GameState, letter: Letter): boolean {
  const round = state.round;
  if (!round) return false;
  return (
    !round.called.includes(letter) &&
    !round.removed.includes(letter) &&
    !round.banned.some((b) => b.letter === letter)
  );
}

/**
 * A wrong letter: card hooks hear it with 0 points (their points are
 * ignored), then the after-miss pause or the pass. Never ends the round.
 */
function missLetter(
  state: GameState,
  letter: Letter,
  now: number,
  seed: number,
): GameState {
  const player = state.turn?.player;
  if (!player) return state;
  const s = scoreLetter(state, player, 0).state;
  const missed: GameState = {
    ...s,
    players: s.players.map((p) =>
      p.id === player ? { ...p, wrongLetters: p.wrongLetters + 1 } : p,
    ),
    round: s.round && { ...s.round, called: [...s.round.called, letter] },
    events: [
      ...s.events,
      { id: s.nextId, kind: "letterMissed", player, letter },
    ],
    nextId: s.nextId + 1,
  };
  return (
    offerAfterMiss(missed, player, { now, seed }) ?? passTheTurn(missed, now)
  );
}
