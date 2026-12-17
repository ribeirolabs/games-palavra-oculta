# Plan: card-remove-letters

## Goal

Playing Remove 1 Letter shows one letter that is not in the word, and Remove 3 Letters shows three. The letters are chosen at random among those nobody has called yet, and both cards can be played at any point of the round.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list): Remove 1 Letter, "Show one letter that is not in the word. Common." Remove 3 Letters, "Show three letters that are not in the word. Rare." Limit: "None".
- [cards.md, Hand rules](../scope/cards.md#hand-rules): played on your turn, before any letter or word guess.
- [rules.md, Turns](../scope/rules.md#turns): accents don't matter, so Ã counts as A and Ç as C.

## Files owned

From the roadmap: `src/engine/cards/remove-1-letter.ts`, `src/engine/cards/remove-3-letters.ts`. Under the "Tests and stories" rule, also `src/engine/cards/remove-letters.test.ts` (one test file for both).

## Not included

- No turn or timing check, and no removing the card from the hand: `engine-play-card` does both, and calls `play` for a card that `needs: "nothing"`.
- No alphabet state. `engine-public-view` marks `round.removed` letters as `removed`, and `ui-alphabet-removed` draws them (D1).
- No rule for calling a removed letter: `engine-call-letter` decides (see Risks).
- No event: `GameEvent` has no kind for it, and no animation is planned.

## Steps

### 1. Both cards

`src/engine/cards/remove-1-letter.ts`:

- A local `alphabet: readonly Letter[]` (A to Z). No runtime list exists yet.
- `export function removeLettersCard(id: CardId, count: number): CardDefinition` with `type: "advantage"`, `timing: "turn"`, `needs: "nothing"`:
  - Private `candidates(state)`: letters with no position in the word (`positionsOf(round.word, letter)` is empty, from `src/engine/word.ts`, which folds accents), not in `round.called`, not in `round.removed`, not in `round.banned`.
  - `canPlay(state)`: a round is on and `candidates(state)` isn't empty. No hidden-word limit.
  - `play(state, play, meta)`: no round or no candidates → the state unchanged. Otherwise `rng = createRng(meta.seed, id)`, take `min(count, candidates.length)` letters with `pick` (`src/engine/rng.ts`), dropping each from the list so they differ, and add them to `round.removed`. Each play is its own action with its own seed, so a second play draws fresh.
- `export default removeLettersCard("remove-1-letter", 1)`.

`src/engine/cards/remove-3-letters.ts`: `export default removeLettersCard("remove-3-letters", 3)`. The card registry only reads `default`, so the named export doesn't count as a card.

`src/engine/cards/remove-letters.test.ts`: the tests below.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

No type changes. Writes `RoundState.removed`. Used as they are, after `engine-card-play-meta`: `CardDefinition` (`play(state, play, meta, choice?)`), `ActionMeta`, `CardId`, `Letter`, `positionsOf`, `createRng`, `pick`.

## Tests

`remove-letters.test.ts`, on `makeState()` (word "pão de queijo": P, A, O, D, E, Q, U, I, J). `play` is called with `meta = { now: 0, seed }`. "Sweep" runs `play` for seeds 1 to 300.

- Both cards are registered: `getCard("remove-1-letter")` and `getCard("remove-3-letters")` exist, `type: "advantage"`, `timing: "turn"`, `needs: "nothing"`.
- Remove 1 Letter shows one letter: → `round.removed` has 1 letter.
- Remove 3 Letters shows three different letters: → 3 letters, all different.
- A removed letter is never in the word: sweep both cards → no removed letter is P, A, O, D, E, Q, U, I or J.
- Accented letters count as in the word: word "ação", sweep → never A or C.
- A letter already called is never removed: `called: ["B", "C"]`, sweep → never B or C.
- A letter already removed isn't removed again: `removed: ["F"]`, Remove 3 → `removed` keeps F once and gains 3 others.
- A banned letter isn't removed: `banned: [{ letter: "K", by: "bruno" }]`, sweep → never K.
- Fewer letters left than the card removes: all but 2 candidate letters called, Remove 3 → those 2 are removed.
- No letter left means the card can't be played: every candidate called → `canPlay` false, `play` returns the state unchanged.
- No hidden-word limit: every position but one revealed → `canPlay` true; nothing revealed → `canPlay` true.
- No round, no play: `round: null` → `canPlay` false.
- The same seed removes the same letters: two `play` calls on equal states with seed 7 → equal `removed`.
- The letters come from the action's seed: sweep Remove 1 → more than one different letter across the seeds.
- Two plays in a row draw fresh: Remove 1 with seed 1, then on the result with seed 2 → two different letters in `removed`.
- Removing letters changes nothing else: scores, streaks, `revealed`, `called`, `nextId` and the turn are unchanged.

## Risks and questions

- **Merge order.** `play`'s `meta` comes from `engine-card-play-meta`; rebase on it before merging.
- **Calling a removed letter.** Nothing stops it here. `engine-call-letter` should refuse it, or count it as a miss; its plan should ask.
- **Who owns the alphabet list.** This file keeps a private A to Z list; `engine-public-view` and `ui-alphabet` may write their own.

## Decisions for the owner

- The letters come only from those nobody has called, removed or banned. Why: showing a known wrong letter again gives nothing, and a banned letter would need two key states at once. (confirmed by product-manager)
- With fewer letters left than the card removes, it removes those left, and with none left it can't be played. Why: the card has no limit, but it can't show letters that don't exist. (confirmed by product-manager)
