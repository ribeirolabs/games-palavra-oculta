import type { PlayerId, PublicPlayer } from "../../engine/types";

/** `ids` in seat order, starting with the seat after `current`. */
export function afterTurn(
  players: PublicPlayer[],
  current: PlayerId | null,
  ids: PlayerId[],
): PlayerId[] {
  const seats = players.map((p) => p.id);
  const start = seats.indexOf(current ?? "") + 1;
  return [...seats.slice(start), ...seats.slice(0, start)].filter((id) =>
    ids.includes(id),
  );
}
