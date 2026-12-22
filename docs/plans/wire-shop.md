# Plan: wire-shop

## Goal

With the shop on, the shopping round before each round from round 2 on can be seen and played. The TV shows the buyer, the four options, the hand and the ring. The host buys, discards with a full hand, goes back or skips, in the admin panel or on the single screen, and each new buyer gets the turn's pop. A broke player's turn waits for Pular, and the "nobody can buy" notice waits for Continuar.

## Changes for owner decision 215

Re-check only these:

- **Depends on shop-leave-rules,** which names the broke turn's view, the notice's view and the notice's action. Until its plan is approved they are written here as `<broke turn>`, `<notice>` and `<shop-leave-rules action>`.
- **The broke turn** (steps 2 and 3): the normal shop controls, no clock, only Pular enabled.
- **The notice** (steps 2 and 3): a Continuar that sends `<shop-leave-rules action>`.
- **The pop** (step 4) keys on the shoppers left in the phase, not on a timer or event id. That way a broke turn, which has no countdown, and a shopper leaving on their own turn, which emits no event, both pop. The scope settles that a broke turn pops: "each new buyer" in Done when, "The shop's buyers will use the pop too" in sounds.md, and 215's normal turn.
- **The gate** (steps 1 to 3): `openShop` adds no `shop` phase when nobody can pay (`G/shop.ts:48`), so the moments show while the phase is `shop` or the view shows `<notice>`. Re-check this once shop-leave-rules is approved.
- **The resting notice** (steps 1 and 3): the TV and the single screen draw it from `<notice>` while it waits, as the last-place moment does, so a reload still shows it. anim-shop-skip only animates its arrival (main 996f369).
- **The single screen's Continuar** sits above the animation layer, so anim-shop-skip's held veil never covers it (main 996f369).
- **The manual check, the stories and the tests** gain the broke turn, the notice and the leave. `BrokeWait` is dropped.
- **Q1** now asks only about the last buyer's scene. **Q2** also covers the notice's Continuar.

The changes since the first review (7ec4fd8) were reviewed already: the one-press undo through `followUp`, the admin's lack of keys, `AdminShop`'s `onResume`, the single screen's Desfazer, and the pop.

## Scope

- [getting-cards.md](../scope/getting-cards.md), Card shop.
- [rules.md](../scope/rules.md), Turns: shop choices are refused under the pause, the menu and the peek.
- [screens.md](../scope/screens.md), Undo and Admin keyboard.
- Owner decisions 82, 116, 142 and 215 (215 replaces 100).
- The host panel and single screen paragraph of `inbox/dev/anim-shop-skip.md`: normal button styles, nothing new drawn.
- Design: `tv-shop`, `host-panel` and `single-screen` "Rodada de compras", plus [sounds.md](../design/sounds.md), The turn change.

## Files owned

The roadmap gives `{3}/shop.tsx` and their stories. The plan also needs these files, which aren't in the row (see the roadmap changes):

- `S/single/moments/fallbacks.stories.tsx`: remove `ShopSkip`, `ShopFullHand`, `shopping` and the `shop` import, which fail once the shop is wired.
- `C/AdminChoice/AdminChoice.tsx`: only `AdminShop`'s `onResume`.
- `src/storage/history.ts`: only `followUp` and its comment, plus a new `src/storage/history.test.ts` beside it.
- `src/sounds/cues.ts` and `cues.test.ts`, `src/hooks/useSounds.ts`, and the shop-buyers line of `docs/design/sounds.md`.

**Depends on** the roadmap's list plus shop-leave-rules, for `<broke turn>`, `<notice>` and `<shop-leave-rules action>`.

## How a choice dispatches

`player` is the entry in `view.players` at `phase.order[phase.index]`. `full` means the hand is at `config.handSize`.

- **Choose:** `shopChoose(o)`, then `shopBuy` too unless `full`.
- **Discard `i`:** `shopBuy({ discard: i })`.
- **Voltar:** `shopChoose(null)`.
- **Pular:** `shopSkip`.
- **Continuar on the notice:** `<shop-leave-rules action>`.

On a `<broke turn>` the options are already disabled, since they cost too much, and the timer passed is `null`, so no ring shows. Pular is the only enabled control.

Both components get `option={full ? phase.option : null}`, so a choice left over from a refused `shopBuy` doesn't hide the options.

## Steps

Each moment uses the outer/inner split of `S/single/moments/turn.tsx`. Each shows while the phase is `shop` or the view shows `<notice>`.

1. **TV:** `S/tv/moments/shop.tsx`.
   - When the phase is `shop` and the buyer is found, it renders `Shop` with no handlers in `Stage`'s overlay.
   - On `<notice>` it draws the notice at rest, the last frame of `lj_ninguem`, as `lastPlaceCards.tsx` draws its moment, so a reload shows it.
   - Check it against `tv-shop.html`.
2. **Admin:** `S/admin/moments/shop.tsx`.
   - In the `shop` phase it shows while `cardDetails` is `null` and no card waits. It renders `AdminShop`, which already uses `C/AdminMoment/`, with `nextRound={view.roundNumber + 1}`.
   - `locked` is on under any `heldByHost` reason. Continuar (`onResume`, drawn as `ResumeButton` before Voltar) shows only under `manual`.
   - On a `<broke turn>` it is the same `AdminShop`, as above.
   - On the `<notice>` it shows an `AdminMoment` with the shop's title and a `ResumeButton` that sends `<shop-leave-rules action>`, with no new text, since the TV carries the notice.
   - It binds no keys. Check it against `host-panel.html`.
3. **Single screen:** `S/single/moments/shop.tsx` replaces the fallback.
   - It uses `SingleStage` with `inert={isCovered(view)}`, and it binds its keys only while `!isCovered(view)`, with `capture: true`.
   - **The board:** `Shop` with the handlers, and `onOpenCard` going to `onCardClick`.
   - **The line:** the four options, disabled when they cost too much, then Pular (Esc). At the discard step the line shows `ui-shop.whichLeaves`, Voltar and Pular. `undoAction` comes last, before the menu.
   - **A `<broke turn>`:** the same line, with the options disabled and Pular (Esc) enabled.
   - **The `<notice>`:** the board draws the notice at rest, as on the TV. The line holds only a Continuar button that sends `<shop-leave-rules action>`, with no key (Q2). It sits above the animation layer, so anim-shop-skip's held veil never covers it.
   - **Under `manual`:** `PausedLine` replaces the line, Space resumes, and the board gets no handlers, as in `incomingCard.tsx`.
   - Add `shopBuy` to `followUp`, and make its comment name the shop's purchase next to the card play. Clean up `fallbacks.stories.tsx`.
4. **Sound:**
   - **The pop:** `buyerSounds(before, view, reduced)` in `cues.ts` gives one `turn-change`, never with `turn-slide`. It plays when `view` is in the `shop` phase and either `before` is in `roundEnd` (the shop opened) or `before` is in `shop` with more shoppers left (`order.length - index`) than `view`. A skip, a purchase and a leave on one's own turn all lower that count. An undo to an earlier buyer raises it, an undo from round 2 comes from a round phase, and a pause or a reload changes nothing, so all of them stay silent. It plays at the sum of `secondsToRound` over `view.events`, which is 0 after a leave. `useSounds` plays it from its own layout effect, keyed on the buyer, and keeps its stop function. Update the line in sounds.md.
   - **By hand in `pnpm dev`:** play a single-screen game with the shop on and three players, one of them broke. The last-place card comes first. The broke player's turn has no clock and waits for Pular. One player leaves on their turn, and the next one pops. One player buys, one lets the time run out, and round 2 starts. Then one Desfazer press undoes the purchase. In a second game where nobody can pay, the notice waits for Continuar, on the admin and on the single screen.
   - **Ask the owner before playing anything.** They buy a card and listen to `card-arrive`, with `card-turn` 0.1 s later. Any change is a follow-up in sound-card-arrive's files.

**Check:** `pnpm typecheck && pnpm lint && pnpm format:check`, `pnpm test:run src/sounds src/storage`, and `pnpm test:stories` with the three `shop.stories.tsx` files and `fallbacks.stories.tsx`.

## Tests

In `src/storage/history.test.ts`, built like the undo in `E/cancelWindow.edge.test.ts` (`reduce`, `noHistory`, `followUp`, `restore`):

- **A purchase undoes in one press:** `shopChoose`, then `shopBuy`, add one history entry, and restoring it gives the state from before the choice.

In `cues.test.ts`:

- **Each new buyer pops once their scene ends:**
  - The first buyer pops when the shop opens.
  - After a skip, the next buyer pops at the sum of `secondsToRound` over the action's events, which is 0 today. The test asserts the sum rather than 0, so it still holds once anim-shop-skip gives skips a length.
  - After a purchase it pops at `boughtSeconds`, or at `shopHold` with reduced motion.
  - A broke player's turn pops too, though it has no countdown.
  - When the buyer leaves on their own turn, the next buyer pops at once.
  - None of them gets `turn-slide`.
- **An undo in the shop is silent,** to an earlier buyer, from round 2 back into the shop, and from the shop back to the round end.
- **The same view twice is silent,** as on a reload.
- **A pause and resume in the shop is silent,** since the buyer stays the same.
- **The round after the shop gets `round-start` and no pop,** also after the notice's Continuar.

## Stories

The shop countdown starts at first render, as in `Fresh` in `AdminScreen.stories.tsx`.

- **TV `Main`:** the hand holds a face-down defense. Nothing on the screen shows its id, and there are no buttons.
- **Admin `Options`:** Incomum sends `shopChoose` and then `shopBuy`. There are no chips and no `aria-keyshortcuts`, and `1` and Esc send nothing.
- **Admin `Discard`:** a card sends its index, and Voltar sends `shopChoose(null)`.
- **Admin `CarriedPause`:** Continuar resumes, and the choices are disabled.
- **Single `Options`:**
  - The board's Incomum and the line's Comum each send a purchase.
  - Desfazer comes last before the menu, and Ctrl Z sends `undo`.
- **Single `Discard`:** a red mark sends the discard, and Voltar sends `shopChoose(null)`.
- **Single `UnderPeek` and `UnderMenu`:** the stage is inert, and Esc sends no `shopSkip`.
- **Single `CarriedPause`:** Continuar shows, Space resumes, and the board has no buttons.
- **`BrokeTurn` on the admin and the single screen:** no ring, every option disabled, and Pular sends `shopSkip` (Esc too on the single screen).
- **`Notice` on the TV, the admin and the single screen:** the resting notice shows from the view alone, Continuar sends `<shop-leave-rules action>`, and nothing else is enabled.
- **If Q1 is answered as recommended, `LastScene` on both:** every choice is disabled while the last purchase's scene plays.

## Open questions for the owner

- **Q1. Lock the shop choices while the TV still plays the last buyer's scene?** Decision 215 removed the broke scenes' held clock, but the phase still points at the next buyer as soon as a purchase or skip ends, while the TV plays its `shopBought` or skip scene. The host could buy for a player the TV doesn't show yet.
  - **Recommended:** lock on both host screens while `useRevealing(view)` is true, as `incomingCard.tsx` does.
  - **Alternative:** no lock. The cost is a choice made before the TV shows the buyer.
- **Q3. Does "Space doesn't work in the shop" (the row's Done when) mean the admin only?** The single screen's `PausedLine` resumes with Space, as `incomingCard.tsx` does.
  - **Recommended:** yes. Space resumes on the single screen, and the admin uses its Continuar button.
- **Q2. Digit keys on the single screen's shop?** The design draws 1 to 4. Decision 136 left open whether "no shortcuts" covers other tasks, and decisions 141 and 175 removed digit keys elsewhere.
  - **Recommended:** only Esc, for Pular, with no digit keys or chips. The notice's Continuar gets no key either.

## Risks

- `anim-shop-skip` also edits `secondsToRound` in `cues.ts`. Its scene lengths will then delay the pop as they should, but the two tasks share the file.
- The resting notice's text lives in `src/i18n/pt-BR/anim-shop-skip.ts`, which anim-shop-skip owns. Reusing its keys makes wire-shop wait for anim-shop-skip. The roadmap must pick one: add that dependency, or give wire-shop the notice's keys.
