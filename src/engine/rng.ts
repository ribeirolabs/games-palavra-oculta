/** Returns a number in [0, 1). */
export type Rng = () => number;

/**
 * A seeded generator: FNV-1a over `${seed}:${stream}`, fed to mulberry32.
 * Hashing the text keeps fractional seeds apart. Use the module's name as
 * `stream` so draws from one action's seed don't repeat across modules.
 */
export function createRng(seed: number, stream = ""): Rng {
  let state = 0x811c9dc5;
  for (const char of `${seed}:${stream}`) {
    state = Math.imul(state ^ char.charCodeAt(0), 0x01000193);
  }

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer from 0 to `max - 1`. */
export function randomInt(rng: Rng, max: number): number {
  if (!Number.isInteger(max) || max <= 0) {
    throw new Error(`randomInt needs a positive integer max, got ${max}`);
  }
  return Math.floor(rng() * max);
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  if (items.length === 0) {
    throw new Error("pick needs a non-empty list");
  }
  // Safe: the index is always in range, and T itself may include undefined.
  return items[randomInt(rng, items.length)] as T;
}
