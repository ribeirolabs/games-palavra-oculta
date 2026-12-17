# Plan: card-double

## Goal

A player plays Double on their turn. Their next letter or word guess scores double. A wrong letter or wrong guess uses it up too. If the round ends before that letter or guess, Double waits into the next round. An X-Ray that scores doubles its points and uses Double up. One that scores nothing leaves Double waiting.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Double: "Your next letter or word guess scores double. A wrong letter or guess uses it up too. Once used up, it doubles nothing else."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): "Block, Pressure and Double wait for the turn, letter or guess they affect. If the round ends first, they carry into the next round, as Curse does."
- [cards.md, Card list](../scope/cards.md#card-list), X-Ray (the Double sentences) and Curse.
- [rules.md, Scoring](../scope/rules.md): a letter scores 1 per position and a word scores double the letters still hidden.
- [getting-cards.md](../scope/getting-cards.md), Prize position: the star gives a card, not points, so Double never touches it.
- Owner decisions 1, 21, 22 and 59 in [owner-decisions.md](owner-decisions.md). Under 59, Double and All or Nothing multiply to ×6. Decision 59 is still "Assumed", not confirmed by the owner.

## Files owned

From the roadmap: `src/engine/cards/double.ts`. Under the "Tests and stories" rule, also `src/engine/cards/double.test.ts`.

Per the review, also the `double.*` entries in `src/i18n/pt-BR/i18n-cards.ts` (step 2), as `card-toll` did. The roadmap in `main/` needs this file added to the task's row.

## Not included

- No change to `callLetter`, `guessWord` or `x-ray.ts`. The hooks Double needs already exist, and `x-ray.ts` already doubles points and uses up the player's `double` effect only when the X-Ray scores (owner decision 1).
- No change for the prize star. It gives a card, not points, so a doubled letter that hits it still gives one card.
- No Toll tests. Those belong to `card-toll-combos` (wave 7).
- No panel mark for a waiting Double. `mark` only knows `"cursed" | "blocked"`, and neither the scope nor the design shows Double as active. See question 2.
- No screen. `wire-card-play` plays it from Cartas.

## Steps

### 1. The Double card

`src/engine/cards/double.ts` default-exports a `CardDefinition` with `id: "double"`, `type: "advantage"`, `timing: "turn"` and `needs: "nothing"`. A local `active(state, player)` finds the `double` effect `on` that player, as `all-or-nothing.ts` does.

- `canPlay: (state, player) => !active(state, player)`. One Double waits at a time (question 1). `playCard` already refuses out players and the wrong timing.
- `play(state, { player })`: add `{ id: state.nextId, card: "double", from: player, on: player, sinceRound: state.roundNumber, spent: false }` and raise `nextId`. `x-ray.ts` looks for exactly this shape.
- `scoreLetter(state, player, points)`: with no effect, pass the values through. Otherwise drop the effect and return `points * 2`. `callLetter` calls this hook with 0 for a wrong letter, so a miss uses Double up and scores 0. Curse's hook comes first by file order and turns a cursed letter into 0, so Double is used up and the letter stays at 0. Running in the other order (4, then 0) gives the same result.
- `scoreGuess(state, player, points)`: the same, for the guesser. `guessWord` passes the guesser, so a Cut In guess uses the Cut In player's own Double, not the turn player's. All or Nothing's ×3 in the same loop gives ×6. `afterGuessScored` gets the final points, which is what Toll needs.
- `guessMissed(state, player)`: drop the guesser's effect.
- No `roundEnd` and no `turnStart`, so the effect carries into the next round. `nextRound.edge.test.ts` ("unused Block, Pressure, Double and Curse carry over unchanged") already counts on this.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`. Commit: `feat: add the Double card`.

### 2. The card text

`src/i18n/pt-BR/i18n-cards.ts`, `double` entry only. Suggested text, for the owner to proofread:

- `double.ifMiss`: "Letra ou chute errado também gasta o Dobro."
- `double.limits`: "Se a rodada acabar antes, vale na próxima. Um Raio-X que pontua também gasta."

Check: `pnpm typecheck`, and the Double story in `CardDetails` shows the two new columns. Commit: `feat: explain when Double is used up`.

## State

No type changes. One `ActiveEffect` (`card: "double"`, `from` and `on` = the player) per Double played. The letter or guess that uses it removes it, and so does an X-Ray that scores.

## Tests

`double.test.ts` uses the real cards with no mocks, like `curse.test.ts`. It starts from `makeState()` with ana, bruno and carla and the word "pão de queijo" (p0 ã1 o2 d4 e5 q7 u8 e9 i10 j11 o12: E twice, O twice, eleven letters). `doubled()` is the state after ana holds `double` and runs `playCard double`. Actions run through `reduce` with `now: 1000, seed: 1`. A Cut In guess starts from `phase: { kind: "cutInGuess", player }`, as in `all-or-nothing.test.ts`.

- Double is registered: `getCard("double")` has `type: "advantage"`, `timing: "turn"` and `needs: "nothing"`.
- Playing it adds the effect: `doubled()` gives one effect `{ card: "double", from: "ana", on: "ana" }`, and the card has left ana's hand.
- A correct letter scores double: `doubled()`, then `callLetter E`, gives +4 to `score` and `roundPoints`, and the `letterRevealed` event has `points: 4`.
- The letter uses it up: after that, there is no `double` effect, and `callLetter O` scores +2.
- A wrong letter uses it up: `doubled()`, then `callLetter Z`, scores 0, removes the effect and adds 1 to `wrongLetters`.
- After a wrong letter and Second Chance, the next letter is plain: `doubled()` with `second-chance` also in ana's hand, then `callLetter Z`, `playCard second-chance`, `callLetter E`. E gives +2 and there is no `double` effect.
- A correct guess scores double: `doubled()`, then `judgeGuess { correct: true }`, gives +44 (2 × 11 × 2) and removes the effect.
- A wrong guess uses it up: `doubled()`, with the sample setting `maxWrongGuesses: 2` (ana stays in), then `judgeGuess { correct: false }`. It removes the effect, adds 1 to `wrongGuesses` and leaves ana's score unchanged.
- A cursed letter stays at 0 and uses Double up: `doubled()` plus a Curse effect on ana, then `callLetter E`, scores 0 with `letterRevealed.points` 0 and removes both effects.
- A cursed player's guess still doubles: `doubled()` plus a Curse effect on ana, then `judgeGuess { correct: true }`, gives +44. The Curse effect stays and the Double effect is gone.
- It carries into the next round: `doubled()` with `round: makeRound({ startingPlayer: "carla" })`, so ana starts round 2. Then `closeRound(state, { kind: "nobody" })` and `nextRound`. The effect is still on ana. `nextRound` picks a random word, so the test takes `letter = letterAt(after.round.word, 0)` and calls it: ana gains `2 × positionsOf(after.round.word, letter).length` and the `letterRevealed` event has those points. No assertion on her hand, which the star or the last-place card may change.
- An X-Ray that scores uses it up: `doubled()`, then ana plays `x-ray` and chooses position 5 (E), gives +4 and removes the effect.
- An X-Ray that scores 0 leaves it: `doubled()`, then ana plays `x-ray` and chooses position 0 (P), gives +0 and keeps the effect. The next `callLetter E` gives +4.
- Only its owner's score is doubled: a `double` effect on ana, and bruno's Cut In guess is correct. Bruno gets plain points and ana's effect stays.
- A Cut In player's own Double doubles their guess: `double` effects on ana and bruno, and bruno's Cut In guess is correct. Bruno gets 2 × the plain points, his effect is gone and ana's stays.
- A Cut In player's own Double is used up by a miss: `double` effects on ana and bruno, and bruno's Cut In guess is wrong. Bruno's effect is gone and ana's stays.
- Double and All or Nothing multiply: ana has `roundPoints` ≥ 1 and more than half hidden, plays `double`, then `all-or-nothing`, then `judgeGuess { correct: true }`. She gets 6 × the plain guess points. This rests on owner decision 59, still "Assumed".
- A second Double waits for the first: with a `double` effect already on ana and `double` in her hand, `canPlayCard(state, "ana", "double")` is `false`. This test depends on the answer to question 1.

## Risks and questions

- **Tests that add a fake Double.** `src/engine/actions/callLetter.edge.test.ts` adds a fake Double after the real cards. The real one now runs first and uses up the effect, so the fake does nothing and the results don't change. The other tests that use a fake Double replace the card list entirely or filter out the real one, and stay unaffected.
- **card-toll-combos (wave 7)** depends on this task. It needs the real `double` effect and the `scoreGuess` above. Double removes its effect inside `scoreGuess`, and Toll reads the points passed to `afterGuessScored`, so the order works without changes.

### Follow-ups (not this task)

- `src/animations/anim-round-end.tsx:203` hard-codes "+2" per tile, which is wrong under Double, All or Nothing and Toll.
- The comments saying Double has no card file go stale: `src/screens/admin/AdminScreen.stories.tsx:127` and `src/engine/actions/callLetter.edge.test.ts:18`.

### Open questions for the owner

1. **A second Double while one waits.** The scope doesn't say. Options:
   - A. Refuse it until the first is used up (recommended, as All or Nothing does under decision 59). The rule should then be written into Double's Limit column in `cards.md`. This is what the plan does.
   - B. Queue them, as two Curses stack (decision 50): each letter or guess uses one, ×2 each time.
   - C. Stack to ×4 on the next letter or guess. This also needs `x-ray.ts` changed, since it uses `find` on one `double` effect, and this task doesn't own that file.
2. **Showing a waiting Double.** Options: no mark; a "Dobro" mark on the player panel as a separate UI task (product-manager recommends); or shown in the admin panel only. It doesn't block this task.
3. **Card text wording.** The rule is settled by the scope. Only the wording of `double.ifMiss` and `double.limits` in step 2 needs proofreading.
