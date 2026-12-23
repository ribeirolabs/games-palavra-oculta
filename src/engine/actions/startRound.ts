import { words, type WordEntry } from "../../words";
import { dropDoublePart } from "../cards/double";
import { config } from "../config";
import { createRng, pick, type Rng } from "../rng";
import type { ActionHandlers, ActionMeta, GameState, PlayerId } from "../types";
import { setPauseReason } from "../timer";
import { startTurnFrom } from "../turn";
import { letterAt, wordKey } from "../word";
import { canStartGame } from "./lobby";

const vowels: readonly string[] = ["A", "E", "I", "O", "U"];

/** The game's words that aren't among `taken`. */
export function wordsLeft(taken: readonly string[]): WordEntry[] {
  const keys = new Set(taken.map(wordKey));
  return words.filter((entry) => !keys.has(wordKey(entry.word)));
}

/**
 * A word neither used since the lobby nor listed on the words page. Once none
 * is left, one that isn't listed, then any.
 */
export function pickWord(
  rng: Rng,
  used: readonly string[],
  listed: readonly string[] = [],
): WordEntry {
  const pool = [[...used, ...listed], listed, []]
    .map(wordsLeft)
    .find((left) => left.length > 0);
  return pick(rng, pool ?? words);
}

/**
 * getting-cards.md: the star is on a letter, never a vowel. Only called when
 * the round's star roll hits (`config.prizeStarChance`).
 */
export function pickPrizePosition(word: string, rng: Rng): number | null {
  const consonants = Array.from(word.normalize("NFC")).flatMap((_, i) => {
    const letter = letterAt(word, i);
    return letter !== null && !vowels.includes(letter) ? [i] : [];
  });
  return consonants.length > 0 ? pick(rng, consonants) : null;
}

/**
 * The first present player after the last round's starter, or from the first
 * seat. They become the round's starter, so the rotation goes on from them
 * and nobody starts twice in a row (owner decision 233).
 */
export function nextStarter(state: GameState): PlayerId {
  const { players, round } = state;
  // -1 with no round yet or an unknown starter: the walk begins at seat 0.
  const last = players.findIndex((p) => p.id === round?.startingPlayer);
  const seats = [...players.slice(last + 1), ...players.slice(0, last + 1)];
  return (seats.find((p) => !p.away) ?? seats[0])?.id ?? "";
}

/**
 * The next round, before its first turn, with the next checked word, or a fresh
 * one when none is left. After the word, a roll decides whether it gets a prize
 * star (getting-cards.md). Scores, hands, effects, waiting cards and pauses
 * carry over; a carried streak is frozen (rules.md, Streaks).
 */
export function newRound(state: GameState, meta: ActionMeta): GameState {
  const rng = createRng(meta.seed, "startRound");
  const [listed, ...rest] = state.words ?? [];
  const { word, category } = listed ?? pickWord(rng, state.usedWords);
  return {
    ...state,
    roundNumber: state.roundNumber + 1,
    usedWords: [...state.usedWords, word],
    ...(listed && { words: rest }),
    round: {
      word,
      category,
      prizePosition:
        rng() < config.prizeStarChance ? pickPrizePosition(word, rng) : null,
      prizeLost: false,
      revealed: [],
      called: [],
      removed: [],
      banned: [],
      startingPlayer: nextStarter(state),
    },
    players: state.players.map((p) => ({
      ...dropDoublePart(p),
      roundPoints: 0,
      wrongGuesses: 0,
      wrongLetters: 0,
      out: false,
      streakFrozen: p.streak > 0,
    })),
  };
}

/**
 * Opens the next round and gives its first turn. `round.startingPlayer`
 * stays the rotation's player even if a card skips them. Unchanged while a
 * card waits for its full-hand choice or when nobody can play.
 */
export function startRound(state: GameState, meta: ActionMeta): GameState {
  // cards.md, Hand rules: nothing else happens while a full-hand choice waits.
  if (state.pendingCards.length > 0) return state;
  const next = newRound(state, meta);
  // newRound always sets the round
  const started = startTurnFrom(
    next,
    next.round?.startingPlayer ?? "",
    meta.now,
  );
  // Nobody can play: refuse rather than burn a word on a half-started round.
  return started === next ? state : started;
}

/**
 * A new game's first round, held by the host's pause so the first turn's
 * timer waits until everyone is at the table (rules.md, Turns).
 */
export function startGame(state: GameState, meta: ActionMeta): GameState {
  const started = startRound(state, meta);
  return started === state
    ? state
    : setPauseReason(started, "manual", true, meta.now);
}

const handlers = {
  // From a valid lobby (createGame hands over) or after the shop; never over
  // a round end, so nextRound's last-place card and shop can't be skipped.
  startRound: (state, meta) =>
    canStartGame(state)
      ? startGame(state, meta)
      : state.phase.kind === "shop"
        ? startRound(state, meta)
        : state,
} satisfies ActionHandlers;

export default handlers;
