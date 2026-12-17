import { allCards } from "./cards";
import type { GameState, PlayerId } from "./types";

/**
 * Walks the players from `first` (inclusive) and gives the turn to the first
 * one whose turn starts: out players are passed over without hooks, and a
 * card's `turnStart` can skip a player (Block). Two laps, because a skip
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
    const player = players[(start + i) % players.length];
    if (!player || player.out) continue;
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
