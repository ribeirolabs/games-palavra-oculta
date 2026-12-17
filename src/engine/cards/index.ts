import type { CardDefinition, CardId } from "../types";

type CardModules = Record<string, { default: CardDefinition }>;
type CardMap = Partial<Record<CardId, CardDefinition>>;

/** Keys the cards by id. Two files defining one card is a bug. */
export function collectCards(modules: CardModules): CardMap {
  const cards: CardMap = {};
  const owners: Partial<Record<CardId, string>> = {};
  for (const [file, { default: card }] of Object.entries(modules)) {
    if (!card) throw new Error(`${file} has no default export`);
    if (Object.hasOwn(owners, card.id)) {
      throw new Error(
        `Card "${card.id}" is defined by both ${owners[card.id]} and ${file}`,
      );
    }
    owners[card.id] = file;
    cards[card.id] = card;
  }
  return cards;
}

// Namespaces, built on first use: a card may import a module that reads this
// list (a cycle), and reading `default` during loading would throw.
const modules = import.meta.glob<{ default: CardDefinition }>(
  ["./*.ts", "!./index.ts", "!./*.test.ts"],
  { eager: true },
);
let cached: CardMap | undefined;

function cards(): CardMap {
  cached ??= collectCards(modules);
  return cached;
}

/** `undefined` for a card with no file yet, so it can't be played. */
export function getCard(id: CardId): CardDefinition | undefined {
  return cards()[id];
}

export function allCards(): CardDefinition[] {
  return Object.values(cards());
}
