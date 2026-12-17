import type { Player, PlayerId } from "./types";
import { fold } from "./word";

/** Ends trimmed, inner runs of spaces squeezed to one. */
export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}

/**
 * What makes two names clash (screens.md, Lobby): case, accents and spaces
 * don't count, so "Ana Lu", "analu" and "Aná Lu" share a key.
 */
export function nameKey(name: string): string {
  return fold(name).replace(/\s+/g, "");
}

/** Not blank, and no other player has the same key. */
export function nameIsFree(
  players: readonly Pick<Player, "id" | "name">[],
  name: string,
  except?: PlayerId,
): boolean {
  const key = nameKey(name);
  return (
    key !== "" &&
    !players.some((p) => p.id !== except && nameKey(p.name) === key)
  );
}
