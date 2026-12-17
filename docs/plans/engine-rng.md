# Plan: engine-rng

## Goal

Nobody playing will notice anything. Every rule that needs chance (the word, the prize star, card draws, removed letters) gets one seeded generator built from the action's `seed`, so the same action on the same state always gives the same result and any game can be replayed in a test.

## Scope

- [technical.md](../scope/technical.md): game engine ("rules are pure functions").
- [AGENTS.md](../../AGENTS.md) rules: no `Math.random()` in `src/engine`; "time and randomness come in as arguments".
- `ActionMeta.seed: number` in `src/engine/types.ts` is the only input.

## Files owned

`src/engine/rng.ts`, and `src/engine/rng.test.ts` under the roadmap's "Tests and stories" rule.

## Not included

- No weighted draw, card draw or redraw on duplicates: that is `engine-deck`.
- No shuffle or "pick several different items": Remove 3 Letters can pick one at a time from what's left. Add a helper when a second caller needs it.
- No change to how the storage dispatch makes the seed (`storage-game-record`).

## Steps

### 1. The generator and two helpers

In `src/engine/rng.ts`:

- `export type Rng = () => number`: returns a number in `[0, 1)`. A plain function, so callers such as `engine-deck` can accept `() => number` without importing anything and pass fixed values in their tests.
- `export function createRng(seed: number, stream = ''): Rng`:
  - Hash the text `` `${seed}:${stream}` `` with 32-bit FNV-1a (`Math.imul`), then feed the hash to mulberry32. Both are a few lines with no dependency.
  - Hashing the text, not `seed >>> 0`, means a fractional seed (for example one made with `Math.random()`) still gives different sequences. `>>> 0` would turn every seed in `[0, 1)` into 0.
  - `stream` gives independent sequences from one action's seed. One action can need several draws in different modules (for example the streak card and the prize card from one letter), and with the same seed they would draw the same numbers. Convention: the stream is the module's name, such as `createRng(action.seed, 'prize')`.
- `export function randomInt(rng: Rng, max: number): number`: an integer from 0 to `max - 1`. Throws when `max` is not a positive integer, since that is a caller bug.
- `export function pick<T>(rng: Rng, items: readonly T[]): T`: one item. Throws on an empty list (with `noUncheckedIndexedAccess`, the check also narrows the result).

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Tests

All in `src/engine/rng.test.ts`, each named after the rule:

- The same seed gives the same sequence: two `createRng(42)` give the same first 10 numbers.
- Different seeds give different sequences: `createRng(1)` and `createRng(2)` differ in their first 10 numbers.
- Fractional seeds don't collapse: `createRng(0.25)` and `createRng(0.75)` differ.
- Streams are independent: `createRng(42, 'streak')` and `createRng(42, 'prize')` differ, and `createRng(42, 'prize')` twice is the same.
- Numbers stay in `[0, 1)`: 10,000 draws from `createRng(7)`.
- `randomInt(rng, 6)` gives only integers 0 to 5 and hits each of them in 1,000 draws.
- `randomInt` throws for 0 and for 2.5.
- `pick` returns the only item of a one-item list, returns each item of `['a', 'b', 'c']` within 300 draws, and throws on `[]`.

## Risks and questions

- **Rng lives here, not in `types.ts`.** It is a helper's signature, not a state shape, so the roadmap doesn't list it among the shared types. Callers that run in parallel with this task (`engine-deck`) can take `() => number`, which `Rng` fits.
- **One seed, many draws.** Modules that both draw during one action must use different streams, or their draws match. Each later plan that calls `createRng` should name its stream.
- **Quality.** mulberry32 is not cryptographic and has a 2^32 period, which is plenty for a party game. `balance-simulator` may later want many games; seeds `1..n` work for that.
- No open questions.
