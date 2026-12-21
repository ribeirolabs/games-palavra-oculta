# Plan: engine-card-play-time

## Goal

Nothing visible yet. The engine records when a pick's cancel window starts, and every screen gets the same draining 5 s window as `view.cancelWindow`, which `card-cancel-window` draws.

## Scope

- Roadmap row `engine-card-play-time`, split out of `card-cancel-window`. **Depends on** `engine-bet-view`, which merges first. This task rebases on it, because both change `src/engine/types.ts`, `view.ts` and `view.test.ts`.
- [later.md, Cancel window](../scope/later.md) and [cards.md, Choosing a target](../scope/cards.md).
- [Owner decisions](owner-decisions.md):
  - 195: 5 s, on the turn timer.
  - 196: disabled afterwards, and Desfazer stays free.
  - 199: no window for Pressure.
  - 200: a fresh 5 s for the steal pick after a countdown.
  - 201: the window closes at zero.
  - Also 110, 122 and 167.
  - 202: a redirected Card Steal pick also gets a fresh 5 s.
  - 203: Deflect's pick has no window, like Pressure.

## Files owned

- `src/engine/types.ts`: `TurnState.cancelFromMs` and `PublicView.cancelWindow`
- `src/engine/config.ts`: `cancelWindowSeconds: 5`
- `src/engine/actions/playCard.ts`, `src/engine/reaction.ts` (`landAttack` only) and `src/engine/view.ts` (one field)
- `src/engine/cancelWindow.ts` and `cancelWindow.test.ts` (new)
- `docs/scope/cards.md` ("Choosing a target") and `docs/scope/later.md` ("Cancel window")

## Not included

- No screen changes.
- Undo and `canUndo` don't change, and the engine refuses nothing new.

## State

**`TurnState.cancelFromMs?: number | null`** is the turn time left when the open pick's window started.

- `null` means the pick has no window. When it is missing, no window has started yet, or the save is older.
- A new turn drops it, because `startTurnFrom` writes `{ player }`. With no turn timer it is `null`.
- `playCard` records `timeLeft(turnTimer, now)` when it opens a pick. For an `anyTurn` card (Pressure) it records `null`.
- `landAttack` acts when the card's `play` opens a pick (Card Steal):
  - from `choosingTarget`, it keeps the value, so the play's window carries on;
  - from any other phase (a countdown or a redirect), it records the turn time left after the timer resumes. That is a fresh 5 s, whoever the thief is.

**`PublicView.cancelWindow: PublicTimer | null`** is computed by `cancelWindow(state)` and set in `view.ts`. The host view inherits it.

- It is `null` outside the four picks, so always for Deflect's pick. It is also `null` without a turn timer, or when the value is `null` or missing.
- Otherwise, with `W = 5000` and `C = max(0, cancelFromMs − W)`:
  - `endsAt` is the turn timer's `endsAt − C`, or `null` while the turn timer is stopped;
  - `remainingMs` is the turn timer's `remainingMs − C`, clamped to 0..W;
  - `durationMs` is W.
- So it drains, stops and resumes with the turn clock, and has the same `endsAt` in every tab.
- When `C` is 0, it closes when the turn timer reaches zero.
- It is only a time, so it leaks nothing.

## Steps

Run the four checks after each step.

1. **Scope.**
   - In `cards.md`, after "Cancelar works like an undo…", add: "Cancelar works only for the first 5 seconds after the play, counted on the turn timer. They stop when the timer stops and end when it reaches zero. After that the pick must be finished, though the host's undo still works. Pressure and Deflect's pick stop the turn timer, so they have no such limit. A Card Steal pick after a defense countdown, redirected or not, starts a new 5 seconds (owner decisions 195–203)."
   - In `later.md`, drop the "Cancel window" entry.
   - Check: `pnpm format:check`.
2. **Recording.** Add the field, the `playCard` line and the `landAttack` change. Check: `pnpm test:run`. These tests assert only `cancelFromMs`:
   - Block played with 42.3 s left records 42300 and opens `choosingTarget`. X-Ray, Banned Letter and Card Steal record it the same way.
   - A second pick card later in the turn replaces the value. A card that needs nothing leaves it.
   - Pressure played on another player's turn records `null`. With no turn timer, the value is `null`.
   - Card Steal with no defense: `choosingSteal` keeps the play's value.
   - After a countdown and `letAttackThrough`, after a Reverse that makes the target the thief, and after Deflect's landing: the turn time left at the landing.
   - Card Steal, a Reverse, then a second Reverse that lands on the caster: the turn time left at that landing.
   - `passTurn` after a pick: the next turn has no value.
   - A play refused under a manual pause changes nothing.
3. **The view.** Add the config value, `cancelWindow.ts`, the `PublicView` field and the `view.ts` line. Check: `pnpm typecheck && pnpm test:run`. Each test starts with 60 s on the turn timer:
   - Right after the play: 5000, running. After 3 s: 2000, with the same `endsAt` at any `now`.
   - Card Steal with no defense, 2 s after the play: 3000. After a countdown: 5000.
   - A manual pause 1 s in holds 4000 with `endsAt` null, and the window drains from 4000 after the resume. Card details, an incoming card, the menu and the word peek stop it too.
   - After 6 s: 0, and a pause and resume don't reopen it.
   - A play with 3 s left reaches 0 at the turn timer's zero.
   - Another player leaves mid-window: nothing changes. The picking player leaves: the pick closes and the window is `null`.
   - The round ends mid-pick: `null`, and the next round's turn has no value.
   - `null` for an older save, a `null` value, Pressure's pick, Deflect's pick and no pick.

## Risks

- The `landAttack` change also applies to any later card whose landing opens a pick. That is intended.
