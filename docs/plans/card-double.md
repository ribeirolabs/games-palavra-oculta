# Plan: card-double

## Goal

A player plays Double on their turn. Their next letter or word guess scores double. A wrong letter or wrong guess uses it up too. If the turn ends before that letter or guess, every waiting Double is lost, and none carries into the next round (owner, 2026-12-19). A second Double can be played while one waits, and they stack: two Doubles make the next letter or guess score ×4. An X-Ray that scores multiplies its points the same way and uses every waiting Double up. One that scores nothing leaves them waiting.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Double: "Your next letter or word guess scores double. A wrong letter or guess uses it up too. Once used up, it doubles nothing else."
- [cards.md, Hand rules](../scope/cards.md#hand-rules) as first written had Double carry into the next round. Owner decision of 2026-12-19 (now in `cards.md` on main): Double lasts only for the turn it is played in. If that turn ends first, for example the host passes it at timer zero, every waiting Double of that player is lost. Stacking stays.
- [cards.md, Card list](../scope/cards.md#card-list), X-Ray (the Double sentences) and Curse.
- [rules.md, Scoring](../scope/rules.md): a letter scores 1 per position and a word scores double the letters still hidden.
- [getting-cards.md](../scope/getting-cards.md), Prize position: the star gives a card, not points, so Double never touches it.
- Owner decisions 1, 21, 22 and 59 in [owner-decisions.md](owner-decisions.md). Under 59, Double and All or Nothing multiply to ×6. Decision 59 is still "Assumed", not confirmed by the owner.
- Owner decision of 2026-12-19 (not yet in `owner-decisions.md` or `cards.md`): a second Double may be played while one waits, after taking one with Card Steal or getting a new Double after playing the first (a hand can't hold two copies). Waiting Doubles stack: n Doubles multiply the next letter or guess by 2^n, and a wrong letter or guess uses them all up. The session in `main/` should record it in `owner-decisions.md` and in Double's Limit column in `cards.md`.

## Files owned

From the roadmap: `src/engine/cards/double.ts`. Under the "Tests and stories" rule, also `src/engine/cards/double.test.ts`.

Per the review, also the `double.*` entries in `src/i18n/pt-BR/i18n-cards.ts` (step 3), as `card-toll` did.

Per the stacking decision, also `src/engine/cards/x-ray.ts` and `src/engine/cards/x-ray.test.ts` (step 2), limited to how X-Ray reads and removes Double.

The roadmap in `main/` needs these files added to the task's row.

## Not included

- No change to `callLetter` or `guessWord`. The hooks Double needs already exist.
- No change for the prize star. It gives a card, not points, so a doubled letter that hits it still gives one card.
- No Toll tests. Those belong to `card-toll-combos` (wave 7).
- No panel mark for a waiting Double, single or stacked. `mark` only knows `"cursed" | "blocked"`, and neither the scope nor the design shows Double as active. See question 1.
- No screen. `wire-card-play` plays it from Cartas.

## Steps

### 1. The Double card

`src/engine/cards/double.ts` default-exports a `CardDefinition` with `id: "double"`, `type: "advantage"`, `timing: "turn"` and `needs: "nothing"`. A local `waiting(state, player)` returns every `double` effect `on` that player. A local `use(state, player, points)` returns `points * 2 ** waiting.length` and the state without those effects.

- No `canPlay`. A second Double is allowed while one waits. `playCard` already refuses out players and the wrong timing.
- `play(state, { player })`: add `{ id: state.nextId, card: "double", from: player, on: player, sinceRound: state.roundNumber, spent: false }` and raise `nextId`. `x-ray.ts` looks for exactly this shape.
- `scoreLetter(state, player, points)`: with no waiting effect, pass the values through. Otherwise `use` them all. `callLetter` calls this hook with 0 for a wrong letter, so a miss uses every Double up and scores 0. Curse's hook comes first by file order and turns a cursed letter into 0, so the Doubles are used up and the letter stays at 0. Running in the other order gives the same result.
- `scoreGuess(state, player, points)`: the same, for the guesser. `guessWord` passes the guesser, so a Cut In guess uses the Cut In player's own Doubles, not the turn player's. All or Nothing's ×3 in the same loop gives ×6 with one Double and ×12 with two. `afterGuessScored` gets the final points, which is what Toll needs.
- `guessMissed(state, player)`: drop all of the guesser's effects.
- `turnStart` and `roundEnd` drop every `double` effect, as All or Nothing does: only the turn player plays one, so any turn starting means theirs ended. Two older tests outside this task still expect a carried Double: `nextRound.edge.test.ts` ("unused Block, Pressure, Double and Curse carry over unchanged") and `chooseCard.edge.test.ts` ("an X-Ray that finishes the word on a single letter leaves Double for the next round").

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`. Commit: `feat: add the Double card`.

### 2. X-Ray with stacked Doubles

`src/engine/cards/x-ray.ts`, `play` only. Replace the `find` with a `filter` for the player's `double` effects. When `points > 0` and there are any, multiply by `2 ** doubles.length` and remove all of them. When `points` is 0, leave them all. Update the doc comment to say "each waiting Double doubles it".

`src/engine/cards/x-ray.test.ts`: add the two cases listed under Tests. The `effect` helper gives every effect `id: 50`, so the new cases set distinct ids.

Check: the same four commands. Commit: `feat: let X-Ray use stacked Doubles`.

### 3. The card text

`src/i18n/pt-BR/i18n-cards.ts`, `double` entry only. Suggested text, for the owner to proofread:

- `double.ifMiss`: "Letra ou chute errado também gasta o Dobro."
- `double.limits`: "Se a rodada acabar antes, vale na próxima. Dois Dobros juntos valem ×4. Um Raio-X que pontua também gasta."

Check: `pnpm typecheck`, and the Double story in `CardDetails` shows the two new columns. Commit: `feat: explain when Double is used up`.

## State

No type changes. One `ActiveEffect` (`card: "double"`, `from` and `on` = the player) per Double played, so a player may hold several. The next letter or guess removes all of them, and so does an X-Ray that scores.

## Tests

`double.test.ts` uses the real cards with no mocks, like `curse.test.ts`. It starts from `makeState()` with ana, bruno and carla and the word "pão de queijo" (p0 ã1 o2 d4 e5 q7 u8 e9 i10 j11 o12: E twice, O twice, eleven letters). `doubled()` is the state after ana holds `double` and runs `playCard double`. `doubledTwice()` is the state after ana plays `double`, is handed a new `double` (as Card Steal or a draw would) and plays it too. Actions run through `reduce` with `now: 1000, seed: 1`. A Cut In guess starts from `phase: { kind: "cutInGuess", player }`, as in `all-or-nothing.test.ts`.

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
- A passed turn loses the Double: `doubled()`, then `passTurn`, leaves no `double` effect.
- The round end clears it: `doubled()` with `round: makeRound({ startingPlayer: "carla" })`, then `closeRound(state, { kind: "nobody" })` leaves no `double` effect. After `nextRound` ana starts round 2, and her first letter (`letterAt(after.round.word, 0)`) scores plain `positionsOf(after.round.word, letter).length`. No assertion on her hand, which the star or the last-place card may change.
- An X-Ray that scores uses it up: `doubled()`, then ana plays `x-ray` and chooses position 5 (E), gives +4 and removes the effect.
- An X-Ray that scores 0 leaves it: `doubled()`, then ana plays `x-ray` and chooses position 0 (P), gives +0 and keeps the effect. The next `callLetter E` gives +4.
- Only its owner's score is doubled: a `double` effect on ana, and bruno's Cut In guess is correct. Bruno gets plain points and ana's effect stays.
- A Cut In player's own Double doubles their guess: `double` effects on ana and bruno, and bruno's Cut In guess is correct. Bruno gets 2 × the plain points, his effect is gone and ana's stays.
- A Cut In player's own Double is used up by a miss: `double` effects on ana and bruno, and bruno's Cut In guess is wrong. Bruno's effect is gone and ana's stays.
- Double and All or Nothing multiply: ana has `roundPoints` ≥ 1 and more than half hidden, plays `double`, then `all-or-nothing`, then `judgeGuess { correct: true }`. She gets 6 × the plain guess points. This rests on owner decision 59, still "Assumed".
- A second Double can be played while one waits: with a `double` effect already on ana and `double` in her hand, `canPlayCard(state, "ana", "double")` is `true`, and `doubledTwice()` gives two `double` effects on ana with distinct ids.
- Two Doubles make a letter ×4: `doubledTwice()`, then `callLetter E`, gives +8 and `letterRevealed.points` 8, and removes both effects.
- Two Doubles make a guess ×4: `doubledTwice()`, then `judgeGuess { correct: true }`, gives +88 (2 × 11 × 4) and removes both effects.
- A wrong letter uses both up: `doubledTwice()` with `second-chance` also in ana's hand, then `callLetter Z`, which scores 0 and leaves no `double` effect. Then `playCard second-chance` and `callLetter E` give a plain +2.
- Two Doubles and All or Nothing multiply: as the ×6 case, with two Doubles played before `all-or-nothing`. She gets 12 × the plain guess points. Also rests on decision 59.
- An X-Ray with two Doubles scores ×4: `doubledTwice()`, then ana plays `x-ray` at position 5 (E), gives +8 and removes both effects.

`x-ray.test.ts` adds:

- An X-Ray with two Doubles quadruples its points and uses both up: effects `double` on ana with ids 50 and 51, X-Ray at position 2 (O). `points: 8`, score 8, no effects left.
- An X-Ray that scores nothing leaves both Doubles: the same two effects, X-Ray at position 0. Score 0, both effects still there.

## Risks and questions

- **Tests that add a fake Double.** `src/engine/actions/callLetter.edge.test.ts` adds a fake Double after the real cards. The real one now runs first and uses up the effect, so the fake does nothing and the results don't change. The other tests that use a fake Double replace the card list entirely or filter out the real one, and stay unaffected.
- **card-toll-combos (wave 7)** depends on this task. It needs the real `double` effect and the `scoreGuess` above. Double removes its effects inside `scoreGuess`, and Toll reads the points passed to `afterGuessScored`, so the order works without changes.
- **Scope text lags the decision.** Until `main/` records the 2026-12-19 decision in `cards.md` and `owner-decisions.md`, the product-manager review has only this plan to check stacking against.

### Follow-ups (not this task)

- `src/animations/anim-round-end.tsx:203` hard-codes "+2" per tile, which is wrong under Double, All or Nothing and Toll.
- The comments saying Double has no card file go stale: `src/screens/admin/AdminScreen.stories.tsx:127` and `src/engine/actions/callLetter.edge.test.ts:18`.

### Open questions for the owner

1. **Showing a waiting Double.** Options: no mark; a "Dobro" mark on the player panel as a separate UI task (product-manager recommends), which with stacking may need a count ("Dobro ×2"); or shown in the admin panel only. It doesn't block this task.
2. **Carry-over into the next round.** Answered by the owner on 2026-12-19: no carry-over. A Double is lost when its turn ends.
3. **Card text wording.** Only the wording of `double.ifMiss` and `double.limits` in step 3 needs proofreading, including the new "Dois Dobros juntos valem ×4."
