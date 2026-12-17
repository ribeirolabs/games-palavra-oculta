# Plan: card-curse

## Goal

A player plays Curse on another player. The target's next correct letter scores nothing and lifts the curse, but still counts for their streak and the prize card. Wrong letters, word guesses and X-Ray leave the curse on, and it lasts into the next round. Their panel shows the Curse mark while it is on.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Curse: "The target's next correct letter earns no points, and that lifts the curse. That letter still counts for streaks and the prize position. Wrong letters keep them cursed. Word guesses score as normal." Limit: "Lasts until a correct letter, even into the next round".
- [cards.md, Card list](../scope/cards.md#card-list), X-Ray: "A cursed player still scores the X-Ray points, and the curse stays".
- Owner decisions 20 and 29 in [owner-decisions.md](owner-decisions.md).

## Files owned

From the roadmap: `src/engine/cards/curse.ts`. Under the "Tests and stories" rule, also `src/engine/cards/curse.test.ts`.

## Not included

- No target step or defense window: `chooseTarget`, `startAttack`.
- No streak or prize code: `callLetter` adds to the streak and hands the reveal to getting whatever the points are.
- No Double interaction: `card-double` (wave 6) tests "a cursed letter staying at 0".
- No screen: `wire-card-target`.

## Steps

### 1. The Curse card

`src/engine/cards/curse.ts` default-exports a `CardDefinition`: `id: "curse"`, `type: "attack"`, `timing: "turn"`, `needs: "target"`.

- `canPlay`: `true`. Anyone else can be cursed, out players included, so there is always a target.
- No `canTarget`.
- `play(state, play, meta, choice)`: with `choice.kind === "target"`, add `{ id: state.nextId, card: "curse", from: play.player, on: choice.target, sinceRound: state.roundNumber, spent: false }` and raise `nextId`. Otherwise return `state`.
- `scoreLetter(state, player, points)`: when `points > 0` and a Curse effect is on `player`, remove the first one and return `points: 0`. `callLetter` calls the hook with `0` for a wrong letter, so a miss keeps the curse.
- `mark(state, player)`: `"cursed"` while a Curse effect is on them.

No `scoreGuess`: word guesses score as normal and keep the curse. X-Ray never calls `scoreLetter`, so it keeps the curse and its points. `newRound` keeps `effects`, so the curse carries over.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`. Commit: `feat: add the Curse card`.

## State

No type changes. One `ActiveEffect` per Curse, removed by the correct letter it cancels.

## Tests

`curse.test.ts`. `makeState()` with ana, bruno and carla, word "pão de queijo" (A once, E twice, O twice), `turnTimer: null`. `cursed()` = the state after ana `playCard curse` and `chooseTarget bruno` (no defense), then `passTurn` so bruno plays. Actions run through `reduce`.

- Curse is registered: `getCard("curse")` has `type: "attack"`, `timing: "turn"`, `needs: "target"`.
- Curse lands on the target: `cursed()` → one effect `{ card: "curse", from: "ana", on: "bruno" }`.
- The view marks the player cursed: `publicView(cursed())` → bruno `cursed: true`, ana and carla `false`.
- The next correct letter scores nothing: bruno `callLetter E` → `score` and `roundPoints` unchanged, both E positions revealed.
- That letter lifts the curse: → no Curse effect, `cursed: false` in the view.
- The letter after scores as normal: then `callLetter O` → +2.
- The cursed letter still counts for the streak: bruno `callLetter E` → `streak` 1.
- The cursed letter still earns the prize card: `prizePosition` on a Q position, bruno `callLetter Q` → a `cardEarned` event with `source: "prize"`, 0 points.
- Wrong letters keep the curse: bruno `callLetter Z` → the effect stays, `wrongLetters` 1.
- A word guess scores as normal and keeps the curse: bruno `judgeGuess { correct: true }` → full word points, the effect still there at round end.
- The curse carries into the next round: from that round end, `nextRound` → the effect is still on bruno; his first correct letter there scores 0.
- X-Ray keeps the curse and scores: bruno plays `x-ray` and chooses an E position → +2, the effect stays.
- A curse on an out player waits for the next round: carla `out: true`, ana curses carla → the effect stays through the round.
- Shield cancels a curse: bruno holds a face-down `shield` and plays it → no effect.
- Two curses need two correct letters: two Curse effects on bruno → `callLetter E` scores 0 and leaves one, `callLetter O` scores 0 and leaves none.
- Curse only touches its target: ana `callLetter E` while bruno is cursed → ana +2, bruno's curse stays.

## Risks and questions

- **Hook order with Double.** `scoreLetter` hooks run in `allCards()` order (the files' glob order, so `curse` before `double`). Double then sees 0 for a cursed letter, the same number a wrong letter gets. `card-double` must tell them apart (the scope says a wrong letter uses Double up too, so both cases use it up). Noted for that plan.
- **Merge order.** Uses the real `x-ray`, `shield`, `getting-prize` and `nextRound`, all merged.

## Decisions for the owner

- A second Curse on a cursed player stacks: each Curse cancels one correct letter. Why: each card is its own effect, and refusing the target would also stop a Curse being deflected onto them. (default, scope silent)
- A correct word guess doesn't lift the curse, so it carries into the next round. Why: the curse waits for "a correct letter", and word guesses "score as normal". (default, follows the scope's wording)
