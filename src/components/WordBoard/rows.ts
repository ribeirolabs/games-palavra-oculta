// The stage look's shape: groups, one or two rows, and its zoom. Apart from
// WordBoard.tsx so the round end and its animation can read it.

export type Slot = { index: number; number: number; letter: string | null };
export type Part =
  { kind: "group"; slots: Slot[] } | { kind: "gap"; hyphen: boolean };

const TILE = 278;
const STEP = 142; // 278 minus the 136 px overlap
const GAP = 70;
export const TILE_HEIGHT = 336;
const ROW_GAP = 40; // clears a tile lifted 34 px by anim-letter, plus outlines
const SLOT_WIDTH = 1720;
const SLOT_HEIGHT = 390; // Stage's word slot (`C/Stage/variants.ts`)
export const TWO_ROW_ZOOM = SLOT_HEIGHT / (2 * TILE_HEIGHT + ROW_GAP);

/** What each hidden letter earns on a guess (rules.md, Scoring), shown as "+2". */
export const LETTER_POINTS = 2;

// Spaces and hyphens split the word into groups; numbers count letters only.
export function split(tiles: (string | null)[]): Part[] {
  const parts: Part[] = [];
  let group: Slot[] = [];
  let number = 0;
  tiles.forEach((letter, index) => {
    if (letter === " " || letter === "-") {
      if (group.length) parts.push({ kind: "group", slots: group });
      parts.push({ kind: "gap", hyphen: letter === "-" });
      group = [];
    } else {
      group.push({ index, number: ++number, letter });
    }
  });
  if (group.length) parts.push({ kind: "group", slots: group });
  return parts;
}

export const width = (parts: Part[]) =>
  parts.reduce(
    (sum, part) =>
      sum + (part.kind === "gap" ? GAP : TILE + STEP * (part.slots.length - 1)),
    0,
  );

// Two rows, split at the space that best balances them, only when that gives
// bigger tiles in the stage slot than one shrunken row. Hyphens never break.
// The shape depends only on the word, so every look of it matches.
export function rows(parts: Part[]): Part[][] {
  let best: Part[][] | undefined;
  let bestWidth = Infinity;
  parts.forEach((part, i) => {
    if (part.kind !== "gap" || part.hyphen) return;
    const pair = [parts.slice(0, i), parts.slice(i + 1)];
    const wider = Math.max(...pair.map(width));
    if (wider < bestWidth) {
      best = pair;
      bestWidth = wider;
    }
  });
  const oneRow = Math.min(1, SLOT_WIDTH / width(parts));
  const twoRows = Math.min(1, SLOT_WIDTH / bestWidth, TWO_ROW_ZOOM);
  return best && twoRows > oneRow ? best : [parts];
}

/** The word draws on two rows. */
export const wraps = (tiles: (string | null)[]) =>
  rows(split(tiles)).length > 1;

/** The zoom of the stage look in `maxWidth` design px. */
export function stageZoom(
  tiles: (string | null)[],
  maxWidth = SLOT_WIDTH,
): number {
  const parts = split(tiles);
  const lines = rows(parts);
  return lines.length === 1
    ? Math.min(1, maxWidth / width(parts))
    : Math.min(1, maxWidth / Math.max(...lines.map(width)), TWO_ROW_ZOOM);
}
