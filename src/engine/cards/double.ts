import type {
  CardDefinition,
  GameState,
  PlayerId,
  PublicPlayer,
} from "../types";

const active = (state: GameState, player: PlayerId) =>
  state.effects.filter((e) => e.card === "double" && e.on === player);

/** What the views say about the player's active Doubles. */
export function waitingDouble(
  state: GameState,
  player: PlayerId,
): PublicPlayer["waitingDouble"] {
  const doubles = active(state, player);
  return doubles[0]
    ? { slot: doubles[0].slot ?? 0, times: 2 ** doubles.length }
    : null;
}

/**
 * Doubles the points once per active Double, which all stay. X-Ray calls it
 * too, so the stacking rule lives here.
 */
export const doubled = (state: GameState, player: PlayerId, points: number) =>
  points * 2 ** active(state, player).length;

/** Ends every Double, with one event unless `silent`; the same state when there is none. */
function end(state: GameState, scored: boolean, silent = false): GameState {
  const first = state.effects.find((e) => e.card === "double");
  if (!first) return state;
  const ended = {
    ...state,
    effects: state.effects.filter((e) => e.card !== "double"),
  };
  if (silent) return ended;
  return {
    ...ended,
    events: [
      ...state.events,
      { id: state.nextId, kind: "doubleEnded", player: first.on, scored },
    ],
    nextId: state.nextId + 1,
  };
}

/**
 * The turn or the round is over, so the Doubles are lost. Silent after a
 * letter or an X-Ray, whose own scene shows the card leaving, and in a Cut In,
 * whose guess isn't the owner's.
 */
const lose = (state: GameState) =>
  end(
    state,
    false,
    state.phase.kind === "cutInGuess" ||
      state.events.some(
        (e) => e.kind === "letterRevealed" || e.kind === "letterMissed",
      ),
  );

/**
 * Doubles every point its player makes from when it is played until that turn
 * or the round ends: letters, X-Ray (see `x-ray.ts`) and the word. Doubles
 * stack: two make ×4 (owner, 2026-12-20).
 */
const double: CardDefinition = {
  id: "double",
  type: "advantage",
  timing: "turn",
  needs: "nothing",

  // A second Double may be played while one is active.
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

  scoreLetter: (state, player, points) => ({
    state,
    points: doubled(state, player, points),
  }),

  // A right guess ends the round.
  scoreGuess: (state, player, points) =>
    active(state, player).length > 0
      ? { state: end(state, true), points: doubled(state, player, points) }
      : { state, points },

  // Only the turn player plays one, and any turn starting means theirs ended.
  turnStart: (state) => ({ state: lose(state), skip: false }),

  roundEnd: lose,
};

export default double;
