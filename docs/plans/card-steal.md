# Plan: card-steal

## Goal

A player plays Card Steal on another player. If the attack gets through, the host picks one of that player's face-up cards that the thief doesn't already hold, and it moves to the thief's hand with its rounds left. The Card Steal played leaves room, so there is never a full-hand choice. If the robbed player leaves while the card is being picked, the steal ends and the Card Steal goes back to the thief.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Card Steal: "Take one face-up card from another player, as long as you don't already have it. Face-down defenses can't be stolen until they are revealed. A stolen rare card keeps its remaining rounds."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): "Card Steal and Capture never need it: the card played leaves room for the one taken." and "A player can't hold two copies of the same card."
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): an attack reveals the target's defenses, and an unused one stays face up.
- [screens.md, Player leaves](../scope/screens.md): an attack aimed at the leaver ends and its card goes back to the player who played it.
- Owner decisions 24, 27, 31 and 37 in [owner-decisions.md](owner-decisions.md).

## Files owned

From the roadmap: `src/engine/cards/card-steal.ts`, and the steal branch of `src/engine/actions/playerLeaves.ts` with its tests in `src/engine/actions/playerLeaves.test.ts`. Under the "Tests and stories" rule, also `src/engine/cards/card-steal.test.ts`.

## Not included

- No target step, defense window or chain: `chooseTarget`, `startAttack`, `landAttack`, `chooseRedirectTarget`.
- No choice handler: `chooseSteal` (`src/engine/actions/chooseCard.ts`) puts the phase back to `turn`, calls `play` with `{ kind: "steal", from, card }` and keeps the step open when `play` returns its input.
- No other leave cases: `playerLeaves` already ends `choosingSteal` (card discarded) when the thief or the turn player leaves.
- No screen: `ui-steal-picker`, `wire-card-steal`.

## Steps

### 1. Aiming the steal and opening the choice

`src/engine/cards/card-steal.ts` default-exports a `CardDefinition`: `id: "card-steal"`, `type: "attack"`, `timing: "turn"`, `needs: "target"` (the `CardNeeds` comment in `types.ts`: target first, then the card).

Private helpers:

- `takeable(state, thief, victim)`: the victim's face-up cards whose id the thief doesn't hold.
- The victim isn't stored in the phase (`choosingSteal` has only `play`), so the landing records it as a marker effect `{ card: "card-steal", from: thief, on: victim, spent: false }`. An exported `stealVictim(state)` returns the `on` of the marker whose `from` is `phase.play.player` in `choosingSteal`, else `null`. Screens read the same marker from `view.effects` to show the victim's hand.

Hooks:

- `canTarget(state, from, target)`: the target has a face-down card, or `takeable(state, from, target)` is not empty. A face-down defense counts because the attack turns it face up, and counting every face-down card gives nothing away.
- `canPlay(state, player)`: some other player passes `canTarget`.
- `play` with `choice.kind === "target"` (from `landAttack`, after any defense step): `thief = play.player` (whoever sent it last, so the reverser or deflector after a redirect), `victim = choice.target`. Drop any old `card-steal` marker. If `takeable` is empty (the revealed defenses are all cards the thief holds), return `state`: the Card Steal is spent and the turn goes on. Otherwise add the marker, raise `nextId` and set phase `{ kind: "choosingSteal", play: { player: thief, card: "card-steal" } }`.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`. Commit: `feat: aim Card Steal and open the card choice`.

### 2. Taking the card

`play` with `choice.kind === "steal"`:

- Refuse (return `state`) when there is no marker for the thief or `choice.from` isn't its victim.
- Refuse when the victim doesn't hold `choice.card` face up, or the thief already holds it.
- Otherwise remove the card from the victim's hand and append the same `HeldCard` (face up, `roundsLeft` kept) to the thief's, straight into the hand, not through `giveCard`. Remove the marker and add `{ kind: "cardEarned", player: thief, card, source: "steal", fullHand: false }`.

Check as above. Commit: `feat: take the chosen card with Card Steal`.

### 3. The victim leaving during the choice

In `src/engine/actions/playerLeaves.ts`, the steal branch changes:

- In `endWaiting`, for phase `choosingSteal`, when `player === stealVictim(state)`: `endStep` with the Card Steal appended to the thief's (`phase.play.player`) hand as `toHeldCard("card-steal")`, unless they already hold one. `remove` then drops the marker with the leaver's effects.
- `endDeadEnd` no longer checks `choosingSteal`, and `canSteal` is deleted: only the victim's hand matters, and it only changes when the victim leaves.

In `src/engine/actions/playerLeaves.test.ts`, the two steal tests ("the steal ends if the leaver held the last card that can be stolen", "the steal goes on while another card can be stolen") are replaced by the leave tests below.

Check as above. Commit: `fix: give Card Steal back when the robbed player leaves`.

## State

No type changes. A `card-steal` `ActiveEffect` marks the victim while `choosingSteal` is open. Uses `CardChoice` `target` and `steal`, `CardSource` `steal`.

## Tests

`card-steal.test.ts`. `makeState()` with ana, bruno and carla, ana to play, turn timer started at 0. Ana holds `card-steal`; bruno holds `double` and `x-ray` face up. `aim(target)` = ana `playCard card-steal`, then `chooseTarget target`. Actions run through `reduce` with `now: 1000`.

- Card Steal is registered: `getCard("card-steal")` has `type: "attack"`, `timing: "turn"`, `needs: "target"`.
- Card Steal opens the card choice once it lands: `aim("bruno")` → phase `choosingSteal { play: { player: "ana", card: "card-steal" } }`, one `card-steal` effect from ana on bruno.
- Card Steal takes the chosen card: then `chooseSteal { from: "bruno", card: "double" }` → ana's hand ends with `double` face up, bruno's hand is `[x-ray]`, no `card-steal` effect, phase `turn`, `turn.player` ana, one `cardEarned { source: "steal", fullHand: false }`.
- Only the attacked player's cards can be taken: carla holds `curse` face up → `chooseSteal { from: "carla", card: "curse" }` returns the same object.
- A face-down defense can't be taken: sample state in `choosingSteal` with the marker on bruno, bruno holds a face-down `shield` → `chooseSteal { from: "bruno", card: "shield" }` returns the same object.
- A card the thief already holds can't be taken: ana also holds `double` → `chooseSteal double` returns the same object.
- A stolen rare card keeps its count: bruno holds `{ card: "toll", faceUp: true, roundsLeft: 1 }` → ana's `toll` has `roundsLeft: 1`.
- A thief with a full hand takes a card with no full-hand choice: ana holds `card-steal`, `shield` and `extra-life` → after the steal her hand has three cards and `pendingCards` is empty.
- A defense revealed by the steal can be taken: bruno also holds a face-down `capture`, `aim("bruno")` opens the countdown, `letAttackThrough` → phase `choosingSteal`, and `chooseSteal capture` moves it to ana face up.
- Shield cancels Card Steal: bruno holds a face-down `shield` and plays it → phase `turn`, no `card-steal` effect, bruno keeps his cards.
- A reversed Card Steal lets the reverser steal: ana holds `extra-life` (no defense), `landAttack(state, redirectAttack({ card: "card-steal", from: "ana", target: "bruno", chain: [] }, "reverse", "ana"), meta)` → phase `choosingSteal` with `play.player` bruno and the marker from bruno on ana; `chooseSteal { from: "ana", card: "extra-life" }` → bruno holds it. With ana also holding a face-down `shield`, `startAttack` with the same attack opens ana's countdown instead, and `letAttackThrough` then opens the same choice.
- A deflected Card Steal lets the deflector steal from the new target: phase `choosingRedirectTarget` for an ana → bruno Card Steal, `chooseRedirectTarget carla` (no defense, holds `curse`) → the thief is bruno, the victim carla.
- A player with nothing to take can't be targeted: carla holds only `double` and ana holds `double` too → `chooseTarget carla` returns the same object; a player with only a face-down card can be targeted.
- The steal ends when the revealed cards are all held: ana holds a face-up `shield`, bruno holds only a face-down `shield`, `aim("bruno")` then `letAttackThrough` → phase `turn`, no marker, Card Steal gone from ana's hand.
- Card Steal can't be played with nothing to take: bruno and carla hold nothing → `canPlay(state, "ana")` false.

`playerLeaves.test.ts` (steal tests), from `aim("bruno")` in phase `choosingSteal`:

- The robbed player leaving ends the steal and gives the Card Steal back: `playerLeaves bruno` → phase `turn`, `turn.player` ana, ana holds `card-steal` face up, no `card-steal` effect.
- A Card Steal the thief already holds again is not doubled: ana got another `card-steal` meanwhile (sample state) → after bruno leaves she holds one copy.
- Someone else leaving leaves the steal open: `playerLeaves carla` → phase still `choosingSteal`, the marker still on bruno.
- The thief leaving still discards the card: `playerLeaves ana` → phase `turn` with bruno to play, no `card-steal` anywhere.

## Risks and questions

- **Where the victim lives.** A marker effect is the only place for it without a type change. It shows in `PublicView.effects`, which no screen renders as a mark today; `wire-card-steal` must read the victim from it (or a later type change can move it into the phase).
- **A stale marker.** If the turn player leaves while someone else is stealing (after a Deflect), `playerLeaves` ends the step but keeps a marker between two players who stay. The next landing drops old markers, and the choice only reads the thief's own, so it can't misfire.
- **A defense's `cardEarned` on the TV.** `publicView` masks the card in a `cardEarned` event through `toHeldCard`, so a stolen revealed defense shows face down in the event while it sits face up in the hand. Accepted in review.
- **Merge order.** Uses the real `shield`, `capture`, `chooseRedirectTarget`, `letAttackThrough` and `playerLeaves`, all merged. Doesn't need `card-reverse`.

## Decisions for the owner

- The card is taken from the player the steal landed on (after a Reverse or Deflect, the new target, by whoever redirected it). Why: it is an attack, so the target gets to defend. (default, follows the scope)
- If that player leaves during the choice, the steal ends and the Card Steal goes back to the thief. Why: screens.md sends an attack card back to the player who played it when its target leaves. After a Reverse or Deflect the thief is the redirector, so they get a Card Steal they didn't play. (chosen default, settled in review)
- A defense the steal turned face up can be taken if its owner lets the attack through. Why: cards.md says face-down defenses can't be stolen "until they are revealed". (default, follows the scope)
- A target whose only cards are face down can be picked; if after the reveal there is nothing the thief can take, Card Steal is spent with no card. Why: refusing them would tell everyone the hidden card matches one the thief holds. (default, scope silent)
- The stolen card arrives with a `cardEarned` event (source `steal`), so the TV can show it moving. A stolen defense shows face down in that event. Why: nothing else tells the screens. (chosen default, settled in review)
