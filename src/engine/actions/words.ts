import type { WordEntry } from "../../words";
import { config } from "../config";
import { createRng } from "../rng";
import type { ActionHandlers, ActionMeta, GameState } from "../types";
import { cleanWord, letterAt, wordKey } from "../word";
import { resetToLobby } from "./backToLobby";
import { canStartGame } from "./lobby";
import { pickWord, wordsLeft } from "./startRound";

// screens.md, Words page: the host checks the game's words before round 1.

const isChecking = ({ phase }: GameState) =>
  phase.kind === "lobby" && phase.checking === true;

const texts = (list: readonly WordEntry[]) => list.map((entry) => entry.word);

/** The list cut or filled to `count`: the words already there stay first, in order. */
function withWords(
  state: GameState,
  count: number,
  meta: ActionMeta,
): GameState {
  const rng = createRng(meta.seed, "words");
  const words = (state.words ?? []).slice(0, count);
  while (words.length < count) {
    words.push(pickWord(rng, state.usedWords, texts(words)));
  }
  return { ...state, words };
}

/** Whether `swapWord` has a word to draw: one neither used nor listed. */
export function canSwapWord(state: GameState): boolean {
  return (
    wordsLeft([...state.usedWords, ...texts(state.words ?? [])]).length > 0
  );
}

export type WordProblem = "empty" | "characters" | "tooLong" | "listed";

/** Why a typed word can't take the row at `index`, or `null` when it can. */
export function wordProblem(
  list: readonly WordEntry[],
  index: number,
  typed: string,
): WordProblem | null {
  const word = cleanWord(typed);
  const chars = Array.from(word);
  if (!/\p{L}/u.test(word)) return "empty";
  if (chars.some((c, i) => !/[ -]/.test(c) && letterAt(word, i) === null)) {
    return "characters";
  }
  if (chars.length > config.maxWordLength) return "tooLong";
  const key = wordKey(word);
  return list.some((entry, i) => i !== index && wordKey(entry.word) === key)
    ? "listed"
    : null;
}

const handlers = {
  // From the podium it is a new game, but the evening's used words stay used
  // (owner decision 30) and the words that game didn't reach come first.
  openWords: (state, meta) => {
    const podium = state.phase.kind === "podium";
    // Owner decision 187: the single screen skips the page.
    if (state.settings.screenMode === "single") return state;
    if (!podium && (!canStartGame(state) || isChecking(state))) return state;
    const { usedWords, words } = state;
    const lobby = podium ? { ...resetToLobby(state), usedWords, words } : state;
    const { gameEnd } = state.settings;
    const count =
      gameEnd.kind === "rounds"
        ? gameEnd.rounds
        : Math.max(config.wordsPerPage, words?.length ?? 0);
    return {
      ...withWords(lobby, count, meta),
      phase: { kind: "lobby", checking: true },
    };
  },

  swapWord: (state, { index, seed }) => {
    const { words = [], usedWords } = state;
    if (!isChecking(state) || !words[index] || !canSwapWord(state)) {
      return state;
    }
    const drawn = pickWord(createRng(seed, "words"), usedWords, texts(words));
    return { ...state, words: words.with(index, drawn) };
  },

  editWord: (state, { index, word, category }) => {
    const { words = [] } = state;
    if (
      !isChecking(state) ||
      !words[index] ||
      wordProblem(words, index, word) !== null
    ) {
      return state;
    }
    return {
      ...state,
      words: words.with(index, { word: cleanWord(word), category }),
    };
  },

  moreWords: (state, meta) => {
    if (!isChecking(state) || state.settings.gameEnd.kind === "rounds") {
      return state;
    }
    const count = (state.words?.length ?? 0) + config.wordsPerPage;
    return withWords(state, count, meta);
  },
} satisfies ActionHandlers;

export default handlers;
