# Plan: engine-card-choice

## Goal

After a card asks for a choice (X-Ray's position, Banned Letter's letter, the card Card Steal takes), the host's pick runs the card and the turn goes on. A pick the card refuses leaves the choice open, and an X-Ray that reveals the last hidden letters ends the round.

## Scope

- [cards.md, Hand rules](../scope/cards.md#hand-rules): cards are played "one at a time".
- [cards.md, Card list](../scope/cards.md#card-list): X-Ray "Choose a hidden position by its number", Banned Letter "Choose a letter nobody has called yet", Card Steal "Take one face-up card from another player".
- [rules.md, Round end](../scope/rules.md): the round ends when the word is complete.

## Files owned

From the roadmap: `src/engine/actions/chooseCard.ts`. Under the "Tests and stories" rule, also `src/engine/actions/chooseCard.test.ts` and `src/engine/actions/chooseCard.x-ray.test.ts`.

## Not included

- No card rules. What a valid position, letter or stolen card is lives in each card's `play`: `card-x-ray` (merged), `card-banned-letter` and `card-steal` (wave 5).
- No turn change after Banned Letter: it is played at the end of the turn, so `card-banned-letter`'s `play` passes the turn itself.
- No `chooseTarget`: `engine-choose-target`. Card Steal reaches `choosingSteal` through its own `play` after the attack lands.
- No pause check for the host's pause, the menu or the peek: `engine-pause-gate`.

## Steps

### 1. One handler for the three choices

`src/engine/actions/chooseCard.ts` default-exports `{ choosePosition, chooseLetter, chooseSteal } satisfies ActionHandlers`. Each calls one private helper `choose(state, kind, choice, meta)`:

- `choosePosition { position }` → kind `choosingPosition`, choice `{ kind: "position", position }`.
- `chooseLetter { letter }` → kind `choosingLetter`, choice `{ kind: "letter", letter }`.
- `chooseSteal { from, card }` → kind `choosingSteal`, choice `{ kind: "steal", from, card }`.

`choose`:

- Refused (state unchanged) when `state.phase.kind !== kind`, card details are open, or `getCard(play.card)` has no definition.
- `ready = { ...state, phase: { kind: "turn" } }`, then `next = definition.play(ready, play, meta, choice)`.
- `next === ready` means the card refused the choice (the contract X-Ray already follows: it returns its input). Return the original `state`, so the choosing phase stays open for another pick.
- Otherwise `const end = roundOver(next)` (`src/engine/round.ts`); return `end ? closeRound(next, end) : next`.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: resolve a card's position, letter or steal choice`.

### 2. X-Ray end to end

`src/engine/actions/chooseCard.x-ray.test.ts`, with no mocks: the real X-Ray through `reduce`. Only tests, so the four checks still pass.

Commit: `test: X-Ray through choosePosition`.

## State

No type changes. Uses phases `choosingPosition`, `choosingLetter`, `choosingSteal` (each `{ play: CardPlay }`), `CardChoice`, the three `ActionInput` types, `roundOver` and `closeRound`.

## Tests

`chooseCard.test.ts` mocks `../cards` with a mutable map from `vi.hoisted`. Fakes: `x-ray` whose `play` is a `vi.fn` that reveals the chosen position, refusing (returning its input) a revealed one; `banned-letter` and `card-steal` whose `play` is a `vi.fn` returning `{ ...state, nextId: state.nextId + 1 }`. States from `makeState()`, ana to play, `meta = { now: 500, seed: 9 }`.

- A chosen position reaches the card: phase `choosingPosition` with `{ player: "ana", card: "x-ray" }`, `choosePosition { position: 4 }` → `play` called with the play, `{ now: 500, seed: 9 }` and `{ kind: "position", position: 4 }`; phase `turn`.
- A chosen letter reaches the card: phase `choosingLetter`, `chooseLetter { letter: "K" }` → `play` gets `{ kind: "letter", letter: "K" }`; phase `turn`.
- A chosen steal reaches the card: phase `choosingSteal`, `chooseSteal { from: "bruno", card: "double" }` → `play` gets `{ kind: "steal", from: "bruno", card: "double" }`.
- The card runs with the phase already back to the turn: the state `play` receives has phase `turn`.
- A choice outside its own choosing phase is refused: `choosePosition` in `choosingLetter`, `chooseLetter` in `choosingSteal`, `chooseSteal` in `turn` → the same object, `play` not called.
- A choice the card refuses keeps the choice open: X-Ray on an already revealed position → the same object, phase still `choosingPosition`.
- Refused while card details are open → the same object.
- A card with no rules file is refused: `x-ray` removed from the fakes → the same object.
- A reveal of the last hidden letters closes the round as completed: every position but 4 revealed, `choosePosition { position: 4 }` → phase `roundEnd { end: { kind: "completed" } }`, a `roundEnded` event, `turnTimer` `null`.
- A reveal that leaves letters hidden doesn't end the round: → phase `turn`, no `roundEnded` event.

`chooseCard.x-ray.test.ts` (real cards, through `reduce`):

- X-Ray reveals the chosen position: word "pão de queijo", phase `choosingPosition` for ana, `choosePosition { position: 2 }` → positions 2 and 12 revealed, ana +2, phase `turn`.
- X-Ray can finish the word: every position but the two O's revealed, `choosePosition { position: 2 }` → phase `roundEnd` with `completed`, ana's points kept.
- A space is refused and the choice stays open: position 3 → the same object.

## Risks and questions

- **The refusal contract.** A card refuses a choice by returning the state it was given (`toBe`). `card-banned-letter` and `card-steal` must follow it, or a bad pick would spend the choice. X-Ray already does.
- **Merge order.** Rebase on `engine-player-status`: `roundOver` stops filtering on `status` there.
- **Card Steal's target.** The `steal` choice names `from`, and `chooseSteal` passes it through. Checking that `from` is the player the attack landed on is `card-steal`'s job.

## Decisions for the owner

- A choice the card refuses (a revealed position, a called letter, a face-down card) keeps the choosing step open instead of spending the card. Why: the card has already left the hand, and a misclick shouldn't lose it. (default, scope silent)
- Choices are refused while card details are open. Why: the same rule as `playDefense`; the modal pauses every timer. (default, scope silent)
