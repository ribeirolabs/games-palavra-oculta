import type { Player, PlayerId } from "./types";
import { fold } from "./word";

// Zero-width spaces, joiners and other invisible format characters.
const invisible = /\p{Cf}/gu;

/**
 * A name as it is typed: invisible characters dropped, runs of spaces
 * squeezed to one and the start trimmed. One space may stay at the end, so
 * "Ana Lu" can be typed key by key.
 */
export function typedName(name: string): string {
  return name.replace(invisible, "").replace(/\s+/g, " ").trimStart();
}

/** A typed name with its end trimmed too: how a name is saved. */
export function cleanName(name: string): string {
  return typedName(name).trimEnd();
}

/**
 * What makes two names clash (screens.md, Lobby): case, accents, spaces and
 * invisible characters don't count, so "Ana Lu", "analu" and "Aná Lu" share a key.
 */
export function nameKey(name: string): string {
  return fold(name).replace(invisible, "").replace(/\s+/g, "");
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
