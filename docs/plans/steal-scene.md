# Plan: steal-scene

## Goal

Card Steal takes the card at once when there is only one to take, and a stolen card gets its own animation instead of the won card's.

## Scope

- [cards.md](../scope/cards.md), Card Steal and "Choosing a target". Owner decisions 89, 91, 95, 110, 119, 122, 200 and 202.
- The owner's request (2026-12-23): "if I play the steal card in a player that only has one card, I should not have to select which card I'm stealing", and "Stealing a card should have its own animation instead of reusing the win card."

**How we read the first one:** it counts the cards that can be taken, not the whole hand. A victim with three cards, two of which the thief already has, also skips the pick. When only copies of one revealed defense can be taken, there is no pick either: the choice would be between identical cards.

## Part 1: no pick for a single card

`src/engine/cards/card-steal.ts` only:

- `play`, on landing: when every takeable card is the same one, take the first and don't open `choosingSteal`. With none, or with two or more different cards, as today.
- `take` splits in two: the check of the host's pick, and the move of the card with its `cardEarned` event. The automatic steal uses the second and needs no marker effect.

What follows without more code:

- **Thief.** `landAttack` already passes the last sender as the player, so Reverse and Deflect are right.
- **Cancelar.** `landAttack` starts a new window only when a pick opens, so none starts. The turn's own window from the target pick must not outlive it as a Cancelar on screen: check it in a test.
- **Undo.** `chooseTarget` and `chooseRedirectTarget` add no history entry, `letAttackThrough` and `playDefense` add one. So one press goes back before the card with no countdown (89), and two after a let-through (91). Decision 95 is unchanged: at zero the attack still waits for the host.

**Stories that need a second card to take,** or they no longer reach the pick: the victims in `src/fixtures/wire-card-steal.ts` (Davi, and Nina once reversed; `faceDown` stays within three cards) and `StealTakesCardSteal` in `anim-cancel-play.stories.tsx`.

## Part 2: the scene

**Waiting on design:** `inbox/design/steal-scene.md`, Card Steal's own animation. The look, the length and the texts come from the answer, and this part is built only then. What doesn't depend on it:

- **Event.** `cardEarned` with `source: "steal"` gets `from: PlayerId`, the victim, which the scene can't otherwise know once the marker is gone. No new event kind: the hidden-hand logic in `src/animations/index.tsx` and the engine's readers of `cardEarned` keep working.
- **Files.** New `src/animations/anim-steal.tsx`, `anim-steal.timing.ts` and stories. `index.tsx` sends a `cardEarned` with the source `steal` there. `anim-earn-card.tsx` loses its `steal` branch, and its two stories with that source move. `src/components/idle.stories.tsx` uses that source only to time a landing: it changes to `prize`.
- **Before the scene.** The state has already moved the card. In an automatic steal the hit plays first, so during it:
  - the thief's new card is hidden, as `useHiddenCards` does today;
  - the victim's card stays drawn in its hand under the hit (`StolenCardKept`), although the state already moved it. The new scene takes it from there;
  - `anim-attack-defend` takes the defenses in its duel copy from `before`, or a stolen defense would be missing from the duel that revealed it.
- **Time.** `sceneSeconds` returns 0 for `attackHit`, which was right while a hit never came before a `cardEarned`. An automatic steal does, so the steal's sound would play during the hit. It counts the hit, and the redirect before it, when a steal follows in the same action. `sceneSeconds` also gets the new scene's length for the source `steal`.
- **Sound.** `cues.ts` keeps `card-arrive`, at the moment the design gives. `card-turn` goes only if the card no longer turns. Anything else is asked to the owner.
- **Undo and self-play.** Neither reads the steal's event. `anim-cancel-play` handles leaving `choosingSteal` backwards: check that undoing an automatic steal shows nothing wrong.
- **TV.** The card is always face up when stolen. The scene draws only what the public view already shows.

## Files owned

- `src/engine/cards/card-steal.ts`, its tests, `src/engine/types.ts` (the `from` field), and engine tests whose victim has a single card and that expect the pick
- `src/animations/`: `anim-steal*` (new), `anim-earn-card*`, `anim-attack-defend.tsx`, `index.tsx`
- `src/fixtures/wire-card-steal.ts`, `src/animations/anim-cancel-play.stories.tsx`, `src/components/idle.stories.tsx`, and the stories of `src/screens/{single,admin,tv}/moments/steal` and `src/screens/cancelWindow` where the new cards change what they check
- `src/hooks/useRevealing.ts`, `src/sounds/cues.ts` and `cues.test.ts`
- `src/animations/StolenCardKept.tsx`, `src/animations/stolen-card.ts`, `src/i18n/pt-BR/anim-steal.ts` (new)

## Tests

In `card-steal.test.ts`:

- Card Steal takes the only card there is to take, with no pick
- Cards the thief already holds don't count for the pick
- A revealed defense that is the only card to take is taken after the countdown
- Two copies of one revealed defense: one is taken with no pick
- With two different cards to take, the pick opens
- A reversed Card Steal takes the only card for the reverser, and a deflected one for the deflector
- A stolen rare card keeps its count, without the pick too
- No Cancelar window is left after a steal with no pick

In the storage tests of undo: one press takes back a steal with no pick and no countdown, two take back one let through. In `cues.test.ts`: the steal's sound waits for the hit.

## Stories

`Animations/Steal`, from real actions through `reduce`: after a pick, automatic, automatic after a countdown (stealing the defense just revealed), reversed (footer to panel), deflected (panel to panel), reduced motion, eight players with full hands. `Animations/AttackDefend`: the hit whose only defense gets stolen.

Then the game itself, opened from the fixture with a thief on turn and a victim with one card, once the owner agrees to test.

## For the coordinator

A new owner decision (no pick, own animation, replacing decision 56 for stolen cards) and two sentences in `cards.md`. The wording goes with the merge request.

## Order

Part 1 and its tests can be built as soon as the plan is approved, in its own commit. Part 2 follows the design's answer. They merge together, because an automatic steal with the old scene has its sound out of time.
