# Plan: engine-display-details

## Goal

The engine records two details the screens need but can't work out on their own. The round-end phase lists the positions the round's end turned over, so `ui-round-end-raised` can keep those tiles raised. Each defense event names the hand slot the defense was played from, so `fix-reverse-order` can put it back where the countdown drew it. Players see nothing until those tasks use the details.

## Scope

- Roadmap row `engine-display-details`.
- [Owner decision 81](owner-decisions.md): the round-end screen keeps a guess's letters raised with their "+2".
- [Owner decision 85](owner-decisions.md): "Ninguém acertou" keeps its turned letters raised, with no "+2".
- Design `animations/index.html`, groups Rodada (`rd_acerto`, `rd_ninguem`, `rd_completa`) and Ataque (the duel copy of the target's hand).
- AGENTS.md: the TV never leaks. A list of positions and a hand slot don't leak anything. The word is shown in full at a round end anyway, and the defense is named in its own event.

## Files owned

From the roadmap: `src/engine/types.ts`, `src/engine/round.ts`, `src/engine/actions/playDefense.ts` and their tests (`round.test.ts`, `playDefense.test.ts`), and the tests that compare these events or phases whole: `src/engine/cards/shield.test.ts`, `shield.edge.test.ts`, `capture.test.ts`, `deflect.test.ts`, `all-or-nothing.test.ts`, `all-or-nothing.edge.test.ts`, `extra-life.edge.test.ts`, and `src/engine/actions/guessWord.test.ts`, `guessWord.edge.test.ts`, `playerLeaves.test.ts`.

`playerLeaves.test.ts:205`, `extra-life.edge.test.ts:156` and `all-or-nothing.edge.test.ts:253` each check a "nobody" round-end phase with `toEqual`. Each gets a one-line fix: add `revealed: expect.any(Array)` to the expected phase.

## Not included

- **No `revealed` on a completed word.** The field is left out, not set to `[]`, so the `callLetter`, `chooseCard` and X-Ray tests stay as they are. Nothing turns over at that round end anyway.
- **No change to `view.ts`.** `publicView` passes `state.phase` through as it is, and it returns attack events unchanged.
- **No screen or animation changes.** Those belong to `ui-round-end-raised` and `fix-reverse-order`.
- **No `index` on `attackHit`.** No card was played from a hand.

## State

In `src/engine/types.ts`:

- `Phase`, the `roundEnd` variant: `{ kind: "roundEnd"; end: RoundEnd; revealed?: number[] }`. Doc comment: "The positions the round's end turned over, as in the `roundEnded` event. Set after a guess and on "nobody", missing after a completed word."
- `GameEvent`: `attackDefended` and `attackRedirected` each gain `index?: number`. Doc comment: "The defense's slot in the target's hand before it was played, as the countdown drew it."

`PublicGameEvent` and `PublicView` need no change.

## Steps

### 1. `revealed` on the round-end phase

- `types.ts`: add the field.
- `round.ts`, `closeRound`: compute `const revealed = hidden ?? hiddenPositions(state.round.word, state.round.revealed)` once. Use it for the event. Set the phase to `{ kind: "roundEnd", end }` when `end.kind === "completed"`, and to `{ kind: "roundEnd", end, revealed }` otherwise. Every caller (`callLetter`, `guessWord`, `chooseCard`, `playerLeaves`) goes through `closeRound`, so none of them change.
- Fix the tests that compare a guessed or "nobody" phase whole by adding `revealed: expect.any(Array)` to the expected value. The rule tests below check the actual positions.
  - `round.test.ts:79` (`it.each(ends)`): change to `toMatchObject({ kind: "roundEnd", end })`. The new tests cover the field for each end.
  - `round.test.ts:327`.
  - `guessWord.test.ts:91`. Its `:112`, `:287` and `:336` get the exact lists instead (see Tests).
  - `guessWord.edge.test.ts:80`, `:159`, `:283`, `:450`, `:486`, `:526`.
  - `all-or-nothing.test.ts:81`.
  - `playerLeaves.test.ts:205`, `extra-life.edge.test.ts:156`, `all-or-nothing.edge.test.ts:253`.
- Add the new `round.test.ts` tests, and tighten the three `guessWord.test.ts` tests.

**Check:** `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 2. Hand `index` on defense events

- `types.ts`: add the two fields.
- `playDefense.ts`: add `index` to the event it builds. The value is the `index` it already finds with `findIndex` and uses to remove the card.
- Fix the tests that compare the whole event with `toEqual` by adding the slot the test's hand gives:
  - `playDefense.test.ts:120`: `index: 0`.
  - `shield.test.ts:99`: `index: 0`.
  - `shield.edge.test.ts:62`, `capture.test.ts:91`, `deflect.test.ts:126`: the slot from each test's hand. Use `expect.any(Number)` only where a shared helper runs over different hands.
- Add the new `playDefense.test.ts` tests.

**Check:** the four commands.

## Tests

`round.test.ts` (the `closeRound` describe):

- **"a guessed round's end screen keeps the positions the guess turned over":** `withRevealed([9, 0, 5, 2, 12])` and `guessed`. The phase equals `{ kind: "roundEnd", end: guessed, revealed: [1, 4, 7, 8, 10, 11] }`, the same list as the `roundEnded` event.
- **"a guess's own list of turned positions is what the end screen keeps":** `closeRound(state, guessed, [4, 5])`. The phase's `revealed` is `[4, 5]`, as is the event's. This is the path `guessWord` takes after adding the guessed letters to `round.revealed`.
- **"when nobody guesses, the end screen keeps every letter the end turned over":** the "guarda-chuva" state with everyone out and `[1, 8]` revealed, end `nobody`. The phase's `revealed` is `[0, 2, 3, 4, 5, 7, 9, 10, 11]`, with the hyphen left out.
- **"a completed word's end screen has nothing to keep raised":** `withRevealed(allLetters)` and `completed`. The phase equals `{ kind: "roundEnd", end: { kind: "completed" } }` and has no `revealed` key (`"revealed" in phase` is false).
- **"the public view passes the end screen's revealed positions through unchanged":** `closeRound(withRevealed([0, 1, 2]), guessed)`. `publicView(next).phase` equals `next.phase`, including `revealed: [4, 5, 7, 8, 9, 10, 11, 12]`.

`guessWord.test.ts`: three existing tests get the exact list in their expected phase instead of new tests. Each starts from `turn()`, "jabuticaba" with `jbc` (`[0, 2, 6, 8]`) revealed.

- **"a correct guess ends the round with its guesser"** (`:112`): `judge(true)`. The phase equals `{ kind: "roundEnd", end, revealed: [1, 3, 4, 5, 7, 9] }`.
- **"the last player out ends the round with nobody"** (`:287`): `othersOut`, then `judge(false)`. The phase equals `{ kind: "roundEnd", end: { kind: "nobody" }, revealed: [1, 3, 4, 5, 7, 9] }`.
- **"a correct Cut In guess wins the round for the guesser"** (`:336`): `cutIn()`, then `judge(true)`. The phase equals `{ kind: "roundEnd", end: { kind: "guessed", by: "bruno" }, revealed: [1, 3, 4, 5, 7, 9] }`.

`playDefense.test.ts`:

- **"a Shield's event names the slot it was played from":** bruno holds `[double, x-ray, shield]`, and he plays Shield. `attackDefended` has `index: 2`, and his hand is `[double, x-ray]`.
- **"a Deflect's event names the slot it was played from":** bruno holds `brunoHand` (`[shield, deflect]`), and he plays Deflect. `attackRedirected` has `index: 1`.
- **"a Reverse and the attacker's answer each name their own hand's slot":** ana holds `[double, capture]` and bruno `[reverse]`. Bruno plays Reverse, and `attackRedirected` has `index: 0`. Then ana plays Capture, and `attackDefended` has `index: 1`.

## Risks and questions

- **Decided: row ownership.** The owner approved the row change. This task owns the three "nobody" tests listed under Files owned, and no longer owns `AN/anim-attack-defend.stories.tsx`, whose hand-built `attackDefended` still compiles because `index` is optional.
- **`card-double` runs in wave 6 and is still unwritten.** If its tests compare a guessed round-end phase with `toEqual`, they fail after this task merges. Its plan should use `toMatchObject` for round-end phases.
- **Optional fields.** Saved games and hand-built story events stay valid. The cost is that `ui-round-end-raised` and `fix-reverse-order` have to handle a missing value: a flat word, or the used card placed at the end of the hand as today.
- **Same name, opposite meanings.** The phase's `revealed` means the same as the `roundEnded` event's `revealed`, the positions the end turned over. It is the opposite of `round.revealed`, the positions already shown. The doc comment says so. The roadmap's name is kept.

No scope questions: decisions 81 and 85 and the roadmap row answer everything this task needs.
