import { words, type WordEntry } from "../../words";
import { createRng, pick, type Rng } from "../rng";
import type { ActionHandlers, ActionMeta, GameState, PlayerId } from "../types";
import { letterAt } from "../word";

const vowels: readonly string[] = ["A", "E", "I", "O", "U"];

/** A word not used in this game yet, or any word once every one is used. */
export function pickWord(rng: Rng, used: readonly string[]): WordEntry {
  const fresh = words.filter((entry) => !used.includes(entry.word));
  return pick(rng, fresh.length > 0 ? fresh : words);
}

/** getting-cards.md: the star is on a letter, never a vowel. */
export function pickPrizePosition(word: string, rng: Rng): number | null {
  const consonants = Array.from(word.normalize("NFC")).flatMap((_, i) => {
    const letter = letterAt(word, i);
    return letter !== null && !vowels.includes(letter) ? [i] : [];
  });
  return consonants.length > 0 ? pick(rng, consonants) : null;
}

/** The player after the last round's starter, or the first player. */
function nextStarter(state: GameState): PlayerId {
  const { players, round } = state;
  const first = players[0]?.id ?? "";
  if (!round) return first;
  const index = players.findIndex((p) => p.id === round.startingPlayer);
  if (index === -1) return first;
  return players[(index + 1) % players.length]?.id ?? first;
}

/**
 * The next round with a fresh word, before its first turn. Scores, hands,
 * effects, waiting cards and pauses carry over; a carried streak is frozen
 * (rules.md, Streaks).
 */
export function newRound(state: GameState, meta: ActionMeta): GameState {
  const rng = createRng(meta.seed, "startRound");
  const { word, category } = pickWord(rng, state.usedWords);
  return {
    ...state,
    roundNumber: state.roundNumber + 1,
    usedWords: [...state.usedWords, word],
    round: {
      word,
      category,
      prizePosition: pickPrizePosition(word, rng),
      prizeLost: false,
      revealed: [],
      called: [],
      removed: [],
      banned: [],
      startingPlayer: nextStarter(state),
    },
    players: state.players.map((p) => ({
      ...p,
      roundPoints: 0,
      wrongGuesses: 0,
      wrongLetters: 0,
      out: false,
      streakFrozen: p.streak > 0,
    })),
  };
}

// reduce.ts loads every action file and needs a default map.
const handlers = {} satisfies ActionHandlers;

export default handlers;
