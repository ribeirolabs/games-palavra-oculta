# Plan: engine-pass-turn

## Goal

When the turn timer reaches zero, or a player who can't call letters any more chooses not to guess, the host passes the turn. The next player gets it with a fresh timer, the passer's streak goes back to 0, and no wrong letter is counted.

## Scope

- [rules.md, Turns](../scope/rules.md#turns): "When the turn timer reaches zero, nothing happens by itself: the host passes the turn. That resets the streak but doesn't count as a wrong letter." A player at the wrong-letter limit "can also pass their turn instead of guessing".
- [rules.md, Streaks](../scope/rules.md#streaks): "Passing the turn resets it to 0."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): while a full-hand choice waits, "nothing else happens".

## Files owned

From the roadmap: `src/engine/actions/passTurn.ts`. Under the "Tests and stories" rule, also `src/engine/actions/passTurn.test.ts`.

## Not included

- No turn logic: `passTheTurn` in `src/engine/turn.ts` (merged) finds the next player, resets the streak and starts the timer.
- No pass from the pause after a miss: `declineAfterMiss` (`engine-after-miss-window`) does that.
- No pause rule: `engine-pause-gate` lets `passTurn` through while paused, so the host can pass during a pause.
- No button: the screens show Pass from the timer and the player's counters.

## Steps

### 1. The action

In `src/engine/actions/passTurn.ts`, default export `{ passTurn } satisfies ActionHandlers`. The handler takes `{ now }`:

- Refused (return the state given) when `phase.kind !== "turn"`, `turn` is `null`, or a card waits for a full-hand choice (`pendingCards.length > 0`).
- Refused unless one of the two cases in rules.md holds (see Decisions):
  - the turn timer is at zero: `turnTimer === null || timeLeft(turnTimer, now) === 0` (`timeLeft` from `src/engine/timer.ts`), or
  - the turn player is at the wrong-letter limit: `settings.maxWrongLetters !== null && player.wrongLetters >= settings.maxWrongLetters`.
- Otherwise `passTheTurn(state, now)`.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: let the host pass the turn`.

## State

No type changes. Used as they are: the `passTurn` member of `ActionInput`, `TurnState`, `Player.wrongLetters`, `Settings.maxWrongLetters`, `timeLeft` and `passTheTurn`.

## Tests

In `src/engine/actions/passTurn.test.ts`, through the real `reduce`. States from `makeState`: ana's turn, with a turn timer started at `now: 0` for 60 s (`endsAt: 60000`). `../cards` is mocked with no cards.

- Passing at zero gives the turn to the next player: `now: 60000` → bruno's turn, a new turn timer for bruno.
- Passing resets the streak: ana streak 2 → 0.
- Passing doesn't count a wrong letter: ana `wrongLetters` 1 → still 1, `called` unchanged.
- Passing doesn't count a wrong guess: ana `wrongGuesses` 0 → still 0.
- A paused timer at zero can be passed: turn timer paused with `remainingMs: 0`, `pauseReasons: ["manual"]` → bruno's turn, his timer starts paused.
- A letter-limited player can pass before zero: `maxWrongLetters: 2`, ana `wrongLetters` 2, `now: 10000` → bruno's turn.
- No pass while time is left: `now: 10000`, ana not limited → same object.
- Players who are out are passed over: bruno out → carla's turn.
- No pass outside a turn: phase `afterMiss`, `roundEnd`, `choosingTarget` → same object.
- The game waits for a full-hand choice: one `pendingCards` entry, `now: 60000` → same object.

## Risks and questions

- **"Can pass" on screen.** `HostView` has no field for it, so screens compare the timer and `wrongLetters` themselves, close to running a rule. If that grows, a `canPass` field in `engine-public-view` is a small type task.
- **Clock edge.** The screens show Pass from their own clock; the action's `now` comes from the same tab, so a press at zero is accepted.

## Decisions for the owner

- The host can pass only when the turn timer is at zero or the player is at the wrong-letter limit; any other time the press is refused. Why: rules.md describes passing only in those two cases, and a player with time left must call a letter or guess. A host who wants to pass anyway waits for zero, or uses Undo to fix a mistake.
