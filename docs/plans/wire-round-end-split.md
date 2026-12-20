# Plan: wire-round-end-split

## Goal

In split mode, the TV shows the round's results as the single screen does, and the admin panel says how the round ended, with one gold button that starts the next round or opens the podium.

## Scope

- [rules.md](../scope/rules.md) (Turns, Round end, Game end), [screens.md](../scope/screens.md) (Admin layout, Admin keyboard, Round end and podium), and owner decisions 35, 81, 85 and 126.
- Design: `docs/design/screens/host-panel-round-end.html` and the answer in `inbox/dev/wire-round-end-split.md`. The owner approved the drawing (2026-12-19, told by the design session).

## Files owned

From the [roadmap](roadmap/wave-6.md), with stories: `src/screens/admin/moments/roundEnd.tsx` and `src/screens/tv/moments/roundEnd.tsx`.

**Additions the coordinator must accept:**

- `src/screens/RoundResults.tsx` (new) and `src/screens/single/moments/roundEnd.tsx`: one copy of the results for both screens.
- `src/components/RoundEnd/lines.ts` (new) and `RoundEnd.tsx`: its texts move out, unchanged, so the admin can use them.
- `src/screens/tv/TvScreen.stories.tsx`: only its outdated `RoundEnd` story, which goes.
- `src/screens/admin/AdminScreen.tsx`: one condition, owned by ui-admin-smaller (step 4).

`TvScreen.tsx` doesn't change (see "The word on the TV").

## Not included

- **The podium in split mode** (wire-podium, parked). After "Ver o pódio", the TV plays the podium scene and then shows the plain stage, and the admin's center is empty. Desfazer goes back.
- **The shop in split mode** (wire-shop, wave 7).
- **Keys and key hints** in the admin moment. It doesn't focus its button either.
- **Waiting for the TV's scene.** The button works at once, as on the single screen, and pressing it cuts the scene short.
- **Points or places per player** in the admin.

## The word on the TV

The TV needs no masked word. Results are hidden only while an earlier event of the same action plays. Only a called letter or an X-Ray puts an event before `roundEnded`, and both end the round as "completed", which has no `phase.revealed`. After a guess or "nobody", `roundEnded` comes first, so the opaque results cover the stage from the first frame. The single screen's masking is therefore unused, and step 1 removes it.

**Found by reading the code:** the stage's overlay paints itself with stone when its direct child has `texture-stone` (`src/components/Stage/variants.ts`). The single screen's results wrapper has that class, so the stone should cover the stage even while the results are hidden. `RoundEnd` draws its own stone, so the shared wrapper drops the class.

## Steps

### 1. One copy of the results

- `RoundResults` takes a `PublicView`. It returns `null` outside `roundEnd`; otherwise it draws the `data-part="round-end"` wrapper, `size-full` without `texture-stone`, around `RoundEnd` with the props the single moment passes today.
- The single moment uses it as its overlay and passes `view` to `SingleStage` unmasked.
- **Check:** confirm the stone problem first in `Screens/Single/RoundEnd` › `LetterThenCard`. Afterwards its stage stays visible through the letter and the card, and the other stories look as before.

### 2. TV

- The moment returns `RoundResults`, with no z-index: the full-hand choice (`z-10`) and card details (`z-20`) stay above it.
- Remove the old `RoundEnd` story from `TvScreen.stories.tsx`.
- **Check:** the TV stories below.

### 3. Admin

- `lines.ts` exports one function that takes the end, the players and the last-place ids, and returns the title, the detail and the last-place line. `RoundEnd` uses it and looks the same.
- The moment returns `null` outside `roundEnd`, while `view.cardDetails` is open and while `view.pendingCards` has a card, as `afterMiss.tsx` does.
- It shows the title, then the last-place line, or else the detail, or else no subtitle and no gap. Long text wraps, and a long name breaks instead of being cut.
- The gold button has a play triangle and dispatches `nextRound`. Its label is `screen-single.toPodium` when `view.afterRound.podium`, otherwise `screen-single.nextRound`. Its look is a local `tv()`, as in `undo.tsx`, with decision 35's disabled look.
- Use `AdminCenter` and design's "old panel" sizes. Swap to `AdminMoment` and the responsive sizes only if ui-admin-moments-smaller lands first.
- **Check:** the admin stories below.

When the button is off or hidden:

| State                      | Engine's answer to `nextRound` | Admin                                                                              |
| -------------------------- | ------------------------------ | ---------------------------------------------------------------------------------- |
| Card details open          | Refuses                        | Moment hidden                                                                      |
| Card waiting, game goes on | Refuses                        | Moment hidden                                                                      |
| Card waiting, game over    | Accepts, dropping the card     | Moment hidden: the choice comes first, as on the single screen, then "Ver o pódio" |
| Menu or word peek          | Accepts                        | Disabled, as design asks and as the single screen does (`isCovered`)               |
| Host's pause               | Accepts                        | Disabled, with "Continuar" (below)                                                 |

### 4. "Só você vê a palavra"

Hide the label in `AdminScreen.tsx` while the phase is `roundEnd`. Use `invisible`, so the word doesn't move when hints are off.

ui-admin-smaller is rewriting this file, so it should add the condition on its own branch. If it merges without it, this task adds it after merging `main`. Don't edit the old version here.

## Already true, no work needed

- With `turn: null`, `nextPlayer` is `null`, so no row is highlighted or marked "Próximo".
- Desfazer is enabled, except while card details are open (decision 93).
- The admin's word is fully open and flat.

## Stories

There is no engine change, so the stories are the checks. Live ones run `reduce` with a fixed seed.

**Admin** (`Screens/Admin/RoundEnd`):

- `Guessed`: the title and last-place line; Enter and Space send nothing, and there is no key hint.
- `Completed`: the last-place line wins over the detail.
- `CompletedLastRound`: the detail, with and without the name of who found the last letter, and "Ver o pódio".
- `Nobody`.
- `GuessedGuesserLeft`: the title without a name.
- `GuessedLastRound`: no subtitle, and "Ver o pódio".
- `LastPlaceTie`: eight players, one with a long name; nothing is cut.
- `CardWaiting` and `CardWaitingLastRound`: only the discard choice shows. After it, the second shows "Ver o pódio".
- `UnderDetails`: hidden, and back after closing.
- `UnderMenu` and `UnderPeek`: the button is disabled and sends nothing.
- `PausedByHost`: the button is disabled and sends nothing. "Continuar" clears the pause, goes away and enables it.
- `NextRound`: the button starts the next round and the turn controls show.
- `NextRoundFullHand`: the last-place player's hand is full, so the discard choice shows first. After it, the next round goes on as the engine decides.

**TV** (`Screens/TV/RoundEnd`):

- `Guessed`: the turned letters are raised with "+2".
- `Nobody`: raised, with no "+2".
- `Completed`: flat.
- `TwoRows`: a long phrase.
- `GuessThenCard`: the word and points, then the card.
- `LetterThenCard`: as on the single screen, also checking that the overlay has no stone background while the results are hidden.
- `NoLeak`: face-down defenses in hand and one waiting; no defense id or name in the page.

**By hand:** in `pnpm dev`, split mode, with the admin and TV tabs open, finish a round by a guess and one by its last letter, starting the next each time, then finish the last round. Also start a round, pause and press Ctrl Z: the round end isn't stuck.

Finish with the four checks in AGENTS.md.

## Owner decision (2026-12-19)

**The button is grey while the game is paused**, as in the approved drawing. The admin has no other way to resume at a round end, and a pause can reach one: start a round, pause, then undo. So while `pauseReasons` has `manual`, the moment also shows the "Continuar" button that `incomingCard.tsx` shows in the same case, which clears the pause. Disable with `heldByHost`, which covers the menu, the word peek and the pause.
