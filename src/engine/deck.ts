import { config } from "./config";
import type { CardId, CardType, DefenseCardId, Rarity } from "./types";

/** Each card's type, from the card list in cards.md. */
export const cardType: Record<CardId, CardType> = {
  block: "attack",
  toll: "attack",
  "banned-letter": "attack",
  pressure: "attack",
  "card-steal": "attack",
  curse: "attack",
  "cut-in": "reaction",
  shield: "reaction",
  reverse: "reaction",
  deflect: "reaction",
  capture: "reaction",
  double: "advantage",
  "x-ray": "advantage",
  "second-chance": "advantage",
  "extra-life": "advantage",
  "all-or-nothing": "advantage",
  "remove-1-letter": "advantage",
  "remove-3-letters": "advantage",
};

/** The four defenses, from cards.md. */
export const defenses: readonly DefenseCardId[] = [
  "shield",
  "reverse",
  "deflect",
  "capture",
];

export function isDefense(card: CardId): card is DefenseCardId {
  return (defenses as readonly CardId[]).includes(card);
}

/**
 * What a draw may give. Odds are relative weights per level; a missing level
 * is never drawn. `only` narrows the cards: Advantage only, defenses only, or
 * anything but a defense.
 */
export interface Pool {
  odds: Partial<Record<Rarity, number>>;
  only?: "advantage" | "defense" | "notDefense";
}

const levels: readonly Rarity[] = ["common", "uncommon", "rare"];

function allows(only: Pool["only"], card: CardId): boolean {
  const defense = isDefense(card);
  if (only === "advantage") return cardType[card] === "advantage";
  if (only === "defense") return defense;
  if (only === "notDefense") return !defense;
  return true;
}

/**
 * Draws one card: the level by the pool's odds, then a card at random within
 * it, never one in `exclude` (the player's hand and waiting cards) unless it
 * is a defense, which may repeat. If that level has none left, any card the
 * pool allows. `null` if there is none. Always uses exactly two random
 * numbers, so a replay stays in step.
 */
export function drawCard(
  pool: Pool,
  exclude: readonly CardId[],
  random: () => number,
): CardId | null {
  const weighted = levels.filter((level) => (pool.odds[level] ?? 0) > 0);
  const total = weighted.reduce((sum, level) => sum + pool.odds[level]!, 0);
  const target = random() * total;
  let running = 0;
  const level =
    weighted.find((l) => (running += pool.odds[l]!) > target) ??
    weighted.at(-1);

  const candidates = (from: readonly Rarity[]) =>
    from
      .flatMap((l): readonly CardId[] => config.rarity[l])
      .filter(
        (card) =>
          allows(pool.only, card) &&
          (isDefense(card) || !exclude.includes(card)),
      );

  let list = level ? candidates([level]) : [];
  if (list.length === 0) list = candidates(weighted);

  const r = random();
  return list[Math.floor(r * list.length)] ?? null;
}
