# Plan: wire-card-steal

## Goal

When a Card Steal gets through, the host picks which card to take. On the single screen the host clicks a card or types its number. In the admin the host clicks it. The TV shows the same hand with nothing to click. Cards the thief already holds ("Nina já tem") and face-down cards ("Virada") can't be picked, but a revealed defense always can. Cancelar undoes the last step.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Card Steal: "A card that isn't a defense can't be taken if you already have it; a revealed defense can always be taken (owner decision 119). Face-down defenses can't be stolen until they are revealed."
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards), Choosing a target: "Cancelar works like an undo: the card goes back to the hand, and the turn timer gets back the seconds spent picking. The same goes for the X-Ray, Card Steal and Banned Letter pickers (owner decision 110)."
- [screens.md, Screens](../scope/screens.md#screens): Admin keyboard (everything but the listed keys is clicked), Key hints, Admin layout.
- [Owner decisions](owner-decisions.md): 41, 112 and 113 (the turn timer runs during a pick, and nothing happens by itself at zero), 55 (the picker reuses the attack screen's look), 89 and 91 (undo steps of a Card Steal), 110, 119.

## Depends on

`engine-duplicate-defenses` must merge first. It lets `chooseSteal` take a defense the thief already holds, and step 1 of [its plan](engine-duplicate-defenses.md) exports `isDefense` from `src/engine/deck.ts`.

## Files owned

From the roadmap: `steal.tsx` in `src/screens/single/moments/`, `src/screens/admin/moments/` and `src/screens/tv/moments/`.

The roadmap's general rules add `steal.stories.tsx` next to each one, `src/i18n/pt-BR/wire-card-steal.ts` and `src/fixtures/wire-card-steal.ts`.

**Main must add these to the row:**

- `src/screens/steal.ts` (new): the helper the three moments share, like `src/screens/undo.ts`.
- `src/components/StealPicker/` (`StealPicker.tsx` and its stories): an optional turn clock only, as `wire-card-target`'s row has `C/TargetPicker/`.

## Not included

- **Playing Card Steal.** That is `wire-card-play` on the single screen and `wire-admin-card-play` in the admin. Until then both are checked from sample states.
- **The defense countdown.** `wire-reaction` (wave 7).
- **A Desfazer button in the single screen's control line.** `single-undo-everywhere` (wave 7).
- **Card details from the attack card.** Unlike the target picker, there is no `onOpenCard`: the engine has no `attack` details in `choosingSteal` (`cardDetails.ts` lines 23–40).
- **The steal animation.** `anim-earn-card` plays the `cardEarned` event.
- **Any engine or storage change.**

## Steps

Each step is one commit and ends with `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 1. The turn clock in the picker

`StealPicker.tsx` gets `turnTimer?: PublicTimer | null` and `now?: number`, stage layout only. It draws them in `AttackBand` as `TargetPicker` does, with `TargetPicker`'s existing `timer`, `seconds` and `unit` slots and texts. Left out, nothing changes.

Check: a new `StealPicker` story with 38 s left, and one paused; the other stories look as before.

### 2. The helper and the single screen

`src/screens/steal.ts` exports `stealChoice(view: PublicView)`. It returns `null` unless the phase is `choosingSteal` and the thief has a `card-steal` effect in `view.effects`. Otherwise it returns:

- **`thief`:** `phase.play.player`.
- **`target`:** the `on` of that effect.
- **`pickable`:** the target's face-up cards, in hand order, that are a defense (`isDefense`) or that the thief doesn't hold face up. The thief's face-down cards are always defenses, so the masked view is enough.
- **`canCancel`:** whether `view.lastActionType` is a step of the play: `chooseTarget`, `letAttackThrough`, `playDefense` or `chooseRedirectTarget`. After anything else, such as `playerLeaves`, undo would take back something other than the play.

`src/screens/single/moments/steal.tsx`, split like `target.tsx` so no hook runs after an early return:

- **Picking** dispatches `{ type: "chooseSteal", from: target, card }`. **Cancelar** dispatches one `{ type: "undo" }`.
- **Keys:** `useShortcuts(shortcuts, { capture: true })`, with none while `isCovered(view)`. `n` picks `pickable[n - 1]`, and `Escape` cancels when `canCancel`. Keys and chips agree because both number only the pickable cards, in hand order.
- **Render:** `SingleStage` with `inert={covered}` and `StealPicker layout="stage"` as its overlay, with `onCancel` only when `canCancel`, `turnTimer` and `now`.
- **Control line:** as in `target.tsx`, `HostControls` with the hint as its status, no actions, and the menu.

`src/i18n/pt-BR/wire-card-steal.ts`: `hint: "Clique na carta ou digite o número"`.

Check: the `Screens/Single/Steal` stories.

### 3. Admin

`src/screens/admin/moments/steal.tsx`, split like the admin `target.tsx`:

- It also returns `null` while `view.cardDetails !== null` or `view.pendingCards.length > 0`.
- It picks and cancels as in step 2, by click only. It calls no `useShortcuts`, and `StealPicker`'s admin layout already draws no chips.
- It renders `AdminCenter` with `StealPicker layout="admin"` and the target moment's header at the top left: `CountdownRing size="xs"` on `view.turnTimer`, the title `ui-steal-picker.which` ("Qual carta de Davi?") and Card Steal's `short` text without its period. A long title is cut before it reaches Cancelar.

Check: the `Screens/Admin/Steal` stories.

### 4. TV

`src/screens/tv/moments/steal.tsx`, a `Moment<PublicView>` with no hooks. It renders `StealPicker layout="stage"` with `thief`, `target`, `players`, `tiles` and `prizePosition` only, as the TV's `target.tsx` does.

Check: the `Screens/TV/Steal` story.

## Cancelar, path by path

`chooseTarget` and `chooseRedirectTarget` save no history entry (`history.ts` lines 21–27, `useGame.ts` lines 28–34). `playCard`, `letAttackThrough`, `playDefense` and `playerLeaves` each save one. So what one undo does depends on how the picker opened:

| How the picker opened                                | `lastActionType`       | What one undo does                                           | Presses until the card is back |
| ---------------------------------------------------- | ---------------------- | ------------------------------------------------------------ | ------------------------------ |
| The target holds no defense, so the attack lands     | `chooseTarget`         | Back to before the card: card and time back                  | 1                              |
| The target had a defense and the host let it through | `letAttackThrough`     | Reopens the countdown, with the defenses still face up       | 2 (decision 91)                |
| Reversed, or a Deflect that fell back, and it lands  | `playDefense`          | Back to the countdown, with that defense in its owner's hand | 2                              |
| Deflected to a chosen player, and it lands           | `chooseRedirectTarget` | The same: back to before the Deflect                         | 2                              |
| Redirected, then that countdown was let through      | `letAttackThrough`     | Reopens that last countdown                                  | 3 or more                      |
| A player was removed while the picker was open       | `playerLeaves`         | Brings that player back, so Cancelar is hidden               | 1 more than before the removal |

**What the host sees after Cancelar reopens a countdown.** The countdown has no screen until `wire-reaction`:

- **Single screen:** an empty page, with no button. Only Ctrl Z or Cmd Z works, and it takes the card back.
- **Admin:** the players and the word, with an empty center. Desfazer, at the bottom left, takes the card back.

No real game can get there before `wire-reaction`, though. These pickers open only after the host answers a countdown, and no screen can do that yet. Once it merges, Cancelar lands on its countdown screen.

## State

No new types or actions. The moments dispatch the existing `chooseSteal`, `undo` and `setPause`.

## Tests

No engine change, so no new engine tests. The picking rules are covered by `card-steal.test.ts` and by `engine-duplicate-defenses`.

## Stories

`src/fixtures/wire-card-steal.ts` holds the cast and one function that reaches the picker by each path, playing real actions through `reduce`. Cancel stories check that one `undo` was dispatched, as the target stories do. Restoring the game belongs to storage, where the `Undo` story of `Storage/Game record` shows it.

Cast, in turn order, with 38 s left:

- **Nina** (to play): Card Steal and X-Ray, and no defense. In `LetThrough` only, she also holds a face-down Shield.
- **Davi:** Block and X-Ray, no defense.
- **Bia:** Double and a face-down Shield.
- **Leo:** Extra Life and a face-down Deflect.
- **Rui:** Curse and a face-down Reverse.

Single (`Screens/Single/Steal`). Where Cancelar shows, a click and Escape each dispatch one `undo`:

- `Take`: Nina steals from Davi. X-Ray reads "Nina já tem" and is no button, and `2` does nothing. `1` takes Block, and the turn goes on.
- `Cancel`: the same pick, cancelled.
- `LetThrough`: Nina steals from Bia and the host lets it through. Shield can be picked though Nina holds one face down. Cancelar shows.
- `Reversed`: Rui reverses. The picker reads "Rui rouba" and "Qual carta de Nina?", Cancelar shows, and the card picked goes to Rui.
- `Deflected`: Leo deflects to Davi. The picker reads "Leo rouba", and Cancelar shows.
- `PlayerLeft`: Rui is removed while Nina picks from Davi. The picker stays, with no Cancelar, and Escape sends nothing.
- `FaceDown`: a guard state built by hand, since an attack reveals every defense of its target. The card reads "Virada", isn't a button, and nothing names it.
- `MenuOpen`: the stage is inert, and neither `1` nor Escape does anything.

Admin (`Screens/Admin/Steal`):

- `Take`: a click takes Block. `1` and Escape send nothing, and the picker has no `aria-keyshortcuts`.
- `Cancel`, `LetThrough`, `Reversed` and `Deflected`: a click on Cancelar dispatches one `undo`; Escape sends nothing.
- `PlayerLeft`: no Cancelar.
- `FaceDown`: as on the single screen.
- `CardDetailsOpen`: the picker isn't shown.
- `LongNames`: the title doesn't run under Cancelar.

TV (`Screens/TV/Steal`):

- `ViewOnly`: Nina steals from Davi. There are no buttons, no Cancelar and no "já tem", and the page names none of the face-down defenses.

## Risks and questions

- **No design for this screen.** Decision 55 reuses the attack screen's look, and the admin header copies the target moment's. `design-reviewer` compares with `wire-card-target`, not with a frame.
- **`pickable` repeats `takeable`** in `card-steal.ts`. If the rule grows, put the list in `HostView` instead.

## Decisions for the owner

1. **When the target had a chance to defend, what does Cancelar do on the Card Steal picker?**

   Example: Nina plays Card Steal on Bia. Bia's hidden Shield turns up, she doesn't use it, and the host lets the attack through. Now Nina is choosing a card, and the host presses Cancelar.
   - **B (recommended, and what this plan builds): Cancelar goes back one step.** Bia's countdown opens again, and one more undo gives Nina her card and her time back. If Bia had reversed the attack, the first press would give her the Reverse back. When the target has no defense, one press returns the card, as today in the target picker. This keeps Cancelar on every steal, as decision 110 says, and matches decision 91's two presses. The catch: after a countdown, the first press alone doesn't return the card.
   - **A: no Cancelar after a countdown.** It is only a change to `canCancel`. It wouldn't stop anyone from seeing the Shield and taking the card back, since Desfazer and Ctrl Z already do that in two presses. It would also leave the single screen with no visible way back until `single-undo-everywhere`.
   - **C: one press takes back the whole play.** Nina gets her card at once, and Bia's Shield turns face down again after everyone saw it. It needs its own task in `src/storage/`.

   **A rare case this plan accepts:** the host removes a player while Nina is still choosing whom to attack, and she then picks someone with no defense. The first Cancelar brings the removed player back and reopens the target list, and the second returns the card. The host then has to remove that player again. The same can happen while choosing where a Deflect goes. The screen can't tell this case apart, so a fix would go in `src/storage/`.

2. **The hint on the single screen:** "Clique na carta ou digite o número", after the target picker's "Clique no jogador ou digite o número". Please proofread.
