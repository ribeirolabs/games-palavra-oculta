# Plan: engine-duplicate-defenses

## Goal

A player can now hold two copies of the same defense, for example two face-down Shields. Draws and earned cards no longer skip a defense the player already has, and the full-hand choice accepts the copy. Card Steal can take any revealed defense, whatever the thief holds face down. No pick is refused, no target is greyed and no steal ends empty because of the thief's hidden card. Every other card keeps the one-copy rule.

## Scope

- [cards.md, Hand rules](../scope/cards.md#hand-rules), last bullet: "A player can't hold two copies of the same card, except defense cards: a player may hold any number of copies of a defense (owner decision 119)."
- [cards.md, Card list](../scope/cards.md#card-list), Card Steal: "A card that isn't a defense can't be taken if you already have it; a revealed defense can always be taken (owner decision 119)."
- [Owner decision 119](owner-decisions.md): "everywhere", draws included.
- [getting-cards.md, Earning cards](../scope/getting-cards.md#earning-cards), Last place: "If not rare, a random defense if they have no defense card (Shield or Deflect 2 times in 3, Reverse or Capture 1 time in 3), otherwise a common card". This rule is unchanged, so the last-place card never gives a second defense.

## Files owned

From the roadmap: `src/engine/deck.ts`, `src/engine/hand.ts`, `src/engine/cards/card-steal.ts`, `src/engine/redirect.ts`, and their tests (`deck.test.ts`, `hand.test.ts`, `cards/card-steal.test.ts`, `cards/card-steal.edge.test.ts`, `redirect.test.ts`).

**`src/engine/redirect.ts` needs no change.** `withoutPlayed` (lines 44–57) finds the first copy with `findIndex` and filters by index, so it removes exactly one copy. Only `redirect.test.ts` gets a case.

**`src/engine/view.ts` and `view.test.ts` are dropped.** No change is needed there: two face-down copies both map to `{ faceDown: true }` in `publicCard`. Also, `engine-word-value` (wave 6, todo) owns `view.ts` and its tests at the same time, so this task should not touch them. The view case goes in the new test file below.

**`src/components/AfterMissPrompt/` is dropped.** `phase.cards` holds only `afterMiss`-timing cards (`afterMiss.ts` lines 26–33), meaning Second Chance, which is never a defense. So `key={card}` can't repeat. No other list in `src/components` or `src/screens` is keyed by card id: hands, `AttackCountdown` and `AdminChoice` all key by index.

**The plan needs these files, which the task doesn't own.** The main session should add them to the roadmap row. No open task owns any of them.

- `src/engine/actions/resolveIncomingCard.ts` and `resolveIncomingCard.test.ts`. Line 25 refuses any slot that leaves two copies. Without the change, a full-hand player could keep a second Shield only by discarding the first. The refusal would also leak that the waiting face-down card is the same defense the player holds.
- `src/engine/getting/starting-hand.test.ts`. "no two copies in one hand" (line 47) and "eight players each get their cards" (line 99) assert unique hands, and over 300 seeds two Shields will be dealt.
- `src/engine/actions/createGame.replay.test.ts`. "no seed deals a copy…" (line 39) asserts unique hands over 200 seeds of 8 players.
- `src/engine/actions/shopBuy.edge.test.ts`. "holding three defenses, the defense option gives the fourth face down" (line 116) expects Capture every time.
- `src/engine/actions/playAgain.edge.test.ts`. "starting hands after play again are two cards with the shop off" (line 189) expects `hand[0]` and `hand[1]` to differ, and the new deal may give two copies of a defense.
- `src/engine/getting/streak.test.ts`. "a long run earns two cards" (line 107) expects two distinct cards, and two streak cards may now be two Reverses.
- A new file, `src/engine/duplicate-defenses.test.ts`. It holds the cases that need the real cards together (Reverse, Deflect, Capture, the view). `reverse.test.ts`, `deflect.test.ts`, `playDefense.test.ts` and `view.test.ts` aren't owned.

## Not included

- **`playDefense.ts`, `reaction.ts`, `playCard.ts`, `capture.ts`:** no change. They were checked:
  - `playDefense` (line 25) takes the first copy by `findIndex` and removes it by index, so exactly one copy is spent. Its `attackDefended`/`attackRedirected` event carries that index.
  - `startAttack` reveals every defense, so at that point all copies are face up and identical, and which one leaves doesn't matter.
  - `playCard` line 90 filters out every copy, but it refuses `timing: "defense"` (line 55), and no other card can be held twice.
  - Capture only ever keeps an attack card, so its "already hold that card" discard is unaffected.
- **No dedupe of `HostView.playable`.** With two revealed Reverses it lists `"reverse"` twice. Every consumer uses `includes()` (`AdminTurn`, `AdminChoice`, `AttackCountdown`, `screens/single/moments/turn.tsx`), and none of them keys by it.
- **No `stealable` field in the view.** `wire-card-steal` owns the picker. Under decision 119 it can work out what is pickable from the view alone: a face-up card that is a defense, or one the thief doesn't hold face up.
- **The last-place card is unchanged** (`getting/last-place.ts`). It still gives a defense only to a player holding none.
- **`reaction.ts` and `last-place.ts` keep their own copies of the defense check.** They aren't owned.
- **No UI or Storybook change.**

## Steps

### 1. Draws and earned cards allow a defense copy

`src/engine/deck.ts`:

- Export `isDefense(card: CardId): card is DefenseCardId`, defined as `(defenses as readonly CardId[]).includes(card)`.
- Use it in `allows` (line 47).
- In `drawCard`'s `candidates` (line 76), change the filter to `allows(pool.only, card) && (isDefense(card) || !exclude.includes(card))`.
- Update the doc comment: `exclude` leaves out held cards except defenses.
- Both random numbers are still drawn, so replays stay in step.

`src/engine/hand.ts`:

- Delete the local `defenses` list (lines 11–17) and import `isDefense` from `./deck`. That cleanup is the one the file's comment invites. `deck.ts` imports only `config` and types, so there is no import cycle.
- `toHeldCard` uses `isDefense`.
- In `giveCard` line 50, change the check to `if (!owner || (!isDefense(card) && cardsOf(state, player).includes(card))) return state;`.
- `cardsOf` keeps returning every card. `last-place.ts` line 40 reads it to know whether the player holds a defense, so filtering there would break that rule. Reword its comment to say a draw never duplicates a card that isn't a defense.

Update the tests that the change breaks: `deck.test.ts`, `starting-hand.test.ts`, `createGame.replay.test.ts`, `shopBuy.edge.test.ts`, `playAgain.edge.test.ts` and `streak.test.ts` (see Tests, Changed).

Check: the full `pnpm test:run`. Any random deal or draw anywhere in the suite can now produce a defense copy, so a listed set of paths isn't enough. See Risks for the tests to look at.

### 2. The full-hand choice keeps a defense copy

In `src/engine/actions/resolveIncomingCard.ts` line 25, change the check to `if (!isDefense(card.card) && owner.hand.some((h, i) => i !== discard && h.card === card.card)) return state;`. Update the comment above it.

Check: `pnpm test:run src/engine/actions/resolveIncomingCard`.

### 3. Card Steal takes any revealed defense

`src/engine/cards/card-steal.ts`:

- `takeable` (line 17): `hand.filter((h) => h.faceUp && (isDefense(h.card) || !own.some((o) => o.card === h.card)))`, importing `isDefense` from `../deck`. Update its doc comment.
  - `canTarget` (line 90) and `canPlay` (line 97) go through `takeable`, so a victim whose only face-up cards are defenses the thief holds is no longer greyed.
  - `take` (line 48) goes through it too, so the pick is no longer refused. It still removes one copy by reference (`h !== stolen`, line 56).
- The steal ending (lines 116–119): keep the branch. It is still reached when there is nothing to take, for example on a fall-back after a leave onto an empty hand (`playerLeaves.edge.test.ts` line 540). Reword the comment: "Nothing left to take: spent, no card." Revealed defenses no longer lead there.
- In the `cardSteal` doc comment (line 78), add "unless it is a defense".

Flip the card-steal tests that assert the old rule (see Tests, Changed).

Check: `pnpm test:run src/engine/cards/card-steal src/engine/cards/deflect src/engine/cards/reverse src/engine/actions/playerLeaves`.

### 4. Two copies in play

Add a `withoutPlayed` case to `redirect.test.ts`. Add `src/engine/duplicate-defenses.test.ts`, which uses the real card registry (no mocks), `makeState`/`makePlayer` from `src/fixtures` and `reduce`.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

No type or action change. One new export: `isDefense` in `src/engine/deck.ts`.

## Tests

Hands are written as in the existing tests. `down(x)` is `toHeldCard(x)` for a defense, and `up(x)` is face up.

### Changed

- `deck.test.ts`: "a held face-down defense is never drawn again" becomes **"a held defense can be drawn again"**. `sweep(defenseOption, ["shield"])` equals all four defenses.
- `deck.test.ts`: "held face-down defenses of the picked level send the defense option to the other level" becomes **"held defenses don't move the defense option off its level"**. With common odds only and `["shield", "deflect"]` held, it gives `{shield, deflect}`.
- `deck.test.ts`: "holding every defense leaves the defense option with no card" becomes **"holding every defense, the defense option still gives one"**. It equals `new Set(defenses)`.
- `deck.test.ts`: "the streak never gives a common card, even with every uncommon and rare held" becomes **"with every uncommon and rare held, the streak gives only an uncommon defense, never a common card"**. It gives `{reverse, capture}`.
- `starting-hand.test.ts`: "no two copies in one hand" becomes **"no two copies of a card that isn't a defense in one hand"**.
- `starting-hand.test.ts`: "eight players each get their cards" asserts 2 cards per hand, with no repeated card that isn't a defense.
- `starting-hand.test.ts`: "two players may open with the same card, but never one player twice" is renamed **"two players may open with the same card"**.
- `playAgain.edge.test.ts`: "starting hands after play again are two cards with the shop off" (line 189) asserts 2 cards per hand, with no repeated card that isn't a defense.
- `streak.test.ts`: "a long run earns two cards" (line 107) asserts 2 cards, with no repeated card that isn't a defense.
- `createGame.replay.test.ts`: "no seed deals a copy…" becomes **"no seed deals a copy of a card that isn't a defense, more than three cards or any points (shop %s)"**.
- `shopBuy.edge.test.ts`: "holding three defenses, the defense option gives the fourth face down" becomes **"holding three defenses, the defense option still follows rarity and may give a copy, face down"**. The hand is `[down(shield), down(deflect), down(reverse)]` and the buy discards slot 1. Over seeds 1–60 the bought card is always a defense, face down, and both `capture` and a copy of a held defense come up.
- `card-steal.test.ts`: "The steal ends when the revealed cards are all held" becomes **"A revealed defense the thief holds can still be taken"**. Ana holds `[up(card-steal), up(shield)]` and Bruno `[down(shield)]`. After aim and let through, the phase is `choosingSteal`. Stealing Shield leaves Ana `[up(shield), up(shield)]` and Bruno `[]`.
- `card-steal.edge.test.ts`: "a card the thief holds face down can't be stolen even when the victim's copy is revealed" becomes **"a revealed defense can be stolen even when the thief holds the same one face down"**. Ana holds `[up(card-steal), down(shield)]` and Bruno `[up(shield), up(double)]`. Stealing Shield leaves Ana `[down(shield), up(shield)]`.
- `card-steal.edge.test.ts`: "a steal that finds nothing keeps the turn running and the revealed defense face up" becomes **"a steal with nothing to take keeps the turn running"**. `landAttack` runs with Card Steal reversed onto Ana. Ana holds `[up(double)]` and Bruno, the thief, holds `[up(double)]`. The phase becomes `turn`, Ana keeps her turn, there are no pause reasons and no marker, and Ana keeps `[up(double)]`.

### New

`deck.test.ts`:

- **"a held card that isn't a defense is still left out next to a held defense"**. A streak sweep with `["reverse", "x-ray"]` held contains `reverse` and never `x-ray`.

`hand.test.ts`:

- **"gives a second copy of a held defense"**. Hand `[down(shield)]`, then `giveCard` Shield. The hand is `[down(shield), down(shield)]`, with one `cardEarned` event where `fullHand` is false.
- **"a defense copy waits behind a full hand"**. A full hand that includes `down(reverse)` gets Reverse: one pending Reverse, hand unchanged.
- **"a second copy of a waiting defense also waits"**. With Capture already pending, `giveCard` Capture leaves two pending Captures with different ids.
- Kept and still passing: "never gives two copies of a held card" (Double) and "never gives a copy of a waiting card" (Curse).

`resolveIncomingCard.test.ts`:

- **"keeps a second copy of a held defense in place of the discard"**. Hand `[shield, double, x-ray]` with Shield pending. Discarding slot 1 gives `[shield, shield, x-ray]`, the new one face down, and nothing pending.
- **"keeps a defense copy in an empty slot"**. Hand `[reverse]` with Reverse pending. Slot 1 gives `[reverse, reverse]`.
- Kept and still passing: "never puts a second copy of a held card into the hand" (Curse).

`card-steal.test.ts`:

- **"A player whose only face-up cards are defenses the thief holds can be targeted"**. Ana holds `[up(card-steal), down(shield)]` and Carla `[up(shield)]`. `canTarget(state, "ana", "carla")` is true and `canPlay(state, "ana")` is true.
- **"Card Steal can be played when the only face-up cards to take are defenses the thief holds hidden"**. Ana holds `[up(card-steal), down(shield)]`, Bruno `[up(shield), up(shield)]` and Carla `[]`. `canPlay(state, "ana")` is true, and `canPlayCard(state, "ana", "card-steal")` is true.
- **"Only one of two revealed copies is taken"**. Bruno holds `[down(shield), down(shield)]`. After aim and let through, stealing Shield leaves Ana `[up(shield)]` and Bruno `[up(shield)]`.
- Kept and still passing: "A card the thief already holds can't be taken" (Double).

`redirect.test.ts`, describe `withoutPlayed`:

- **"takes out one copy, the first, when two are held"**. Bruno holds `[up(reverse), down(reverse)]`. `withoutPlayed(state, "bruno", "reverse")` leaves Bruno `[down(reverse)]`, and the others are untouched.
- **"leaves the hand alone when the card isn't held"**. The players are the same.

`duplicate-defenses.test.ts` (real cards):

- **"Reverse with two copies held spends one and keeps the other"**. Ana holds `[up(block)]` and Bruno `[down(reverse), down(reverse)]`. Ana plays Block on Bruno, and Bruno plays Reverse. Bruno is left with `[up(reverse)]`, the event is `attackRedirected` with `index: 0`, and Block lands on Ana.
- **"a second copy answers the same attack when it comes back"**. Ana holds `[up(block), down(reverse)]` and Bruno `[down(reverse), down(reverse)]`. The sequence is Block on Bruno, then Bruno Reverse, Ana Reverse, Bruno Reverse. Block lands on Ana, Bruno's hand is `[]`, Ana's is `[]`, and the chain has three links.
- **"Deflect with two copies held spends one"**. Three players: Ana holds `[up(block)]` and Bruno `[down(deflect), down(deflect)]`. Block on Bruno, then Deflect opens `choosingRedirectTarget`, and Bruno holds `[up(deflect)]`. Picking Carla hits Carla.
- **"a two-player Deflect falls back and the second copy answers it again"**. Two players: Ana holds `[up(block), down(deflect)]` and Bruno `[down(deflect), down(deflect)]`. Block on Bruno. Bruno's Deflect falls back on Ana, Ana's Deflect falls back on Bruno, and Bruno's second Deflect falls back on Ana. Ana holds no defense now, so Block hits her at once, with no countdown, and Bruno's hand is `[]`.
- **"Capture with two copies keeps the attack card and one Capture"**. Bruno holds `[down(capture), down(capture)]`. Block on Bruno, then Capture leaves Bruno `[up(capture), up(block)]`.
- **"two face-down copies of a defense look the same as any two defenses on the TV"**. Bruno holds `[down(shield), down(shield)]`. `publicView` gives Bruno `[{ faceDown: true }, { faceDown: true }]`, and the serialized view doesn't contain `"shield"`.
- **"a full-hand player earning a copy of a defense they hold is offered every slot"**. Ana holds `[down(shield), up(double), up(x-ray)]` and a pending Shield (`source: "streak"`) is built straight into `pendingCards`. `resolveIncomingCard` with discard 0, 1 or 2 each succeeds. The public `pendingCards` card is `{ faceDown: true }`.
- **"the same duplicate-defense chain replays to the same game"**. The Reverse ping-pong above, run twice, gives equal states.

## Stories

None. Lists of cards are keyed by index, so two copies render as they are.

## Risks and questions

- **Other unique-hand checks should pass, but check each once.** These tests also assert unique cards. Their hands or draws shouldn't give a defense copy, so they are expected to pass:
  - `actions/callLetter.edge.test.ts:584`
  - `actions/nextRound.edge.test.ts:640`
  - `actions/playerLeaves.edge.test.ts:119`
  - `actions/playAgain.edge.test.ts:180`
  - `getting/prize.edge.test.ts:158`
  - `getting/last-place.test.ts:372`
  - `resume.edge.test.ts:100`
  - `actions/shopBuy.edge.test.ts:174`

  If one fails and it belongs to a file another task owns, stop and report rather than edit it. For example, `resume.edge.test.ts` is owned by `shop-leave-rules` (todo).

- **Last place still gives away whether a player holds a defense.** It gives a defense to a player with none and a common card otherwise, so the table can tell which case it was. That is the scope's own rule in getting-cards.md, and decision 119 doesn't change it. It is noted here, not fixed.
- **Two identical defense buttons.** With two revealed Reverses, `AdminChoice` and `AttackCountdown` show two Reverse cards, and either plays the first copy. That works, but it is a visual state the design hasn't drawn. If the owner wants a story or a design for it, that belongs to a UI task, not here.
- **Outdated test names, left alone.** `deflect.edge.test.ts` line 889 and `reverse.edge.test.ts` line 147 still pass, but their names explain them with "since the deflector's own Deflect has left his hand". That reason is now moot. Those files aren't owned.

### Questions for the owner

None. Decision 119 answers every case found.
