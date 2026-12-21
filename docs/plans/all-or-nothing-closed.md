# Plan: all-or-nothing-closed

## Goal

When Tudo ou nada can't be played, the host panel says why under the greyed Jogar, and the single screen beside it. A played bet stays lifted in the hand on the TV and the single screen, and in the host's card row as "Valendo". When the limit closes, it drops and goes grey, and "Vale" falls to the normal value.

## Scope

- [cards.md](../scope/cards.md), All or Nothing. [screens.md](../scope/screens.md), Word value. [Owner decisions](owner-decisions.md) 47, 59, 109 and 156, plus the owner's answer of 2026-12-20: a played bet that drops is shown too.
- Design: `docs/design/screens/all-or-nothing-closed.html`, with the answer in `inbox/dev/all-or-nothing-closed.md`. Lift and places come from `tv-double-waiting`, and the host row from `host-panel-responsive-double`.
- [Roadmap task](roadmap/wave-7.md).

## Split

The work is planned as three tasks, in this order. Stories next to an owned file are included.

### engine-bet-view

- **Files owned:** `E/types.ts` (three fields, plus the `slot` comment), `E/view.ts` (two lines), `K/all-or-nothing.ts`, `K/double.ts` (`slot` only), `A/cardDetails.ts`, `K/all-or-nothing.view.test.ts` and `K/all-or-nothing.view.edge.test.ts` (new), `E/winners.ts` (the podium drops the bet), `C/StageFooter/wells.ts` (`placesOf` only), and one story each in `C/StageFooter/` and `C/AdminTurn/`. It doesn't touch `E/view.test.ts`.
- **Depends on:** `engine-card-play-time`, which shares `E/types.ts` and `E/view.ts`. It merges first, and this task rebases on it.

### all-or-nothing-closed (this id)

- **Files owned:** `C/AdminTurn/` (the reason only), `C/HostControls/` (a note beside an action), `S/cardPlay.ts`, `S/single/moments/cardDetails.tsx`, `S/admin/moments/cardDetails.tsx`, `S/admin/moments/turn.tsx` (the `closedReason` prop only), `S/admin/AdminScreen.stories.tsx` (one story), `src/i18n/pt-BR/all-or-nothing-closed.ts` (new), `src/fixtures/all-or-nothing-closed.ts` (new), `docs/scope/screens.md` ("Word value" and a new bullet after it), `docs/scope/cards.md` (one line after the card list)
- **Depends on:** engine-bet-view

### ui-bet-waiting

- **Files owned:** `C/StageFooter/`, `C/AdminTurn/`, `S/moment.ts`, `S/admin/moments/turn.tsx`, `S/single/SingleScreen.tsx`, `S/tv/TvScreen.tsx`, `S/single/moments/betWaiting.stories.tsx` (new), `S/tv/TvScreen.stories.tsx`, `S/admin/AdminScreen.stories.tsx`, `S/single/moments/cardPlay.stories.tsx` (a played bet stays in the hand), `src/fixtures/anim-double.ts` (a bet and the Double's well in its game), `src/i18n/pt-BR/ui-bet-waiting.ts` (new: "Vale normal" and the first hint; "Valendo" and "Metade da palavra já aberta" are reused), `AN/motion.ts`, `AN/Before.tsx`, `AN/index.tsx` (`useHiddenCards` only), `AN/anim-letter.tsx` and its timing, `AN/anim-double.tsx`, the stories of the animations below, `E/actions/cardDetails.ts` (a played bet shows no rounds left) with its test, and the `waiting` line in `AN/anim-card-play.tsx`, `anim-ban-letter.tsx`, `anim-remove-letters.tsx`, `anim-earn-card.tsx` and `anim-cancel-play.tsx`
- **Depends on:** engine-bet-view, and all-or-nothing-closed (same file: `C/AdminTurn/`).
- **Shares `anim-cancel-play.tsx`** with card-cancel-window, on different lines. Whichever merges second rebases.

## Not included

- No motion when the bet is played or ends: it appears lifted and disappears, as Double did before `anim-double`. That is a later task.
- No reason when Jogar is greyed for a pause.
- No TV change for case 1.

## Steps

Run the four checks in AGENTS.md after each step.

1. **engine-bet-view.** Each waiting card stores a `slot`. A held card at index `i` sits in the `i`-th well not taken by a waiting card. A card played from index `i` stores that well as its `slot`. A second Double takes the first Double's well. A closed bet keeps its well. A missing `slot` counts as 0, and if two waiting cards share a well, the bet takes the next free one. With only Doubles, nothing changes. Add the fields and selectors in State. Check: the new tests, with the existing Double and Tudo ou nada tests unchanged.
2. **all-or-nothing-closed.**
   - `AdminTurn` takes `closedReason` and draws it centered under Tudo ou nada's greyed Jogar (Share 13 px, `brass-305`).
   - Three texts, one at a time, with the same look and place on each screen: "Metade da palavra já aberta" (`half`), "Já tem um valendo" (`active`), "Sem pontos nesta rodada" (`noPoints`).
   - The line's height is kept while the card is held, so nothing moves when the reason appears. Jogar's disabled look and the reason fade over 0.2 s, and fade back when the reason goes away.
   - `useCardPlay` returns the reason only for a Tudo ou nada in the hand (`kind` `"hand"`), never for a waiting bet. The admin card details draw it under their Jogar. The single card details pass it as a `note` on Jogar's `HostAction`, drawn beside it: 16 px to its left, right-aligned, in one line (Share 18 px). The bar stays 90 px and no button moves, and in a narrow window the status text gives way first.
   - Scope text, word for word (card-cancel-window edits other bullets of screens.md):
     - screens.md, "Word value" becomes: "**Word value:** "Vale" shows what a correct word guess would score right now: double the hidden letters, with the guesser's active Doubles and All or Nothing counted. An All or Nothing played while more than half of the word was hidden stops counting once half or less is hidden. Toll doesn't lower it. During a Cut In guess it is the cutter's score, without the turn player's All or Nothing (owner decision 109)."
     - screens.md, new bullet after it: "**All or Nothing closed:** when the turn player's All or Nothing can't be played because of the word limit, a bet already on or the round points, the host panel's card row and card details say why under the greyed Jogar, and the single screen's card details beside it: "Metade da palavra já aberta" when half or less of the word is hidden, otherwise "Já tem um valendo" when they already have one on, otherwise "Sem pontos nesta rodada". A played All or Nothing stays lifted in its player's hand until the word guess or the end of the turn, and the host panel marks it "Valendo". Once half or less of the word is hidden, it drops and greys, the host panel reads "Vale normal", and "Vale" falls to the normal value. The host's hint under the row reads "Tudo ou nada vale até o fim da vez", then "Metade da palavra já aberta" once closed. A played bet's details show Jogar greyed with no reason."
     - cards.md, after the card list: "All or Nothing, once played, lasts until its player's word guess or the end of their turn. The "more than half hidden" limit is checked again at the guess (owner decision 47): below it, a correct guess scores normally and a miss wipes nothing, though it still counts as a wrong guess. How the screens show it: [screens.md](screens.md), All or Nothing closed."
   - Check: the AdminTurn and both cardDetails stories.
3. **ui-bet-waiting, plumbing.**
   - `wells.ts` takes `Waiting = { double, bet }`, built by `waitingOf(player)`, and `HandPlace` adds `"bet"`. There are `max(3, held + waiting places, highest waiting slot + 1)` places, five at most, so a card waiting past the held ones is always drawn.
   - `moveHand` and `sizeName` work between any two of three, four and five places, also when a letter earns two cards at once. A first Double changes no place, so `anim-double` moves the hand only for a second one.
   - Every call site passes `waitingOf(player)` for the hand: `Before`, `motion` (`HandChange`, `handWell`, `leftFrom`, `moveHand`), `useHiddenCards` (it also skips `waiting-bet`), the five one-line animations, `anim-double`'s hand change and `anim-letter`'s hand.
   - Uses that are about the Double's own scenes keep `.double`: `anim-double`'s `second`, `anim-letter`'s `waited` and `used`, and `useBeforeLetter`'s `hasDouble`, since the bet has no exit drop to wait for.
   - Nothing looks different yet, except that the bet's place is always the empty one. Check: all `Animations/*` stories pass unchanged.
4. **ui-bet-waiting, visuals.**
   - `HandSlots` lifts the bet like the Double's pile (`data-part="waiting-bet"`), with no badge, and lit above the scrim while the player types. With a Double too, each is lifted in its own place.
   - Five places share the hand's width with the same 12 px gaps, so each is 108.6 px wide (the design says about 112), with the name a size smaller.
   - A closed bet is drawn settled: 8 px up, `saturate(.3) brightness(.7)`.
   - `AdminTurn` draws it in the row with a disabled "Valendo", or "Vale normal" once closed. It is 8 px up like the Double, and once closed it only goes grey there, over 0.4 s. The hint reads "Tudo ou nada vale até o fim da vez", then "Metade da palavra já aberta", under the Double's hint. Five places fit in one row down to a 360 px center; narrower, they take two rows, so no name is cut.
   - `handDetails` maps `"bet"`, and its details show Jogar disabled. `moveHand` keeps the bet's lift while resizing.
   - Check: the StageFooter, AdminTurn, TV and single stories.
5. **ui-bet-waiting, the closing beat.** In `anim-letter`, which also plays X-Ray's letter, when the bet was open before the letter and is closed after it, the real bet moves from lifted to settled over 0.4 s, starting when the info line shows the new "Palavra vale". Under reduced motion it jumps. Check: `Animations/Letter`, then the whole `pnpm test:stories`.

## State

- `PublicPlayer.waitingAllOrNothing: { slot: number; closed: boolean } | null`. `closed` means half or less of the word is hidden, so the guess counts as normal. This is public, since the hidden count already is.
- `HostView.allOrNothingClosed: "half" | "active" | "noPoints" | null`, for the turn player. One at a time, in that order: half or less hidden, a bet already on, no round points. It goes back to `null` once the bet is used up and nothing else blocks. It is `null` with no round or turn.
- `CardDetails` `waiting` gets `card?: "all-or-nothing"`. A missing `card` means Double, as in older saves.
- The `ActiveEffect.slot` comment says it is the well of a Double or a bet.
- Selectors `allOrNothingClosed` and `waitingAllOrNothing` live in `K/all-or-nothing.ts`, and `waitingWell` lives in `K/double.ts`.

## Tests

- **Above the limit:** 5 of 9 hidden and 2 round points give `allOrNothingClosed` `null`.
- **Exactly half:** 4 of 8 hidden with points give `"half"`.
- **No points:** 6 of 9 hidden and 0 points give `"noPoints"`.
- **Both:** 4 of 9 hidden and 0 points give `"half"`.
- **A phrase:** spaces and hyphens don't count.
- **No round or turn:** `null`.
- **Mid-turn (decision 156):** a correct letter that leaves half hidden turns `null` into `"half"`, and Tudo ou nada leaves `playable`.
- **The bet in the views:** played from index 1, it shows `{ slot: 1, closed: false }` in `publicView` and `hostView`.
- **Slots:**
  - A Double waiting in well 0 and the bet played from index 0 give the bet slot 1. The other order gives the Double slot 1.
  - A bet in well 1 and a Double from index 1 give the Double well 2.
  - A second Double while a bet waits joins the first Double's well.
  - A Double played after the bet closes skips the bet's well.
  - An old save with no `slot` gives 0, and a bet sharing that well moves to the next free one.
- **The limit closes:** `closed: true`, the effect stays, and `wordValue` is twice the hidden letters.
- **With a Double (decision 59):** `wordValue` is ×6, and ×2 once the bet is closed.
- **Cut In:** during another player's guess, `wordValue` leaves out the turn player's bet, and the bet stays shown.
- **The guess uses it:** right or wrong, the field is `null` afterwards. "A miss once half or less is hidden wipes nothing" already exists in `all-or-nothing.test.ts`.
- **Second Chance:** after a saved wrong guess, a second Tudo ou nada gets its own slot.
- **The turn or round ends:** a wrong letter, `passTurn` or the round end clears it. `passTurn` with its details open closes them and releases the pause.
- **Leaving:** the owner leaves on their turn with the bet's details open. The field and the details are gone, and the pause is released.
- **Details:** they open the bet and are refused without one. An old save with no `card` opens the Double. With both waiting, opening one then the other switches.

## Stories

- **all-or-nothing-closed:**
  - `AdminTurn`: half, active, no points, closing mid-turn and clearing (a rerender adds or removes the reason with nothing moving), and the narrow widths with three and four places.
  - `AdminScreen`: the real card row, where one letter clears "Sem pontos nesta rodada" and the next closes it at half.
  - Single and admin `cardDetails`: half, active, no points, and both. Also a waiting bet with the limit closed: its details show Jogar disabled and no reason.
- **ui-bet-waiting:**
  - `AdminTurn`: active ("Valendo", the hint, "Vale 24"), dropped ("Vale normal", "Vale 8"), closing and reopening, beside a Double, and five places at 300 to 1600 px.
  - `StageFooter`: active, dropped, beside a Double, four and five places, and typing.
  - `TvScreen` and `betWaiting`: active, dropped, beside a Double, five places, and on the single screen the details with Jogar disabled.
  - `Animations/Letter`: the closing drop, by a letter and by X-Ray, undone, beside a Double, as the fifth place opens, and with reduced motion.
  - `Animations/EarnCard`: a card landing beside a bet, and in the fifth place.
  - `Animations/Double`: a Double into the fourth place after a bet, and a second one from five places. `CardPlay`, `RemoveLetters` and `CancelPlay`: from or back to five places.

## Risks and questions

Design answered (owner-approved, `inbox/dev/all-or-nothing-closed.md`):

1. A bet beside a waiting Double: each lifts in its own place, the "×2" badge only on the Double. "Palavra vale" counts both (×6). On the host, both hints show, the Double's first. When the limit closes, only the bet drops and greys.
2. Five places: no cap. All places shrink evenly to fit, about 112 px instead of 136 at stage size, with the label one size smaller, on the TV, the host's card row and the single screen. Each lifted card stays in the place it was played from, as step 1's `slot` does, and the held cards fill the other places in hand order. A lifted card never moves sideways. The host's hints still show the Double's first.
3. A third reason, "Já tem um valendo", for a second Tudo ou nada while one is on: `allOrNothingClosed` is `"active"`, between `"half"` and `"noPoints"`. all-or-nothing-closed shows it like the other two, and it fades out when the bet is used up and nothing else blocks.
