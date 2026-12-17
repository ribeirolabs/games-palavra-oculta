# Plan: wire-shop

## Goal

With the shop on, the shopping round before each round from round 2 on can be seen and played:

- **TV:** shows who is buying, the four options, the buyer's hand and the ring.
- **Admin:** the host buys, discards with a full hand, goes back with Voltar or skips.
- **Single screen:** does the same on its own stage, replacing the skip-only fallback.

## Scope

- [getting-cards.md](../scope/getting-cards.md), Card shop: When, Timer, Screen ("The host clicks the choice, or Skip, in the admin panel"), Full hand and Mystery.
- [rules.md](../scope/rules.md), Turns: the shop timer pauses under the host's pause, the menu and the peek. Shop choices are refused while any of them is on.
- [screens.md](../scope/screens.md), Undo: "just before the last action, as a whole".
- Owner decision 82: a player who can't afford the cheapest option is skipped, and the whole shop is skipped when nobody can.
- Design:
  - `tv-shop`.
  - `host-panel`: the admin's shop center, already built as `AdminShop`.
  - `single-screen` "Rodada de compras": the shop over the stage, with the control line "Defesa 1 · Comum 2 · Incomum 3 · Rara 4 · Pular Esc".
- [ui-shop](ui-shop.md) and [ui-admin-choice](ui-admin-choice.md): `Shop` and `AdminShop` are finished. This task only places them and dispatches.
- AGENTS.md: the TV never shows which defense a face-down card is.

## Files owned

From the roadmap, `{3}/shop.tsx`:

- `src/screens/single/moments/shop.tsx`, which replaces the fallback.
- `src/screens/admin/moments/shop.tsx` (new).
- `src/screens/tv/moments/shop.tsx` (new).

Also needed but not in the row (a roadmap request for main):

- `{3}/shop.stories.tsx` (new). Each screen's glob leaves `*.stories.tsx` out.
- `src/screens/single/moments/fallbacks.stories.tsx`, only to remove `ShopSkip`, `ShopFullHand`, the `shopping` helper and the `shop` import. Once the shop is wired, `ShopSkip`'s check that "no Comprar button" exists fails.

No translation file is needed. Every string already exists in `ui-shop`, `ui-admin-choice`, `i18n-cards` or `ui-host-controls`.

## Not included

- **No engine change in this task.** The one-action purchase is a separate task; see Open questions, Q1.
- **No broke skip and no "nobody can buy" handling.** These belong to `shop-skip-broke` (engine) and `anim-shop-skip` (TV).
- **No animation.** Buying is `anim-shop`, and skipping and closing are `anim-shop-skip`. Both play on the existing `Animations` layer.
- **No "Desfazer compra de Leo"** in the single control line. See Risks.
- **No digit keys at the single screen's discard step.** The design shows none, so the host clicks the red marks.
- **No card details from the admin's shop.** `AdminShop` has no `onOpenCard`. On the single screen, hand cards open through `onCardClick`, as in the other moments.
- **No pause button in the split-mode shop.** See Q2.

## How a choice dispatches (single and admin)

`player` is the entry in `view.players` at `phase.order[phase.index]`. `full` is `player.hand.length >= config.handSize`.

**Default, if Q1 is answered "one action".** This depends on the engine task `shop-buy-option`, where `shopBuy` becomes `{ option, discard? }`:

- `choose(o)`:
  - With a full hand, `shopChoose(o)`, which only opens the discard step.
  - Otherwise, `shopBuy({ option: o })`.
- `discard(i)`: `shopBuy({ option: phase.option, discard: i })`.
- `back`: `shopChoose(null)`.
- `skip`: `shopSkip`.

The engine refuses an option the player can't afford, so there is no UI guard.

**Fallback, if Q1 is answered "two undos are fine".** No engine task is needed:

- `choose(o)` does nothing if `prices[o] > player.score`. Otherwise it sends `shopChoose(o)`, then `shopBuy()` if the hand isn't full. `useGame` applies the two in order.
- The guard stops a refused `shopChoose` from being followed by a `shopBuy` that buys a choice left over from an undo.
- `discard(i)` sends `shopBuy({ discard: i })`.

In both cases, the component gets `option={full ? phase.option : null}`. A leftover choice with room in the hand then still shows the four options, and they can be clicked.

## How it fits with shop-skip-broke and anim-shop-skip

wire-shop draws what `phase` says and adds no rule of its own:

- **Depends on `shop-skip-broke`** (a roadmap request). After it, the shopper shown can always afford something.
- **Nobody can pay:** there is no `shop` phase. Every shop moment returns `null`, and `anim-shop-skip` plays the notice.
- **Skips and the close:** these are `shopSkipped` events, played by `anim-shop-skip`. wire-shop reads no events.

## Steps

Every moment uses the outer/inner split from `single/moments/turn.tsx`:

- The outer `Moment` checks the phase and returns `null` or `<ShopMoment … phase player />`.
- The inner component calls `useNow` and `useShortcuts` unconditionally, so no hook runs after an early return.

### 1. TV

`src/screens/tv/moments/shop.tsx`, a `Moment<PublicView>`:

- The outer part requires `phase.kind === "shop"` and a found shopper.
- The inner part renders `<Shop player prices={view.settings.shopPrices} option={…} timer={view.countdown} now={useNow()} />`.
  - There are no handlers, so there are no buttons and no Voltar, and Pular is a label.
  - It goes in `Stage`'s overlay as a phase block with no z-index.
- `shop.stories.tsx`, `Screens/TV/Shop`, renders `TvScreen`.
- Check: `pnpm typecheck && pnpm lint`, and compare the stories with `tv-shop.html`.

### 2. Admin

`src/screens/admin/moments/shop.tsx`:

- **Outer guard:** the phase is `shop`, the shopper is found, `cardDetails === null` and `pendingCards.length === 0`, as in `admin/moments/turn.tsx`. While card details are open the shop unmounts, so its Esc can't fire together with the details' Esc.
- **Inner:** `<AdminCenter><AdminShop … /></AdminCenter>` with:
  - `nextRound={view.roundNumber + 1}`, `timer={view.countdown}` and `now`.
  - `locked = pauseReasons.some(r => heldByHost.includes(r))`.
  - The handlers from "How a choice dispatches".
- **Keys:** `useShortcuts(locked ? {} : keys, { capture: true })`. These are the chips `AdminShop` already draws, and `useAdminShortcuts` is left alone.
  - Options step: `1`–`4` choose.
  - Discard step: `1` up to the hand's length discard.
  - `Escape` skips.
- `shop.stories.tsx`, `Screens/Admin/Shop`, renders `AdminScreen` with `dispatch: fn()`.
- Check: `pnpm typecheck && pnpm lint`, and compare the stories with `host-panel.html`.

### 3. Single screen

`src/screens/single/moments/shop.tsx` replaces `ShopFallback`. The inner part renders `SingleStage` with `inert={isCovered(view)}`:

- **Overlay:** `<Shop … onChoose onDiscard onBack onSkip onOpenCard={i => onCardClick?.(player.id, i)} />`.
- **Controls** (`HostControls`, menu through `setPause menu`):
  - **Options step:** the four options, then Pular (`ui-shop.skip`, Esc, tone `outline`). Each option has its `i18n-cards` name, `keys: [String(i + 1)]` and `shortcut`, and is `disabled` when it costs more than the score.
  - **Discard step:** status `ui-shop.whichLeaves`, then Voltar (`ui-shop.back`) and Pular.
  - **Host pause carried over:** when `pauseReasons` includes `manual`, Continuar (`ui-host-controls.resume`, Space) leads the line and sends `setPause manual false`. Meanwhile the options and Pular are disabled, as the engine refuses them. This covers the risk in Risks.
- **Keys:** `useShortcuts(isCovered(view) ? {} : keys, { capture: true })`.
  - `1`–`4` choose and `Escape` skips. `Space` resumes, only while `manual` is set.
  - While anything covers the shop (card details, a waiting card, the menu or the word peek), the shop has no shortcuts. One Esc then only closes the layer on top and never also skips the shopper.
- In `fallbacks.stories.tsx`, remove the two shop stories, `shopping` and the `shop` import.
- `shop.stories.tsx`, `Screens/Single/Shop`, renders `SingleScreen`.
- **Check:** all four commands, and compare in `pnpm storybook` with `single-screen.html`.
- **Done-when check, by hand in `pnpm dev`:** a single-screen game with the shop on and three players.
  1. End round 1 with different scores, with one player below the cheapest price.
  2. Press "Próxima rodada": the last-place card is given.
  3. The shop runs in turn order: the broke player gets no turn, one player buys, and one lets the 15 s run out.
  4. Round 2 starts.

  With the shop on, players start with 1 card, so the full-hand path (choose, Voltar, choose, discard) can only be reached from round 3. Check it there or in the stories. Check the TV from its stories, or in a split-mode run once `wire-round-end-split` has merged.

## State

None in this task. Under Q1's default, `shop-buy-option` changes the `Action` type's `shopBuy` to `{ type: "shopBuy"; option: ShopOption; discard?: number }`.

## Tests

wire-shop adds no engine tests. These existing tests cover what it relies on:

- `A/nextRound.test.ts`: the last-place card comes before `openShop`.
- `G/shop.test.ts`: from round 2, in turn order, 15 s each.
- `A/shopBuy*.test.ts`: choose, go back with `null`, a full hand needs a discard, an unaffordable option is refused.
- `A/shopSkip.test.ts`.
- `shop-skip-broke`'s tests: the broke skip.

If Q1 gets its default answer, `shop-buy-option` adds:

- From the options step, buying a common card with room in the hand pays and moves to the next shopper in one action.
- Buying an option that costs more than the score is refused, and nothing changes.
- With a full hand and `phase.option` set, buying a different `option` is refused.
- With a full hand, buying with no discard is refused.
- One undo goes back to before the purchase, with the score and hand as they were.

## Stories

Each state starts its shop countdown at first render, as `Fresh` in `AdminScreen.stories.tsx` does: `startTimer(state, "countdown", { kind: "shop", owner, durationMs: 15000, onExpire: { type: "shopSkip" } }, Date.now() - 3000)`. The ring then shows 12. Otherwise `useTicker` sends `timerExpired` on mount.

**TV** (`Screens/TV/Shop`):

- **Main:** Nina, 17 points, holding Block and Double.
- **Can't afford:** Davi, 6 points; Rara is dimmed with "Falta 1".
- **Full hand at the discard step:** `option: "uncommon"`, with a face-down defense in hand. A `play` checks that the DOM has no defense id and no Comprar, Voltar or Pular button.
- **Eight players.**
- **Long name:** "Maria Eduarda Albuquerque".

**Admin** (`Screens/Admin/Shop`):

- **Options:** clicking Incomum sends the purchase. Pressing `4` with 6 points sends nothing, or only a refused action. `Escape` sends `shopSkip`.
- **Full hand, options step:** clicking Comum sends only `shopChoose(common)`.
- **Full hand, discard step:** pressing `2` sends the discard of index 1, Voltar sends `shopChoose(null)`, and the face-down card reads "Sai Defesa".
- **Locked under the menu:** everything is disabled, and the keys send nothing.
- **Leftover choice with room in the hand:** the four options show, and choosing works.

The "nothing affordable" state stays only as a `Shop` and `AdminShop` component story, where it already exists.

**Single** (`Screens/Single/Shop`):

- **Options:** "Comprar Incomum" on the board, the control line's Comum, and the `3` key each send a purchase. Rara is disabled at 6 points.
- **Full hand:** the options step, then the discard step. A red mark sends the discard, and Voltar sends `shopChoose(null)`.
- **Under card details:** Esc sends only `closeCardDetails`, and the shop is inert.
- **Under the word peek:** Esc doesn't send `shopSkip`, and the shop is inert.
- **Under the menu:** the shop is inert, and its keys do nothing.
- **Host pause carried over:** Continuar shows, Space resumes, and the options are disabled.
- **Eight players.**

## Open questions for the owner

- **Q1. Undo of a purchase.** screens.md says undo reverses "the last action, as a whole". Today a purchase with room in the hand is two actions (`shopChoose`, `shopBuy`), so it takes two undos.
  - **Recommended:** a small engine task, `shop-buy-option`, chained before wire-shop. It makes `shopBuy` carry `{ option, discard? }` (`src/engine/actions/shopBuy.ts`), and `shopChoose` stays only for the full-hand step. This also removes the double-click risk below and the UI guard.
  - **Alternative:** accept two undos, and wire-shop uses the fallback dispatch above.
- **Q2. Pausing the shop in split mode.** rules.md says the shop timer pauses on the host's pause, but the admin has no pause key until `wire-admin-shortcuts`.
  - **Recommended (a):** accept this for now, with `wire-admin-shortcuts`'s pause key explicitly working in the shop.
  - **(b)** A Pausar button on the admin's shop. This is a design change.
  - **(c)** Rely on the menu or card details, which already pause every countdown.

## Risks

- **Esc on a covering layer.**
  - **Split mode:** card details and the shop both listen for Esc. The admin shop unmounts while details are open, so one Esc only closes the details.
  - **Single screen:** card details, a waiting card, the menu or the word peek can cover the shop. The shop's shortcuts are off while `isCovered(view)`, so one Esc never both closes the peek or the details and skips the shopper. The stories check both.
- **The host's pause can carry into the shop.** `closeRound` keeps `manual`, and `playerLeaves` can end the round while paused. The engine then refuses every shop choice. The single screen shows Continuar, but the admin has no resume key until `wire-admin-shortcuts`. Engine follow-up: `openShop` (or `closeRound`) drops `manual`.
- **Shop actions don't name the shopper.** A click as the timer runs out, or a double-click, can act for the next player. Q1's single action removes the two-dispatch case, but not a click in the timer's last moment. Engine follow-up: actions carry `player`.
- **Nobody owns "Desfazer compra de X"** on the single shop line, because `wire-undo` only adds Desfazer to `turn.tsx`. Suggestion: a follow-up task, or have `wire-undo` depend on wire-shop and own the shop line's entry.
- **Control-line look.** The design's grey boxed Pular and its 22 px option labels only roughly match the `outline` and `plain` tones of `HostControls`. The tones are used as they are, so design-reviewer may flag it.
- **The admin's word area** still shows the last round's word during the shop. That is `screen-admin`'s layout.

## Roadmap changes for main

- **wire-shop files:** add `{3}/shop.stories.tsx` and `S/single/moments/fallbacks.stories.tsx` (the shop stories and the `shopping` helper only).
- **wire-shop Depends on:** add `shop-skip-broke`, plus `shop-buy-option` if Q1 gets its default answer.
- **wire-shop Done when:** add "a player below the cheapest price gets no shop turn".
- **New task, if Q1 gets its default answer:** `shop-buy-option`, owning `A/shopBuy.ts`, `E/types.ts` (the `shopBuy` action only) and the shop tests. Chain it with `engine-display-details` and `shop-skip-broke`, which also own `E/types.ts` and the shop tests.
- **wire-admin-shortcuts:** note that the pause key must work in the shop too (Q2 (a)).
- **Follow-ups for the Risks:** drop `manual` when the shop opens, make shop actions name the shopper, and add "Desfazer compra" to the single shop line.
