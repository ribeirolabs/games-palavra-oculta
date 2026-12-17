# Plan: engine-pause-gate

## Goal

While the host's pause, the game menu or the word peek is on, nothing a player does goes through: letters, word guesses, cards, defenses, full-hand choices and shop choices are all refused until the host resumes. The host can still resume, pass the turn, end the game and use the menu, and timers still behave.

## Scope

- [rules.md, Turns](../scope/rules.md#turns): "While the host's pause, the game menu or the word peek is on, the game refuses letters, word guesses, cards, defenses and shop choices until the host resumes."
- [Roadmap, File structure](roadmap.md#file-structure-that-keeps-tasks-apart), Engine entry point: a refused action leaves the state unchanged and sets no `lastAction`.

## Files owned

From the roadmap: `src/engine/reduce.ts`, and the paused tests in `src/engine/actions/shopSkip.test.ts` and `src/engine/reaction.edge.test.ts`. Under the "Tests and stories" rule, also `src/engine/reduce.test.ts`.

Three existing tests dispatch a player action during the host's pause and expect it to go through, which this rule now refuses:

- `src/engine/actions/shopSkip.test.ts`: "a skip while paused starts the next player's time paused".
- `src/engine/reaction.edge.test.ts`: "a Reverse during the host's pause opens a full, paused countdown" and "an attack let through during the host's pause keeps the turn paused".

Step 1 says how each changes.

Merges before `engine-call-letter`, `engine-guess-word` and `shop-buy`.

## Not included

- No button or message saying why an action was refused: the screens hide the controls while paused.
- No gate on `cardDetails`, `reaction`, `afterMiss` or `incomingCard`. These are windows, and the actions that close them must go through.
- No change to the timers: `setPause` (`engine-host-pause`) already pauses and resumes them.

## Steps

### 1. Refuse player actions while the host holds the game

In `src/engine/reduce.ts`:

```ts
/** rules.md, Turns: what the host's pause, the menu and the peek refuse. */
const playerActions: ReadonlySet<Action["type"]> = new Set([
  "callLetter",
  "guessWord",
  "judgeGuess",
  "playCard",
  "chooseTarget",
  "choosePosition",
  "chooseLetter",
  "chooseSteal",
  "chooseRedirectTarget",
  "playDefense",
  "letAttackThrough",
  "declineAfterMiss",
  "resolveIncomingCard",
  "shopChoose",
  "shopBuy",
  "shopSkip",
] satisfies Action["type"][]);

/** Exported so screens lock player controls under the same reasons (ui-admin-turn-controls). */
export const heldByHost: readonly PauseReason[] = ["manual", "menu", "peek"];
```

In `reduceWith`, right after the `undo` check: when `playerActions.has(action.type)` and `state.pauseReasons` includes any of `heldByHost`, return `state`. The check sits in `reduceWith`, so every path goes through it: dispatches, `createGame`'s round start, `nextShopper`'s round start and `timerExpired`'s follow-up.

A shop timer's `onExpire` (`shopSkip`) is never refused in practice: under these three reasons the shop timer is stopped, so `timerExpired` returns before it reduces the follow-up.

Update the three tests that break:

- `shopSkip.test.ts`, "a skip while paused starts the next player's time paused": use the `cardDetails` reason instead of `manual`. A skip is still accepted with card details open, and the next player's time starts paused, so the test keeps its meaning.
- `reaction.edge.test.ts`, "a Reverse during the host's pause …": becomes "a defense waits for the host's pause to end". With `manual` set, `run(state, defend("reverse", 4000))` returns the same state. After `setPauseReason(…, "manual", false, …)`, the same defense is accepted.
- `reaction.edge.test.ts`, "an attack let through during the host's pause …": becomes "letting an attack through waits for the host's pause to end", the same way with `letAttackThrough`.

These run the real `playDefense` and `letAttackThrough` handlers through `reduceWith`, so they also check the gate end to end.

Check: the four commands pass.

Commit: `feat: refuse player actions while the host pauses the game`.

## State

No type changes. `reduce.ts` gains a private `playerActions` and an exported `heldByHost` (the locking reasons, for the screens), and `reduceWith` gains one early return.

## Tests

In `src/engine/reduce.test.ts`, each with `reduceWith` and fake handlers that set `roundNumber: 99`, from `makeState()`. The test builds one sample `Action` for each player action (`callLetter` A, `guessWord` "x", `judgeGuess` true, `playCard` ana double, `chooseTarget` bruno, `choosePosition` 0, `chooseLetter` B, `chooseSteal` bruno double, `chooseRedirectTarget` carla, `playDefense` shield, `letAttackThrough`, `declineAfterMiss`, `resolveIncomingCard` 1 "new", `shopChoose` common, `shopBuy`, `shopSkip`). It writes its own list, not an import of `playerActions`, so the test states the rule.

- The host's pause refuses every player action: for each reason in `manual`, `menu`, `peek` and each sample action → `toBe(state)`, the handler not called, `lastAction` still `null`.
- Two host reasons at once still refuse: `["manual", "peek"]` with `callLetter` → refused.
- Player actions go through with card details open: `["cardDetails"]` → each sample action is accepted (`roundNumber` 99).
- Player actions go through during the defense countdown and the pause after a miss: `["reaction"]` and `["afterMiss"]` → accepted.
- Player actions go through when nothing is paused: `[]` → accepted.
- The host can always resume: `["manual"]`, `setPause { reason: "manual", paused: false }` → accepted.
- The host still acts while paused: `["menu"]`, then `passTurn`, `endGame`, `nextRound`, `playerLeaves`, `playerJoins`, `setScreenMode` and `closeCardDetails` → each accepted.
- The locking reasons are the host's three: `heldByHost` equals `["manual", "menu", "peek"]`.
- A timer tick still runs while paused: `["peek"]`, `timerExpired` → the handler is called.
- Undo is untouched: `["manual"]`, `undo` → same state, as before.
- Resuming lets play go on: `["manual"]`, `callLetter` refused; after `setPause` off with the real `setPause` handler (merged with the fake `callLetter` map), `callLetter` is accepted.

In the two changed test files (see Step 1):

- A skip with card details open starts the next player's time paused (`shopSkip.test.ts`).
- A defense waits for the host's pause to end, and so does letting an attack through (`reaction.edge.test.ts`, real handlers).

## Risks and questions

- **The list must follow new actions.** A player action added later (a new card step) must join `playerActions`. Typing the list with `satisfies Action["type"][]` catches a renamed action, not a new one. Each later plan that adds an action should say which side it is on.
- **`incomingCard`** (from `engine-choice-types`) must never join `heldByHost`: `resolveIncomingCard` is how that pause ends.
- **Tests in other files.** The three changed tests belong to merged tasks. Their new versions keep each test's purpose, but their reviewers didn't write them.

## Decisions for the owner

- `judgeGuess` is refused while paused, like `guessWord`. Why: the roadmap row lists it, and rules.md refuses "word guesses", whoever marks them.
- `resolveIncomingCard` and `shopSkip` are refused while paused. Why: rules.md refuses "cards … and shop choices", and both are a player's choice. The shop timer can't run out during these pauses, so nothing waits on them.
- Host actions (`passTurn`, `endGame`, `nextRound`, `playerLeaves`, `playerJoins`, `setScreenMode`, closing card details) still go through. Opening card details isn't in the gate's list either, but its own handler decides, so the gate's tests don't sample it. Why: rules.md names only player moves, and the menu that sets the `menu` reason is where the host removes or adds players and ends the game.
- This task edits one test in `src/engine/actions/shopSkip.test.ts` and two in `src/engine/reaction.edge.test.ts` (listed in the roadmap row). Why: they assert the old behavior, and the gate can't merge with them failing.
