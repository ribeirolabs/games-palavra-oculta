# Plan: card-all-or-nothing

## Goal

A player who has scored this round, with more than half of the word still hidden, plays All or Nothing on their turn. A correct word guess later in that turn scores triple. A wrong one wipes the points they earned this round and counts as a wrong guess; they stay in if they have guesses left. If they guess when half or less of the word is still hidden, the guess counts as normal and the card is used up. If the turn ends with no guess, the card is gone.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), All or Nothing: "A correct word guess scores triple. A miss wipes the points you earned this round and counts as a wrong guess, but you stay in if you have guesses left." Limit: "Needs at least 1 point earned this round. Only while more than half of the word is hidden (fixed, not a setting)."
- [rules.md, Scoring](../scope/rules.md#scoring): a word is worth double the letters still hidden.
- `config.hiddenLimit` (0.5) and `hiddenAboveLimit` in `src/engine/word.ts` (exactly half is not "more than half").

## Files owned

From the roadmap: `src/engine/cards/all-or-nothing.ts`. Under the "Tests and stories" rule, also `src/engine/cards/all-or-nothing.test.ts`.

## Not included

- No change to guessing: `scoreGuess` and `countMiss` in `src/engine/actions/guessWord.ts` already call every card's `scoreGuess` and `guessMissed` hooks, and the miss already counts toward the limit and puts the player out when it is reached.
- No Toll or Double combination tests: `card-toll-combos` (wave 7).
- No screen: `wire-card-play`.

## Steps

### 1. The All or Nothing card

`src/engine/cards/all-or-nothing.ts` default-exports a `CardDefinition`: `id: "all-or-nothing"`, `type: "advantage"`, `timing: "turn"`, `needs: "nothing"`. A local `active(state, player)` finds the `all-or-nothing` effect `on` the player.

- `canPlay(state, player)`: there is a round, the player's `roundPoints >= 1`, `hiddenAboveLimit(round.word, round.revealed, config.hiddenLimit)`, and no `active` effect yet.
- `play(state, { player })`: add `{ id: state.nextId, card: "all-or-nothing", from: player, on: player, sinceRound: state.roundNumber, spent: false }`, `nextId + 1`.
- A local `stillAbove(state)`: `hiddenAboveLimit` on the round as it is when the guess is judged. `scoreGuess` runs before the guess reveals the word, so it reads the same hidden letters that set the points.
- `scoreGuess(state, player, points)`: with an `active` effect, remove it and return `points * 3` when `stillAbove`, `points` otherwise. No effect: unchanged.
- `guessMissed(state, player)`: with an `active` effect, remove it; when `stillAbove`, subtract the player's `roundPoints` from `score` and set `roundPoints` to 0. `countMiss` has already counted the miss and then checks the limit.
- `turnStart(state)`: drop every `all-or-nothing` effect, with `skip: false`. Only the turn player can have one (it is played on their own turn), and any turn starting means theirs ended: a pass, a missed letter, a declined pause or a leave. Second Chance keeps the turn, so no turn starts. Return the same state when there is none.
- `roundEnd(state)`: drop every `all-or-nothing` effect. Return the same state when there is none.

`all-or-nothing.test.ts` mocks `./index` so `getCard` and `allCards` return only the real All or Nothing. Actions run through the real `reduce`; `../getting` stays real (a guess's reveal earns nothing here, since `prizePosition` is `null` and the streak length isn't reached).

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: add the All or Nothing card`.

## State

No type changes. Adds an `ActiveEffect` with `card: "all-or-nothing"`; uses the `scoreGuess`, `guessMissed`, `turnStart` and `roundEnd` hooks and `Player.roundPoints`.

## Tests

Word "jabuticaba" (10 letters), ana to play holding `all-or-nothing`, `score: 30`, `roundPoints: 4`, J, B and C revealed (4 of 10, 6 hidden), `maxWrongGuesses: 2`. Actions use `now: 1000`, `seed: 1`.

- All or Nothing is registered: `type: "advantage"`, `timing: "turn"`, `needs: "nothing"`.
- A correct guess scores triple: play, `judgeGuess true` → 6 hidden × 2 × 3 = 36, ana `score: 66`, `roundPoints: 40`, round ends `guessed` by ana.
- A miss wipes the round's points and counts as a wrong guess: play, `judgeGuess false` → `score: 26`, `roundPoints: 0`, `wrongGuesses: 1`, not `out`, bruno's turn.
- A miss with no guesses left still wipes, and the player is out: `wrongGuesses: 1` → `score: 26`, `out`.
- It is used up by the guess: after the miss, no `all-or-nothing` effect; on her next turn a correct guess scores double the hidden letters, not triple.
- It needs at least 1 point this round: `roundPoints: 0` (score 30) → `canPlayCard` false, `playCard` → same state.
- It needs more than half of the word hidden: J, B, C and T revealed (5 of 10 hidden, exactly half) → refused; J, B and C (6 hidden) → accepted.
- A correct letter in the same turn keeps it: only J revealed (9 hidden); play, `callLetter T` → T scores 1 as usual, effect still on; `judgeGuess true` → 8 × 2 × 3 = 48.
- The limit is checked again when the guess is made: play with 6 hidden, `callLetter T` leaves 5, then `judgeGuess true` → 5 × 2 = 10 (not tripled), no `all-or-nothing` effect left.
- A miss once half or less is hidden wipes nothing: play, `callLetter T`, `judgeGuess false` → `roundPoints` 5 kept, `wrongGuesses: 1`, the effect gone.
- It ends with the turn: play, then `callLetter Z` (wrong) → bruno's turn, no `all-or-nothing` effect; on ana's next turn a correct guess is not tripled.
- It ends when the turn is passed: play, then `passTurn` at the timer's zero → no effect.
- Another player's Cut In guess doesn't use it: phase `cutInGuess { player: "bruno" }` on ana's turn with the effect on ana, `judgeGuess true` → bruno scores double the hidden letters, not triple.
- It ends with the round when unused: `closeRound` → no `all-or-nothing` effect.
- Only one at a time: with an `all-or-nothing` effect on ana, `canPlay` false.

## Risks and questions

- **Hook order with Double.** `allCards()` runs `all-or-nothing` before `double` (file order). Multiplying commutes, so the order doesn't change the result; `card-toll-combos` checks Toll after both.
- **Score below zero.** The wipe subtracts `roundPoints`, which is always part of `score`: nothing takes points away mid-round before a guess ends it. No clamp is added.

## Decisions for the owner

- Chosen: the effect ends with the player's turn. It covers a guess later in the same turn, after correct letters or a Second Chance, but doesn't carry to later turns or to a Cut In. Why: a bet made on one turn shouldn't wait across turns while the word fills in.
- Chosen: the "more than half of the word hidden" limit is checked when the card is played and again when the guess is made. Below it, the guess counts as normal (a hit isn't tripled, a miss wipes nothing) and the card is used up. Why: the limit holds "only while" more than half is hidden.
- A player can't have two All or Nothing effects at once. Why: a second triple on one guess (×9) isn't in the scope. (default, scope silent)
