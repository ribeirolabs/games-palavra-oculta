# Plan: engine-mode-switch

## Goal

The host can move a game between one screen and notebook plus TV at any moment, and nothing else about the game changes: same word, scores, hands, timers and turn.

## Scope

- [screens.md, Screens](../scope/screens.md#screens): "**Mode switch:** the host can change between single screen and split during a game."
- [screens.md, Corrections during a game](../scope/screens.md#corrections-during-a-game): "in both setups".

## Files owned

From the roadmap: `src/engine/actions/setScreenMode.ts`. Under the roadmap's "Tests and stories" rule, also `src/engine/actions/setScreenMode.test.ts`.

## Not included

- The menu item and opening the TV window: `wire-game-menu`, `tv-connection`.
- Which screen the tab shows after the switch: `src/App.tsx` (`scaffold-app`) already picks it from `settings.screenMode`.
- Clearing a single-screen-only pause such as `peek` when moving to split (see Risks).
- Converting a guess in progress between typed and host-marked: the phase is the same in both modes, and the screen shows its own input.

## Steps

### 1. The `setScreenMode` handler

- In `src/engine/actions/setScreenMode.ts`, default-export `{ setScreenMode }` as `ActionHandlers`. It returns the state unchanged when `mode` is already `settings.screenMode`, and otherwise `{ ...state, settings: { ...state.settings, screenMode: mode } }`.
- It works in every phase, including the lobby, where it does the same as `updateSettings { screenMode }`. A phase check would add a rule the scope doesn't ask for.
- Write `src/engine/actions/setScreenMode.test.ts` with a local mid-game state.
- Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

No type changes. Uses `ActionInput` `{ type: 'setScreenMode'; mode: ScreenMode }` and `Settings.screenMode`.

## Tests

In `src/engine/actions/setScreenMode.test.ts`, each named after its rule. Actions carry `now: 0, seed: 0`. The base state is mid-turn in single mode: a word half revealed, scores, hands with a face-down defense, a Curse effect, a pending card, the turn timer paused with reason `menu`, and card details open.

- Switching to split changes only the mode: the result equals the base state with `settings.screenMode: 'split'`.
- Switching to single changes only the mode: the same base in split → equal except `'single'`.
- Switching to the current mode changes nothing → the same state.
- Switching during a defense countdown keeps it: phase `reaction` with `countdown` running → phase, attack and `countdown` unchanged, mode changed.
- Switching keeps the timers as they are: a running turn timer keeps `endsAt` and `remainingMs`, and a paused one stays paused with its reasons.
- Switching in the lobby sets the mode → `settings.screenMode` changed, players unchanged.

## Stories

None. This task has no component.

## Risks and questions

- **A `peek` pause left in split mode.** "See the word" is a single-screen moment. If the mode switched while `peek` was in `pauseReasons`, split mode would have no moment to clear it and the turn timer would stay paused. Both live in the Partida menu, so the host can't do both at once, but `wire-game-menu` should check that `peek` is cleared before it offers the switch. The roadmap's Done when ("only the mode changes") keeps this out of the engine.
- **Local screen state is lost.** After the switch, `App.tsx` swaps `SingleScreen` for `AdminScreen` or back, so an open panel or a half-typed guess is dropped. The game state is safe.
