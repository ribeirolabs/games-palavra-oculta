import type { CardDefinition, GameState, PlayerId } from "../types";

const waiting = (state: GameState, player: PlayerId) =>
  state.effects.filter((e) => e.card === "double" && e.on === player);

/**
 * Doubles the points once per waiting Double and uses them all up. X-Ray
 * calls it too, so the stacking rule lives here.
 */
export function spend(state: GameState, player: PlayerId, points: number) {
  const doubles = waiting(state, player);
  if (doubles.length === 0) return { state, points };
  return {
    state: {
      ...state,
      effects: state.effects.filter((e) => !doubles.includes(e)),
    },
    points: points * 2 ** doubles.length,
  };
}

/**
 * The player's next letter or word guess scores double, and a wrong one
 * uses it up too. Doubles stack: two make ×4. Unused, it carries into the
 * next round. An X-Ray that scores uses them up too (see `x-ray.ts`).
 */
const double: CardDefinition = {
  id: "double",
  type: "advantage",
  timing: "turn",
  needs: "nothing",

  // A second Double may be played while one waits.
  canPlay: () => true,

  play: (state, { player }) => ({
    ...state,
    effects: [
      ...state.effects,
      {
        id: state.nextId,
        card: "double",
        from: player,
        on: player,
        sinceRound: state.roundNumber,
        spent: false,
      },
    ],
    nextId: state.nextId + 1,
  }),

  // A wrong letter comes in as 0, so it uses them up and stays 0.
  scoreLetter: spend,

  scoreGuess: spend,

  guessMissed: (state, player) => spend(state, player, 0).state,
};

export default double;
