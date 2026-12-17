# Plan: card-extra-life

## Goal

A player still in the round plays Extra Life on their turn and can miss one more word guess before going out. The panels show the raised limit, and it goes back to the lobby setting when the round ends.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Extra Life: "Your limit of wrong word guesses goes up by 1 for this round." Limit: "Only while you are still in the round."
- [rules.md, Turns](../scope/rules.md#turns): the wrong-guess limit and going out.

## Files owned

From the roadmap: `src/engine/cards/extra-life.ts`. Under the "Tests and stories" rule, also `src/engine/cards/extra-life.test.ts`.

## Not included

- No change to the guess logic or the view: `countMiss` in `src/engine/actions/guessWord.ts` and the view's `maxWrongGuesses` already read every card's `maxWrongGuesses` hook through `maxWrongGuessesOf` (`src/engine/view.ts`).
- No out check of its own: `playCard` refuses any card from an out player, and an out player has no turn.
- No screen: `wire-card-play`.

## Steps

### 1. The Extra Life card

`src/engine/cards/extra-life.ts` default-exports a `CardDefinition`: `id: "extra-life"`, `type: "advantage"`, `timing: "turn"`, `needs: "nothing"`.

- `canPlay: (state) => state.round !== null`.
- `play(state, { player })`: add `{ id: state.nextId, card: "extra-life", from: player, on: player, sinceRound: state.roundNumber, spent: false }` to `effects`, and `nextId + 1`.
- `maxWrongGuesses(state, player, base)`: `base` plus the number of `extra-life` effects `on` the player.
- `roundEnd(state)`: drop every `extra-life` effect, so the next round uses the setting. `closeRound` runs it. Return the same state when there is none.

`extra-life.test.ts` mocks `./index` so `getCard` and `allCards` return only the real Extra Life. Actions run through the real `reduce`.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: add the Extra Life card`.

## State

No type changes. Adds an `ActiveEffect` with `card: "extra-life"`; uses the `maxWrongGuesses` and `roundEnd` hooks.

## Tests

`makeState()`, ana to play holding `extra-life`, `settings.maxWrongGuesses: 2`, word "jabuticaba". Actions use `now: 1000`, `seed: 1`.

- Extra Life is registered: `type: "advantage"`, `timing: "turn"`, `needs: "nothing"`.
- The limit goes up by 1: play → `maxWrongGuessesOf(state, "ana")` 3, `publicView` shows ana `maxWrongGuesses: 3` and bruno 2; the card leaves her hand.
- One more wrong guess keeps the player in: ana `wrongGuesses: 1`, play, `judgeGuess false` → `wrongGuesses: 2`, not `out`; a third miss on her next turn → `out`.
- Without it the same miss puts the player out: ana `wrongGuesses: 1`, no card, `judgeGuess false` → `out`.
- It lasts for this round only: after `closeRound`, no `extra-life` effect and `maxWrongGuessesOf` is 2.
- It is refused once the player is out: ana `out: true` → `canPlayCard(state, "ana", "extra-life")` false, `playCard` → same state.
- It is played on your own turn only: on ana's turn, `playCard { player: "bruno", card: "extra-life" }` → same state.
- It counts for a Cut In guess too: phase `cutInGuess { player: "bruno" }`, bruno with an Extra Life effect and `wrongGuesses: 1`, `judgeGuess false` → bruno not `out`.
- Two in one round add up (see Decisions): two `extra-life` effects on ana → limit 4.

## Risks and questions

- **Effects carry across rounds by default.** `newRound` keeps `effects`, so the `roundEnd` hook is what makes it last "for this round". If a round ever ends without `closeRound`, the effect would stay; every round end goes through it today.

## Decisions for the owner

- Two Extra Lives in one round add up (+2). Why: a player can hold only one copy, but can earn another in the same round from the prize position and play it too; each card reads "goes up by 1". (default, scope silent)
