import { allCards } from "./cards";
import { startTimer } from "./timer";
import type { GameState, PlayerId } from "./types";

/**
 * Walks the players from `first` (inclusive) and gives the turn to the first
 * one whose turn starts: out and away players are passed over without hooks,
 * so what is on them waits (screens.md, Player away), and a card's `turnStart` can skip a player (Block). Two laps, because a skip
 * changes the state and the second lap can let a skipped player in.
 */
function findTurn(
  state: GameState,
  first: PlayerId,
): { state: GameState; player: PlayerId } | null {
  const { players } = state;
  const start = players.findIndex((p) => p.id === first);
  if (start === -1) return null;

  let next = state;
  for (let i = 0; i < players.length * 2; i++) {
    // A hook may change who is out, so read it from the latest state.
    const id = players[(start + i) % players.length]?.id;
    const player = next.players.find((p) => p.id === id);
    if (!player || player.out || player.away) continue;
    let skip = false;
    for (const card of allCards()) {
      if (!card.turnStart) continue;
      const result = card.turnStart(next, player.id);
      next = result.state;
      skip ||= result.skip;
    }
    if (!skip) return { state: next, player: player.id };
  }
  return null;
}

function playerAfter(state: GameState, id: PlayerId): PlayerId | undefined {
  const { players } = state;
  const index = players.findIndex((p) => p.id === id);
  return index === -1 ? undefined : players[(index + 1) % players.length]?.id;
}

/** Who plays after the current turn. Hook changes are thrown away. */
export function peekNextPlayer(state: GameState): PlayerId | null {
  if (!state.turn) return null;
  const after = playerAfter(state, state.turn.player);
  return after === undefined ? null : (findTurn(state, after)?.player ?? null);
}

/** Seconds for this player's turn: the shortest a card asks for, or the setting. */
function turnSeconds(state: GameState, player: PlayerId): number {
  const asked = allCards()
    .map((card) => card.turnSeconds?.(state, player) ?? null)
    .filter((seconds) => seconds !== null);
  return asked.length > 0 ? Math.min(...asked) : state.settings.turnSeconds;
}

/**
 * Gives the turn to `first`, or the next player whose turn starts, with a
 * fresh turn timer. Their carried streak counts again. Unchanged when nobody
 * can play.
 */
export function startTurnFrom(
  state: GameState,
  first: PlayerId,
  now: number,
): GameState {
  const found = findTurn(state, first);
  if (!found) return state;
  const { player } = found;
  const next: GameState = {
    ...found.state,
    phase: { kind: "turn" },
    turn: { player },
    players: found.state.players.map((p) =>
      p.id === player ? { ...p, streakFrozen: false } : p,
    ),
  };
  return startTimer(
    next,
    "turnTimer",
    {
      kind: "turn",
      owner: player,
      durationMs: turnSeconds(next, player) * 1000,
    },
    now,
  );
}

/** Ends the current turn: the passer's streak resets, the next player plays. */
export function passTheTurn(state: GameState, now: number): GameState {
  if (!state.turn) return state;
  const passer = state.turn.player;
  const after = playerAfter(state, passer);
  if (after === undefined) return state;
  const reset: GameState = {
    ...state,
    players: state.players.map((p) =>
      p.id === passer ? { ...p, streak: 0 } : p,
    ),
  };
  const next = startTurnFrom(reset, after, now);
  return next === reset ? state : next;
}
