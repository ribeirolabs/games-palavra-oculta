# Plan: wire-card-steal

## Goal

When Card Steal gets through, the TV shows the robbed player's hand next to Card Steal, and the host picks the card to take: by click or by its number key, on the single screen and in the admin center. Cards the thief already holds ("Nina já tem") can't be picked, and neither can face-down cards ("Virada").

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Card Steal: "Take one face-up card from another player, as long as you don't already have it. Face-down defenses can't be stolen until they are revealed."
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): an attack turns the target's defenses face up, the TV list is for viewing only, and the host picks in the admin. Nobody, the host included, learns which defense a face-down card is.
- [cards.md, Hand rules](../scope/cards.md#hand-rules): "A player can't hold two copies of the same card."
- [screens.md, Corrections during a game](../scope/screens.md#corrections-during-a-game): Undo fixes mistakes.
- Owner decisions 15 (pauses refuse player moves), 41 (the turn timer runs while picking a target), 55 and 72 (the picker's look, built by `ui-steal-picker`) in [owner-decisions.md](owner-decisions.md).
- Roadmap note 3 under Critical path: `wire-card-play` checks Card Steal from a sample state, so this task can't wait for the Cartas panel either.

## Files owned

From the roadmap: `src/screens/single/moments/steal.tsx`, `src/screens/admin/moments/steal.tsx`, `src/screens/tv/moments/steal.tsx`. Under the "Tests and stories" rule, also `src/screens/single/moments/steal.stories.tsx`.

There are no new translations: every string comes from `ui-steal-picker` and `ui-host-controls`.

## Not included

- **Playing Card Steal.** The Cartas panel is `wire-card-play` (single), and the target step is `wire-card-target`.
- **Jogar for choice cards in the split-mode admin:** a separate roadmap row.
- **Card details from the picker.** The picker's cards don't open the modal; `wire-card-details` covers only hand, waiting and attack cards.
- **The steal animation.** The `cardEarned` event (`source: "steal"`) is played by `anim-earn-card`.
- **Pausing from the admin center.** The admin's pause lives in `AdminTurn` (the turn moment) and in `wire-admin-shortcuts`.
- **Feedback when the engine refuses a pick.** The UI adds none (see the first decision below).

## Steps

### 1. Single screen

`src/screens/single/moments/steal.tsx` is split the way `afterMiss.tsx` is. The default `Moment` returns `null` unless `view.phase.kind === "choosingSteal"`, then renders an inner component, so no hook runs after an early return.

- `thief = phase.play.player`. `target = view.effects.find((e) => e.card === "card-steal" && e.from === thief)?.on`: the marker that `card-steal` sets, found the same way as the engine's `stealVictim`. With no marker, render `null`.
- `pickable` holds the target's face-up cards whose id isn't among the thief's face-up cards, in hand order, so the chip numbers match the picker's.
- `covered = isCovered(view)`, `locked = view.pauseReasons.some((r) => heldByHost.includes(r))` and `paused = view.pauseReasons.includes("manual")`, all as `turn.tsx` computes them.
- `pick(card)` dispatches `{ type: "chooseSteal", from: target, card }`.
- Shortcuts (`useShortcuts`), none while `covered`: `Space` toggles the manual pause and blurs a focused button, as in `turn.tsx`. Unless `locked`, the keys `"1"`…`"n"` pick `pickable[n - 1]`.
- It renders `SingleStage` with `inert={covered}`. The `overlay` is `StealPicker layout="stage"` with `thief`, `target`, `players={view.players}`, `tiles`, `prizePosition`, `pickable` and `onPick={locked ? undefined : pick}`. Without `onPick` the picker draws the cards with no buttons. No `onCancel` is passed.
- The `controls` are a `HostControls` whose only action is Pausar or Continuar (`Space`). While paused it shows the quiet status "O tempo está parado". `onMenu` opens the menu, as in `turn.tsx`.
- Stories: create `steal.stories.tsx` with the sample states and the single-screen stories below.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`; in `pnpm storybook`, each Single story's play passes.

### 2. Admin

`src/screens/admin/moments/steal.tsx` has the same gate. Like `turn.tsx`, it also returns `null` while `view.cardDetails !== null` or `view.pendingCards.length > 0`, so those moments take the center.

- `thief`, `target` and `pickable` are written out again, as in step 1. The react-refresh lint rule stops a moment `.tsx` from exporting a helper, and this task owns no shared file.
- Unless `locked`, `useShortcuts` binds `"1"`…`"n"` to `pick`.
- It renders `AdminCenter` around `StealPicker layout="admin"`, with `pickable` and `onPick` as in step 1.
- Stories: add the admin stories below. Until the admin's Jogar row lands, the admin is checked from a sample state.

Check: as in step 1, for the Admin stories.

### 3. TV

`src/screens/tv/moments/steal.tsx` is a `Moment<PublicView>` with no hooks. In `choosingSteal`, with a marker, it renders `StealPicker layout="stage"` with `thief`, `target`, `players`, `tiles` and `prizePosition`, and no `pickable`, `onPick` or `onCancel`. `TvScreen` already places moments in the stage overlay.

- Stories: add the TV story below.

Check: as in step 1, for the TV story.

## State

No engine change. The moments read `phase.play.player`, the `card-steal` marker in `view.effects` and the hands in `view.players`, and dispatch the existing `chooseSteal { from, card }`.

## Tests

No new engine tests. The rules behind this task's done-when are already covered in `src/engine/cards/card-steal.test.ts`: "A face-down defense can't be taken", "A card the thief already holds can't be taken" and "A defense revealed by the steal can be taken".

## Stories

All are in `src/screens/single/moments/steal.stories.tsx`, titled `Screens/Card Steal`. Each one renders a whole screen (`SingleScreen`, `AdminScreen` or `TvScreen`), so the screen's glob picks the moment up. The single and admin stories reduce every dispatched action with `reduce` and `Date.now()`, as `Live` in `AdminScreen.stories.tsx` does. They start the turn clock at the first render, as its `Fresh` does.

The sample states have to be reachable. The reaction step turns all of the target's defenses face up, so by `choosingSteal` the victim has no face-down cards. The "Virada" case stays only in the `StealPicker` component stories.

- Base state: `makeState`, Nina's turn, phase `choosingSteal { play: { player: "nina", card: "card-steal" } }`, effect `{ id: 1, card: "card-steal", from: "nina", on: "davi", sinceRound: 1, spent: false }`. Davi holds `block`, `reverse` and `x-ray`, all face up. Bia holds `double` face up and `shield` face down. `screenMode` is `single` or `split` to match the screen.
- `held`: Nina holds `x-ray` face up.
- `open`: Nina holds nothing.

The stories:

- `SingleHeld` (`held`): X-Ray reads "Nina já tem" and isn't a button. Pegar Bloqueio and Pegar Reverso are the only "Pegar" buttons. Clicking Pegar Reverso closes the picker (the region "Escolha da carta roubada" is gone), and Nina's hand shows Reverso. The DOM never contains `shield` or "Escudo" (Bia's face-down card).
- `SingleKeys` (`open`): pressing `3` takes X-Ray, the third chip.
- `SingleReversed`: still Nina's turn, but the phase's `play.player` is `"davi"` and the marker is `{ id: 1, card: "card-steal", from: "davi", on: "nina", sinceRound: 1, spent: false }`. Nina holds `block` and `x-ray` face up; Davi holds `x-ray` face up. The picker shows "Davi rouba" and "Qual carta de Nina?", and Nina's X-Ray reads "Davi já tem". Pegar Bloqueio moves Block into Davi's hand.
- `SingleFromAttack`: a real attack. Start in phase `turn` with Nina holding `card-steal`, and Davi holding `block` and `x-ray` face up and `reverse` face down. Reduce `playCard { player: "nina", card: "card-steal" }`, then `chooseTarget { target: "davi" }`, then `letAttackThrough`. The picker opens with Reverso face up, Pegar Reverso is offered, and nothing reads "Virada".
- `SinglePaused` (`open`): the state is `setPauseReason(state, "manual", true, Date.now())`, as in `TurnPaused` in `SingleScreen.stories.tsx`. There are no Pegar buttons, `1` does nothing, Continuar shows, and `Space` resumes.
- `SingleUnderDetails` (`open`): `cardDetails: { owner: "bia", index: 0 }` and `pauseReasons: ["cardDetails"]`. The picker is inert and `1` does nothing.
- `AdminHeld` (`held`, split): the same checks as `SingleHeld`, in the admin center.
- `AdminKeys` (`open`, split): `1` takes Bloqueio.
- `Tv` (`held`): "Nina rouba" and "Qual carta de Davi?" show, with no buttons and no "já tem" label, and the DOM has no `shield` or "Escudo".

## Risks and questions

- **`pickable` is written twice** (single and admin), and it repeats the rule in `takeable` in `card-steal.ts` with the thief's face-up cards only. That is fine while the rule is one line. If it grows, add `stealable: CardId[]` to `HostView` in a small engine task.
- **The overlay hides the timer bar.** The picker covers the player panels, where the turn timer bar sits, while the timer keeps running (see the second decision below). This is the same in `wire-card-target`; handle it the same way in both tasks.
- **Matching wire-card-target.** Both tasks build a picker moment in the same three folders. The single control line (Pausar, menu, no status while running) should look the same in both, so reviewers should compare the two.

## Decisions for the owner

1. **A thief's face-down defense is told apart by Card Steal.** cards.md says "a player can't hold two copies of the same card", but also that nobody knows which defense a face-down card is, the admin included. The engine counts the thief's face-down cards as "already have it". Say Nina holds a hidden Shield and Davi a revealed Shield: Davi's Shield shows as pickable (the view can't see Nina's card), the engine refuses it, and the room learns what Nina is hiding. It leaks before the picker too. A target whose face-up cards all match the thief's hidden ones is greyed in the target list (`canTarget`). A steal whose revealed cards all match the thief's hidden ones ends with no card.
   - **A (recommended):** for Card Steal, "already have it" counts only the thief's face-up cards. This needs a separate small engine task, a scope edit in cards.md and a test. This plan's `pickable` stays as it is.
   - **B:** keep the rule and accept the leak.
   - **C:** the steal goes through and the duplicate is discarded, as Capture does. This still leaks.
2. **The turn timer runs during the steal pick.** This extends decision 41, which covers only picking a target. Recommended: (a) the same as 41, so the timer runs. Note that `passTurn` is refused outside phase `turn`, so at zero the host must pick before passing. The other option is (b): the timer pauses while the card is picked.
3. **No Cancelar on the steal choice.** cards.md: Card Steal is "Take one face-up card", and once the attack has landed there is nothing left to aim. A steal with no card to take already ends before the choice opens. Mistakes are fixed with Undo (screens.md). On the single screen, `wire-undo` adds Desfazer only to the turn moment, so no Undo is reachable while the steal picker is open.
4. **While the host pause, the menu or the peek is on, the cards show but can't be picked.** Why: player moves are refused then (owner decision 15).
