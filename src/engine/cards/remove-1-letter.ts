import { createRng, pick } from "../rng";
import type { CardDefinition, CardId, GameState, Letter } from "../types";
import { positionsOf } from "../word";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as readonly Letter[];

// Letters not in the word that nobody has called, removed or banned yet.
function candidates(state: GameState): Letter[] {
  const round = state.round;
  if (!round) return [];
  return alphabet.filter(
    (letter) =>
      positionsOf(round.word, letter).length === 0 &&
      !round.called.includes(letter) &&
      !round.removed.includes(letter) &&
      !round.banned.some((ban) => ban.letter === letter),
  );
}

/** Shows `count` letters not in the word, or as many as are left. */
export function removeLettersCard(id: CardId, count: number): CardDefinition {
  return {
    id,
    type: "advantage",
    timing: "turn",
    needs: "nothing",
    canPlay: (state) => candidates(state).length > 0,
    play(state, { player, index }, meta) {
      const left = candidates(state);
      if (!state.round || left.length === 0) return state;
      const rng = createRng(meta.seed, id);
      const removed: Letter[] = [];
      while (removed.length < count && left.length > 0) {
        const letter = pick(rng, left);
        left.splice(left.indexOf(letter), 1);
        removed.push(letter);
      }
      return {
        ...state,
        round: {
          ...state.round,
          removed: [...state.round.removed, ...removed],
        },
        events: [
          ...state.events,
          {
            id: state.nextId,
            kind: "lettersRemoved",
            player,
            card: id,
            index: index ?? 0,
            letters: removed,
          },
        ],
        nextId: state.nextId + 1,
      };
    },
  };
}

export default removeLettersCard("remove-1-letter", 1);
