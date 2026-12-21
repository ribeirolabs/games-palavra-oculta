import { config } from "../config";
import type {
  ActiveEffect,
  CardDefinition,
  GameState,
  HostView,
  PlayerId,
  PublicPlayer,
} from "../types";
import { hiddenAboveLimit } from "../word";
import { dropDoublePart, waitingWell, waitingWells } from "./double";

const active = (state: GameState, player: PlayerId): ActiveEffect | undefined =>
  state.effects.find((e) => e.card === "all-or-nothing" && e.on === player);

/** cards.md: only while more than half of the word is hidden (fixed). */
const stillAbove = (state: GameState): boolean =>
  state.round !== null &&
  hiddenAboveLimit(state.round.word, state.round.revealed, config.hiddenLimit);

/** What the views say about the player's played bet. */
export function waitingAllOrNothing(
  state: GameState,
  player: PlayerId,
): PublicPlayer["waitingAllOrNothing"] {
  const { bet } = waitingWells(state, player);
  return bet !== null ? { slot: bet, closed: !stillAbove(state) } : null;
}

/** Why the turn player can't play one now, the first reason that applies. */
export function allOrNothingClosed(
  state: GameState,
): HostView["allOrNothingClosed"] {
  const player = state.turn?.player;
  if (!state.round || player === undefined) return null;
  if (!stillAbove(state)) return "half";
  if (active(state, player)) return "active";
  const points = state.players.find((p) => p.id === player)?.roundPoints ?? 0;
  return points < 1 ? "noPoints" : null;
}

const drop = (state: GameState, effect: ActiveEffect): GameState => ({
  ...state,
  effects: state.effects.filter((e) => e !== effect),
});

/** Ends every effect; the same state when there is none. */
function dropAll(state: GameState): GameState {
  const effects = state.effects.filter((e) => e.card !== "all-or-nothing");
  return effects.length === state.effects.length
    ? state
    : { ...state, effects };
}

/**
 * Bets the round's points on a word guess later in the same turn: a correct
 * one scores triple, a miss wipes the points earned this round. Below the
 * limit when the guess is judged, the guess counts as normal. Either way the
 * guess uses it up, and it ends with the turn or the round.
 */
const allOrNothing: CardDefinition = {
  id: "all-or-nothing",
  type: "advantage",
  timing: "turn",
  needs: "nothing",

  canPlay: (state, player) =>
    stillAbove(state) &&
    (state.players.find((p) => p.id === player)?.roundPoints ?? 0) >= 1 &&
    !active(state, player),

  play: (state, { player, index }) => {
    const slot = waitingWell(state, player, index ?? 0);
    return {
      ...state,
      effects: [
        ...state.effects,
        {
          id: state.nextId,
          card: "all-or-nothing",
          from: player,
          on: player,
          sinceRound: state.roundNumber,
          spent: false,
          // Well 0 is left out: a missing slot counts as 0.
          ...(slot > 0 && { slot }),
        },
      ],
      nextId: state.nextId + 1,
    };
  },

  // Runs before the guess reveals the word: the same hidden letters that set
  // the points decide the limit.
  scoreGuess(state, player, points) {
    const effect = active(state, player);
    if (!effect) return { state, points };
    return {
      state: drop(state, effect),
      points: stillAbove(state) ? points * 3 : points,
    };
  },

  // The miss is already counted; `countMiss` checks the limit afterwards.
  guessMissed(state, player) {
    const effect = active(state, player);
    if (!effect) return state;
    const next = drop(state, effect);
    if (!stillAbove(state)) return next;
    return {
      ...next,
      players: next.players.map((p) =>
        p.id === player
          ? dropDoublePart({
              ...p,
              score: p.score - p.roundPoints,
              roundPoints: 0,
            })
          : p,
      ),
    };
  },

  // Only the turn player holds one, and any turn starting means theirs ended.
  turnStart: (state) => ({ state: dropAll(state), skip: false }),

  roundEnd: dropAll,
};

export default allOrNothing;
