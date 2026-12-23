import { config } from "../config";
import type {
  ActiveEffect,
  CardDefinition,
  GameEvent,
  GameState,
  HostView,
  PlayerId,
  PublicPlayer,
} from "../types";
import { hiddenAboveLimit } from "../word";
import {
  DOUBLE_DROP_MS,
  doubleTimes,
  dropDoublePart,
  endsSilently,
  waitingWell,
  waitingWells,
} from "./double";

/** How long the TV's scene of a wiped bet lasts. anim-all-or-nothing plays it for exactly this long. */
export const WIPED_SCENE_MS = 1800;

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

type Outcome = Extract<GameEvent, { kind: "allOrNothingEnded" }>["outcome"];

/** Ends the bet and says how. */
const end = (
  state: GameState,
  effect: ActiveEffect,
  outcome: Outcome,
): GameState => ({
  ...state,
  effects: state.effects.filter((e) => e !== effect),
  events: [
    ...state.events,
    {
      id: state.nextId,
      kind: "allOrNothingEnded",
      player: effect.on,
      outcome,
    },
  ],
  nextId: state.nextId + 1,
});

/** Ends every effect with no event; the same state when there is none. */
function dropAll(state: GameState): GameState {
  const effects = state.effects.filter((e) => e.card !== "all-or-nothing");
  return effects.length === state.effects.length
    ? state
    : { ...state, effects };
}

/** The turn is over, so the bet is lost. */
function lose(state: GameState): GameState {
  const effect = state.effects.find((e) => e.card === "all-or-nothing");
  if (!effect || endsSilently(state)) return dropAll(state);
  return end(state, effect, "lost");
}

/**
 * When the clock after `player`'s miss starts: `now`, or once the scene of the
 * bet it wiped is over. With `turnPasses` their Doubles are lost too, and drop
 * after it.
 */
export function afterWipe(
  state: GameState,
  player: PlayerId,
  now: number,
  turnPasses: boolean,
): number {
  const wiped = state.events.some(
    (e) => e.kind === "allOrNothingEnded" && e.outcome === "wiped",
  );
  if (!wiped) return now;
  const drops = turnPasses && doubleTimes(state, player) > 1;
  return now + WIPED_SCENE_MS + (drops ? DOUBLE_DROP_MS : 0);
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
      events: [
        ...state.events,
        { id: state.nextId + 1, kind: "allOrNothingPlayed", player },
      ],
      nextId: state.nextId + 2,
    };
  },

  // Runs before the guess reveals the word: the same hidden letters that set
  // the points decide the limit.
  scoreGuess(state, player, points) {
    const effect = active(state, player);
    if (!effect) return { state, points };
    return stillAbove(state)
      ? { state: end(state, effect, "paid"), points: points * 3 }
      : { state: end(state, effect, "lost"), points };
  },

  // The miss is already counted; `countMiss` checks the limit afterwards.
  guessMissed(state, player) {
    const effect = active(state, player);
    if (!effect) return state;
    if (!stillAbove(state)) return end(state, effect, "lost");
    const next = end(state, effect, "wiped");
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
  turnStart: (state) => ({ state: lose(state), skip: false }),

  // A guess has already ended the bet, so a letter, an X-Ray or a Cut In leaves
  // one here, silently, or a skipped word, which loses it.
  roundEnd: lose,
};

export default allOrNothing;
