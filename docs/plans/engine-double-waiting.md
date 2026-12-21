# Plan: engine-double-waiting

## Goal

The views say which slot a waiting Double came from and how much it multiplies, and events say when one is played or ends outside a letter. Nothing changes on screen until `ui-double-waiting` and `anim-double`.

## Scope

- [cards.md](../scope/cards.md): Double, X-Ray and the Hand rules. [screens.md](../scope/screens.md): "Clicking any card opens a modal".
- [Owner decisions](owner-decisions.md) 105 to 108.

## Files owned

Tests beside a file are included. `E/`, `K/`, `A/` and `AN/` are the roadmap's abbreviations.

- `E/types.ts`, `E/view.ts`
- `K/double.ts`
- `A/playCard.ts`, `A/cardDetails.ts`
- `AN/index.tsx` (the two new `fileFor` entries only)

**Depends on:** card-double, wire-card-play, engine-word-value (all merged).

**Overlap:** `anim-shop-skip` (wave 8) edits another line of `AN/index.tsx`.

## Not included

- Anything visible, or a new field on the letter events.

## State

Today each waiting Double is an `ActiveEffect` in `state.effects`, with no trace of the slot it came from. New in `types.ts`:

- **`CardPlay.index?` and `ActiveEffect.slot?`:** the hand index Double was played from. Both are optional, for other cards and saved games. A missing `slot` counts as 0.
- **`PublicPlayer.waitingDouble: { slot: number; times: number } | null`:** built from the player's effects. `slot` is the first Double's, and `times` is 2 for one, 4 for two, 8 for three.
- **`CardDetails`** gains `{ kind: "waiting"; owner: PlayerId }`.
- **`PublicView.lastCard: CardId | null`:** the card of the last action when it was `playCard`, or `null`.
- **`GameEvent`** gains `doublePlayed { player }` and `doubleEnded { player, scored: boolean }`.

**Both view fields are required.** No story or test writes a whole `PublicPlayer` or `PublicView` by hand: `PlayerPanel.stories.tsx` and the animation stories spread `publicView`'s result, and `view.test.ts` compares only picked fields.

**No leak.** Double is always face up and `playCard` refuses defenses, so `lastCard` can't name a face-down card. Nothing new carries the word or a guess.

**How each ending is told apart:**

- **A letter, or an X-Ray that scores:** no Double event. `waitingDouble` goes from set to `null`, and `letterRevealed.points` is above 0 for a hit and 0 for a cursed letter. `letterMissed` is a miss.
- **An X-Ray that scores nothing:** `waitingDouble` stays, unless it shows the last hidden letter and ends the round.
- **A right word guess:** `doubleEnded` with `scored: true`, before `roundEnded`.
- **A wrong word guess, or a turn that ends with it unused:** `doubleEnded` with `scored: false`.
- **The round ends another way, or the turn player leaves:** no event. Design wants no drop at a round end, and a leaver's effects go with them.
- **Undo:** the list of events is empty, so the restored state just shows.

**Who waits for the scene.** `useRevealing` sees only the new view, so `doubleEnded` tells it to wait. Letters need nothing: the Double's moves fit inside the letter's scene. `anim-double` builds both.

## Steps

### 1. Types and views

- Add the types above, except the `CardDetails` kind: it breaks `cardDetails.ts` until step 3.
- Export `waitingDouble(state, player)` from `double.ts`, and use it in `publicView`.
- Add both kinds to `fileFor`, pointing to `"anim-double"`. The queue skips a file that doesn't exist, so nothing plays yet.
- **Check:** the typecheck passes without touching any story.

### 2. Playing and ending

- `playCard` passes the hand index to `play` only for cards that need nothing. Stored phases keep their shape, so old saves still load. The exact `play` arguments in `playCard.test.ts` need the index.
- `double.ts` stores `slot` and emits from `play`, `scoreGuess`, `guessMissed` and `turnStart`, once however many Doubles end, and never when none waits. `spend` stays silent, because letters and X-Ray call it.
- **Check:** the existing Double, X-Ray and Second Chance tests still pass unchanged.

### 3. Details

- Add the `waiting` kind to `CardDetails`, and to the union in `types.test.ts`.
- `openCardDetails` accepts the waiting card, resolves it to a face-up Double, and refuses when that player has none waiting.

After each step, run the four checks in AGENTS.md.

## Tests

**Playing and the views**

- Playing Double from index 1 stores slot 1 and emits one `doublePlayed`.
- One waiting gives `times` 2, two give 4 with the first slot, and none gives `null`. Only its owner has it.
- An effect saved without `slot` gives slot 0.
- Double, then a Card Steal that takes another Double: one in hand, one waiting, and at most three cards in all.
- Reading `wordValue` with one waiting adds no event to the view or the state.
- `lastCard` is Double after playing it, and `null` after a letter.

**Word guesses and turn ends**

- Right guess: `doubleEnded` scored, then `roundEnded`.
- Wrong guess: one `doubleEnded`, not scored. The same when it ends the round, before `roundEnded`.
- Passed turn: one `doubleEnded`, not scored, also with two waiting.
- Passed turn with none waiting: no event.
- The turn player leaves with one waiting: no `doubleEnded`, and no effect left.
- An X-Ray that scores nothing shows the last hidden letter, so the round ends: no `doubleEnded`, and no effect left.

**Letters and X-Ray**

- Right, wrong and cursed letters, and an X-Ray that scores: no `doubleEnded`, and `waitingDouble` is `null`.
- An X-Ray that scores nothing: `waitingDouble` is unchanged.
- A cursed letter on the star: it uses up the Double, scores 0, and still gives the star's card.
- A wrong letter, then Second Chance: `waitingDouble` stays `null`.

**Attacks**

- A Block sent back by Reverse hits the turn player while a Double waits: it stays, in its slot.
- A Card Steal sent back by Reverse hits the turn player: the waiting Double can't be taken, and stays.

**Details**

- They open for a waiting Double as a face-up card, and are refused when none waits.

## Risks and questions

- **The three-card limit holds by arithmetic.** Each waiting Double has left the hand, and a steal or Capture only refills the place of the card it used. A letter that uses up the Double can earn a card in the same action, after the Double's place is free.
- No open questions.
