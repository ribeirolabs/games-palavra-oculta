# Plan: wire-shop

## Goal

With the shop on, the shopping round before each round from round 2 on can be seen and played. The TV shows the buyer, the four options, the hand and the ring. The host buys, discards with a full hand, goes back or skips, in the admin panel or on the single screen, and each new buyer gets the turn's pop.

## Changes since the first review (7ec4fd8)

Re-check only these:

- The row is now in [wave 8](roadmap/wave-8.md#wire-shop), and this plan follows its longer Done when.
- **One undo per purchase, with no engine task.** `shopBuy` joins `followUp` in `src/storage/history.ts`, so it merges with the `shopChoose` before it. A new test covers it. screens.md (Undo, "as a whole") settles old Q1, and `shop-buy-option` is dropped.
- **The admin binds no keys and draws no chips,** under admin-space-pause's rule.
- **The admin's Continuar for a carried pause** comes from a new `onResume` on `AdminShop`, as `AdminDiscard` has it. This settles old Q2.
- **Single screen:** Desfazer and Ctrl/Cmd Z (decisions 116 and 142).
- **Sound:** the buyer's pop, and the owner's listening check.
- **Three new owner questions,** and fewer stories, tests and risks.

## Scope

- [getting-cards.md](../scope/getting-cards.md), Card shop.
- [rules.md](../scope/rules.md), Turns: shop choices are refused under the pause, the menu and the peek.
- [screens.md](../scope/screens.md), Undo and Admin keyboard.
- Owner decisions 82, 100, 116 and 142.
- Design: `tv-shop`, `host-panel` and `single-screen` "Rodada de compras", plus [sounds.md](../design/sounds.md), The turn change.

## Files owned

The roadmap gives `{3}/shop.tsx` and their stories. The plan also needs these files, which aren't in the row (see the roadmap changes):

- `S/single/moments/fallbacks.stories.tsx`: remove `ShopSkip`, `ShopFullHand`, `shopping` and the `shop` import, which fail once the shop is wired.
- `C/AdminChoice/AdminChoice.tsx`: only `AdminShop`'s `onResume`.
- `src/storage/history.ts`: only `followUp` and its comment, plus a new `src/storage/history.test.ts` beside it.
- `src/sounds/cues.ts` and `cues.test.ts`, `src/hooks/useSounds.ts`, and the shop-buyers line of `docs/design/sounds.md`.

## How a choice dispatches

`player` is the entry in `view.players` at `phase.order[phase.index]`. `full` means the hand is at `config.handSize`.

- **Choose:** `shopChoose(o)`, then `shopBuy` too unless `full`.
- **Discard `i`:** `shopBuy({ discard: i })`.
- **Voltar:** `shopChoose(null)`.
- **Pular:** `shopSkip`.

Both components get `option={full ? phase.option : null}`, so a choice left over from a refused `shopBuy` doesn't hide the options.

## Steps

Each moment uses the outer/inner split of `S/single/moments/turn.tsx`.

1. **TV:** `S/tv/moments/shop.tsx`.
   - When the phase is `shop` and the buyer is found, it renders `Shop` with no handlers in `Stage`'s overlay.
   - Check it against `tv-shop.html`.
2. **Admin:** `S/admin/moments/shop.tsx`.
   - It shows while the phase is `shop`, `cardDetails` is `null` and no card waits. It renders `AdminShop`, which already uses `C/AdminMoment/`, with `nextRound={view.roundNumber + 1}`.
   - `locked` is on under any `heldByHost` reason. Continuar (`onResume`, drawn as `ResumeButton` before Voltar) shows only under `manual`.
   - It binds no keys. Check it against `host-panel.html`.
3. **Single screen:** `S/single/moments/shop.tsx` replaces the fallback.
   - It uses `SingleStage` with `inert={isCovered(view)}`, and it binds its keys only while `!isCovered(view)`, with `capture: true`.
   - **The board:** `Shop` with the handlers, and `onOpenCard` going to `onCardClick`.
   - **The line:** the four options, disabled when they cost too much, then Pular (Esc). At the discard step the line shows `ui-shop.whichLeaves`, Voltar and Pular. `undoAction` comes last, before the menu.
   - **Under `manual`:** `PausedLine` replaces the line, Space resumes, and the board gets no handlers, as in `incomingCard.tsx`.
   - Add `shopBuy` to `followUp`, and make its comment name the shop's purchase next to the card play. Clean up `fallbacks.stories.tsx`.
4. **Sound:**
   - **The pop:** `buyerSounds(before, view, reduced)` in `cues.ts` gives one `turn-change`, never with `turn-slide`. It plays when `view.countdown` is a shop countdown with a higher id than both of `before`'s timers, at the sum of `secondsToRound` over the events. `useSounds` plays it from its own layout effect, keyed on the buyer, and keeps its stop function. Update the line in sounds.md.
   - **By hand in `pnpm dev`:** play a single-screen game with the shop on and three players, one of them broke. The last-place card comes first, and the broke player gets no turn. One player buys, one lets the time run out, and round 2 starts. Then one Desfazer press undoes the purchase.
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
  - None of them gets `turn-slide`.
- **An undo in the shop is silent,** to an earlier buyer and from round 2 back into the shop.
- **The round after the shop gets `round-start` and no pop.**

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
- **If Q1 is answered as recommended, `BrokeWait` on the admin and the single screen:** every choice is disabled until the clock starts.

## Open questions for the owner

- **Q1. Lock the shop choices until the TV shows the new buyer?** The phase points at the next payer as soon as the last action ends. Meanwhile the TV may still play that buyer's broke scenes, whose clock waits `BROKE_SCENE_MS` per skip (decision 100), or the last buyer's `shopBought` scene. Either way the host could buy for a player the TV doesn't show yet.
  - **Recommended:** lock on both host screens while `now < countdown.endsAt - countdown.durationMs` or `useRevealing(view)` is true, as `incomingCard.tsx` does.
  - **Alternative:** no lock, since the clock is held anyway. The cost is a purchase made before the TV shows the buyer.
- **Q3. Does "Space doesn't work in the shop" (the row's Done when) mean the admin only?** The single screen's `PausedLine` resumes with Space, as `incomingCard.tsx` does.
  - **Recommended:** yes. Space resumes on the single screen, and the admin uses its Continuar button.
- **Q2. Digit keys on the single screen's shop?** The design draws 1 to 4. Decision 136 left open whether "no shortcuts" covers other tasks, and decisions 141 and 175 removed digit keys elsewhere.
  - **Recommended:** only Esc, for Pular, with no digit keys or chips.

## Risks

- `anim-shop-skip` also edits `secondsToRound` in `cues.ts`. Its scene lengths will then delay the pop as they should, but the two tasks share the file.
