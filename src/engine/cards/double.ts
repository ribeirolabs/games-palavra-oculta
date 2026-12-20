import type {
  CardDefinition,
  GameState,
  PlayerId,
  PublicPlayer,
} from "../types";

const waiting = (state: GameState, player: PlayerId) =>
  state.effects.filter((e) => e.card === "double" && e.on === player);

/** What the views say about the player's waiting Doubles. */
export function waitingDouble(
  state: GameState,
  player: PlayerId,
): PublicPlayer["waitingDouble"] {
  const doubles = waiting(state, player);
  return doubles[0]
    ? { slot: doubles[0].slot ?? 0, times: 2 ** doubles.length }
    : null;
}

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

/** Ends the player's Doubles outside a letter, with one event for them all. */
function end(state: GameState, player: PlayerId, scored: boolean): GameState {
  const { state: spent } = spend(state, player, 0);
  if (spent === state) return state;
  return {
    ...spent,
    events: [
      ...spent.events,
      { id: spent.nextId, kind: "doubleEnded", player, scored },
    ],
    nextId: spent.nextId + 1,
  };
}

/** Ends every Double silently; the same state when there is none. */
export function dropDoubles(state: GameState): GameState {
  const effects = state.effects.filter((e) => e.card !== "double");
  return effects.length === state.effects.length
    ? state
    : { ...state, effects };
}

/**
 * The player's next letter or word guess scores double, and a wrong one
 * uses it up too. Doubles stack: two make ×4. An X-Ray that scores uses them
 * up too (see `x-ray.ts`). Unused, they are lost when the turn or the round
 * ends (owner, 2026-12-19).
 */
const double: CardDefinition = {
  id: "double",
  type: "advantage",
  timing: "turn",
  needs: "nothing",

  // A second Double may be played while one waits.
  canPlay: () => true,

  play: (state, { player, index }) => ({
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
        slot: index ?? 0,
      },
    ],
    events: [
      ...state.events,
      { id: state.nextId + 1, kind: "doublePlayed", player },
    ],
    nextId: state.nextId + 2,
  }),

  // A wrong letter comes in as 0, so it uses them up and stays 0.
  scoreLetter: spend,

  scoreGuess: (state, player, points) => ({
    state: end(state, player, true),
    points: spend(state, player, points).points,
  }),

  guessMissed: (state, player) => end(state, player, false),

  // Only the turn player plays one, and any turn starting means theirs ended.
  turnStart: (state) => ({
    state: state.players.reduce((s, p) => end(s, p.id, false), state),
    skip: false,
  }),

  roundEnd: dropDoubles,
};

export default double;
