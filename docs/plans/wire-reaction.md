# Plan: wire-reaction

## Goal

When an attack hits a player who holds a defense, the countdown opens on every screen, and the host plays a defense or lets the attack through, also after zero. A Deflect asks where the attack goes, and each new target gets their own countdown.

## Scope

- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards), and its Deflect and Reverse rows.
- [screens.md](../scope/screens.md): Admin keyboard, Key hints, "Disabled, not hidden", Player leaves.
- [Owner decisions](owner-decisions.md) 15, 31, 97, 99, 110, 116, 119, 127 and 133.
- Design: `tv-attack`; `single-screen` ("Ataque esperando a defesa"); `host-panel` ("Ataque esperando a defesa", "Desvio: para quem vai o ataque").

## Files owned

- `src/screens/{single,admin,tv}/moments/reaction.tsx`, each with its `reaction.stories.tsx`
- `src/i18n/pt-BR/wire-reaction.ts`
- `src/fixtures/wire-reaction.ts`
- `src/components/TargetPicker/` (the number chip of a `redirect` row only, and its stories)

## Not included

- **Engine or animation changes**, or component changes beyond the chip above.
- **Card details on the Deflect pick.** This is this plan's choice, not a rule. `{ kind: "attack" }` opens `phase.attack.card`. In `target.tsx` that is the card shown, but here the card shown is Deflect, which has already left the hand, so the click would open the wrong card.
- **Playing the attack on the single screen** (`wire-card-play`). Here it starts from a sample state.

## Steps

Each step is one commit and passes the four checks. Each `reaction.tsx` handles the phases `reaction` (only with a `view.countdown`) and `choosingRedirectTarget`, with the hooks in inner components, as in `target.tsx`. Steps 3 and 4 start after `single-undo-everywhere` merges; steps 1 and 2 don't wait.

### 1. Fixture and TV

`src/fixtures/wire-reaction.ts` exports `reacting(setup, screenMode, now)`, which plays real actions through `reduce`, as `stealing` does. In turn order: Nina (to play) holds Block, Davi a face-down Deflect and Shield, Leo a face-down Reverse, Bia nothing, and Rui is out. `ReactionSetup` has:

- `path`: `"countdown"` (Nina blocks Davi), `"pick"` (Davi deflects), `"deflected"` (to Leo) or `"reversed"` (back to Davi).
- `hands?`: hands that replace the cast's, by player.
- `blocked?`: a player who already carries a waiting Block.
- `elapsedMs?`: how long ago the last step was played.
- `two?`: only Nina and Davi.
- `leaves?`: who leaves after the path.
- `pause?`: added last, keeping `lastAction`, as `useGame` does.
- `long?`: the longest names and phrase, from `ui-admin-moments-smaller`.

The TV moment:

- **Countdown:** `AttackCountdown` with `useNow()`, modelled on the TV's `afterMiss.tsx`, with no handlers and no `playable`.
- **Deflect pick:** `TargetPicker` with `layout="stage"`, `redirect`, `card="deflect"` and `chooser={attack.target}`. Like the TV's `target.tsx`, it has nothing to click and no `turnTimer`.

Check: the TV stories beside `tv-attack`.

### 2. Admin

It returns `null` while card details are open or a card waits, and binds no keys. `held` means any `heldByHost` reason.

- **Countdown:** `AdminCountdown`, which already draws `AdminMoment`, with `view.playable` and `locked={held}`. It dispatches `playDefense`, `letAttackThrough` and, from the attack card, `openCardDetails` with `{ kind: "attack" }`.
- **Deflect pick:** `AdminMoment` around `TargetPicker layout="admin" redirect`, with `pickable={view.targets}` and no `onPick` while `held`. Picking dispatches `chooseRedirectTarget`.
  - **Head:** "Desvio para quem?" and "{name} se defendeu: {card} vai para outro jogador". This step creates the translation file with these two texts; every other text exists.
  - **Ring:** none. The head starts at the left edge, with no gap. `TurnPaused` shows the stopped turn on the right, as drawn.
  - **Buttons:** `PickActions`, with Continuar under a manual pause. Cancelar dispatches one `undo`, and works only when `lastActionType` is `playDefense` and nothing is `held`; otherwise it is disabled, not hidden. It is the last button of the head.

Check: the admin stories beside `host-panel`, and the `Chain` story's steps in a real split game.

### 3. Single screen: the countdown

`SingleStage` with `inert={covered}`, and keys bound with `{ capture: true }` only when not `isCovered(view)`.

- **Stage:** `AttackCountdown` with `view.playable`. The attack card opens its details, and a defense opens its own through `onCardClick(attack.target, index)`.
- **Line:** `HostControls` with `tone="gold"` and `undoAction(view, dispatch)` from `src/screens/single/undoAction.tsx` as `lead`. Then comes one gold "Usar {card}" for each different face-up defense of the target, in hand order, and a neutral "Deixar passar" with Esc.
  - **Copies:** two copies of a defense share one button.
  - **No number keys or chips** (owner, 2026-12-20), though the design draws them. A defense missing from `view.playable` is disabled. Esc and Space stay.
  - **Three different defenses:** the buttons say only the card's name, at every width (`single-screen-control-line`).
- **Manual pause:** the choices are hidden and Continuar takes their place beside "Jogo pausado", as `target.tsx` does. Desfazer stays. Space resumes but never starts a pause.

Check: the single stories beside `single-screen`.

### 4. Single screen: the Deflect pick

A copy of `target.tsx` as `single-undo-everywhere` leaves it, with the same hint, paused line and place for Desfazer: last on the right, with the hint on the left. It differs in `redirect`, `chooseRedirectTarget`, no `onOpenCard`, no number keys, and its own hint, "Clique no jogador". `PlayerRow` in `TargetPicker` draws no number chip and no `aria-keyshortcuts` when `redirect`, so no hint shows a key that isn't bound. Cancelar and Esc follow the admin's rule.

Check: the pick's stories beside `Screens/Single/Target`.

## When something interrupts

- **A player leaves** (`playerLeaves.ts`). If it is the target, the sender or an earlier deflector, the step ends and the turn is back, or passes on if the turn player left. The attack card goes back to the turn player only when someone else was the target and left. Anyone else leaving changes nothing, unless a Deflect pick has no target left: then it falls back on the attacker.
- **Cancelar on the Deflect pick** reopens the countdown with the time it had when Deflect was played (`restore` in `src/storage/history.ts`). If that was zero, it stays at zero.

## Tests

No engine change, so no new engine tests or types. The stories' `play` functions check the wiring.

## Stories

Titles are `Screens/{Single,Admin,TV}/Reaction`. Single and admin:

- `Chain`: Nina blocks Davi, Davi deflects to Leo, and Leo reverses. The attack goes back to Davi, not Nina, and his Shield opens a third countdown. Letting it through blocks Davi.
- `LetThrough`: Davi is blocked and his defenses stay face up.
- `AtZero`: nothing moves on its own, and both answers still work.
- `Unplayable`: Davi holds Reverse and Nina already carries a Block, so Reverse is disabled and does nothing.
- `TwoCopies`: two Shields. Single shows one button; admin shows both cards.
- `ThreeDefenses`: on the single screen also at 1024 px, with nothing cut.
- `AttackDetails`: the attack card opens its details, and the moment's keys stop.
- `DeflectPick`: the attacker can't be picked, and Rui, who is out, can.
- `CancelDeflect`: one `undo`. The single story keeps the state from before `playDefense` and applies `restore`, so the countdown comes back at 3, not 5.
- `TargetLeft`: the moment is gone, the phase is `turn`, and Nina has Block back.
- `BystanderLeft`: Bia leaves during the pick, which stays with no working Cancelar.
- `FallsBack`: with two players, Deflect opens the attacker's countdown with no pick.
- `MenuHeld` and `Paused`, for both phases.
- Single only: digits send nothing in either phase.
- Admin only: Escape and digits send nothing, plus `Page1024x768`, `Page1440x900` and `Page960x600` with `long`, also for the paused Deflect pick, where Continuar sits beside Cancelar.

TV: `Countdown`, `Chained` and `DeflectPick`. None has buttons or names a face-down defense.

## Risks and questions

**For the owner to confirm:**

1. **Space on the single screen's countdown only resumes.** Decision 127 says this for card picks, and the admin has no Space there either (`admin-space-pause`). No rule covers this countdown.
2. **The Deflect pick has no clock**, so no ring. The scope is silent, and the engine runs none.
3. **The Deflect pick has a Cancelar**, as the other pickers do (decision 110).
4. **The Deflect card can't be clicked during its pick.** This departs from "Clicking any card opens a modal" (screens.md): the engine has no details for a card that already left the hand. Supporting it would be its own engine task.

**Design answered** (`inbox/dev/wire-reaction.md`, main 2657d00): `host-panel` now draws the pick with no ring, with Cancelar and with this subtitle. If the owner says no to 2 or 3, tell design to put it back.

**Accepted risks:**

- **Esc pressed twice on the Deflect pick** cancels the Deflect and then lets the attack through. `useShortcuts` ignores a held key, so it takes two presses, and one Desfazer reopens the countdown.
- **Time under the animation.** The redirect scenes cover the first 2 to 2.4 of the new target's 5 seconds ([anim-deflect-fallback](anim-deflect-fallback.md)). Check it in playtesting.

**Follow-ups for main:**

- Add `single-undo-everywhere` to this task's Depends on (steps 3 and 4).
- `AdminCountdown` (`C/AdminChoice/`) needs an `onResume`: paused, it has no Continuar. Until then `wire-game-menu` should list it among the moments with none.
- `ui-single-paused` should also own this file's paused lines, and depend on this task.
- The `Answering` story in `AdminScreen.stories.tsx` has no `countdown`, so its center stays empty, and its comment goes stale. Give it one or delete it.
