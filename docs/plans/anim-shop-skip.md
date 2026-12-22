# anim-shop-skip

- **Goal:** On the TV, a player who presses Pular (or runs out of time) is seen skipping, and the next player rolls in. A broke player's turn shows why they can't buy. When nobody can buy, a notice arrives. After the last shopper, the shop closes with "Fecha a loja".
- **Roadmap:** [wave 8, anim-shop-skip](roadmap/wave-8.md#anim-shop-skip).
- **Scope:** [getting-cards.md, Card shop](../scope/getting-cards.md#card-shop), and owner decisions 101 and 215 in [owner-decisions.md](owner-decisions.md).
- **Design:** the group Loja in [animations/index.html](../design/animations/index.html): `lj_pula` (`tap`, "Vez de Davi", "Fecha a loja"), `lj_sempontos` (`passa`), `lj_ninguem` and `lj_ninguem_meio` (`fecha`, `aviso`). The rules are in the design's answer, `main/inbox/dev/anim-shop-skip.md`.

## Files owned

These are copied from the roadmap:

- `AN/anim-shop-skip.tsx`, `AN/anim-shop-skip.timing.ts` and `AN/anim-shop-skip.stories.tsx`.
- In `AN/index.tsx`, only the shop skip and notice entries.
- In `AN/anim-shop.tsx`, only the hand-over to the close.
- In `C/Shop/`, only the broke row: `Shop.tsx`, `variants.ts` and `Shop.stories.tsx`, plus a new `broke.ts`.
- `src/i18n/pt-BR/anim-shop-skip.ts`.
- In `src/sounds/cues.ts`, only the shop cases in `secondsToRound`, plus their case in `src/sounds/cues.test.ts`.
- In `src/hooks/useRevealing.ts`, only the `shopSkipped` case of `sceneSeconds` (wire-shop owns `shopBought` there).

## Placeholders (rename once shop-leave-rules merges)

shop-leave-rules gives the notice its event and its Continuar action, and hasn't named them yet. This task depends on it, so the implementer uses the real names. The placeholders live only in `AN/anim-shop-skip.timing.ts`, so a rename touches one place:

- **`shopNotice`:** a placeholder event kind of its own, not a `shopSkipped`. It has no player, and the notice comes up with it.
- **`shopNoticeClosed`:** the placeholder event of the notice's Continuar.

`AN/index.tsx` sends both kinds to `anim-shop-skip`.

## Not included

- There is no shop opening scene.
- The resting notice comes from the view and is wire-shop's: it shows after a reload, a pause or a leave too. The single screen's Continuar is also wire-shop's, and sits above the animation layer.
- The host panel and the single-screen controls are wire-shop's.
- When the last shopper leaves the game, nothing plays "Fecha a loja": no event carries it, so the screen cuts.
- A payer's skip scene runs on the next payer's clock, as purchases do. A broke turn has no clock (decision 215).
- **Accepted:** a time-out plays the tap, without `lj_pula`'s clock shake, since the event doesn't tell it from a pressed Pular.
- **Accepted:** mid-shop, the close starts after the full `TAP` (0.54 s), 0.24 s later than in `lj_ninguem_meio`.

## Wording (approved)

The broke row's keys go in `anim-shop-skip.ts`:

- `broke`: "{name} não tem pontos suficientes". It is split around `{name}` as `ui-shop.ask` is, so a long name gets its own "…" and the sentence stays whole.

The notice's texts ("Ninguém tem pontos para comprar", "A rodada vai começar", "Continuar") live in shop-leave-rules' `src/i18n/pt-BR/shop-leave-rules.ts`, shared with wire-shop. This task imports them from there and doesn't add them.

## Steps

1. **The broke row in `Shop`.**
   - `C/Shop/broke.ts` exports `isBroke(player, prices)`: the score is below every price. `Shop` computes it from its own props.
   - When the player is broke, line 1 of the header becomes `broke`, and line 2 stays "Você tem N ponto(s)". The cards already dim and read "Falta N", and with `timer` null there is no ring. Match the design's "Falta N" style.
   - Add a `BrokeTurn` story in `Shop.stories.tsx`.
   - Check: the story renders.
2. **Skip scenes.**
   - `anim-shop-skip.timing.ts` exports these lengths, in seconds:
     - `TAP` (0.54);
     - `ROLL` (the end of `passa` and "Vez de Davi", when the hand is up);
     - `SHOP_CLOSE` (from "Fecha a loja" to the veil's fade);
     - `NOTICE_IN` (0.6 after the close starts, mid-shop);
     - `NOTICE_OUT` (the Continuar tap, the notice leaving and the veil lifting).
   - It also exports `closesShop(event, view)`. It is true when `view.phase.kind !== "shop"` and the event is the action's last `shopBought` or `shopSkipped`, with no `shopNotice` after it. It is never true for the notice itself.
   - The scenes read only the `PublicView`, `before` and the event. Every `Shop` copy takes its player from a `PublicView`, so face-down defenses stay hidden, as on the TV.
   - A skip draws a `Shop` copy of the skipper and taps Pular, then takes one of these paths:
     - Payer to payer: "Vez de Davi".
     - Payer to broke: `passa`. The clock leaves, and the cards dim.
     - Broke to broke: `passa`, with the cards staying dim.
     - Broke to payer: `passa`. The cards light up, and the clock pops in at 15.
     - When `closesShop` holds: "Fecha a loja".
     - When a `shopNotice` follows in the same action: nothing after the tap.
   - Which path it takes comes from `isBroke`.
   - If the skipper is gone from `view.players`, the scene draws nothing but keeps its length before calling `onDone`.
   - Check: the skip stories play.
3. **The notice, arrival only.**
   - At the shop's opening, `shopNotice` brings the veil in (0.4 s), then the notice.
   - Mid-shop (`before?.phase.kind === "shop"`), it first redraws the last shopper's `Shop` from `before`, frozen at mount as anim-shop does. It runs `fecha` with the veil kept, and brings the notice in `NOTICE_IN` later.
   - After a purchase in the same action, anim-shop has already closed the table, so the notice scene only brings the notice in.
   - Then it calls `onDone`, handing over to wire-shop's resting notice. It never plays "Fecha a loja".
   - The exit is ours, because no one else draws it. `shopNoticeClosed` draws a frozen notice copy over the stage, then plays the Continuar tap, the notice leaving 24 px upward and the veil lifting.
   - Check: the notice stories play.
4. **Hand-over and round start.**
   - At its `end`, `anim-shop`'s motion scene runs the close's tracks on its own parts, and calls `onDone` at `end + SHOP_CLOSE`. It does this when `closesShop` holds, or when a `shopNotice` follows, in which case the veil stays.
   - In `secondsToRound`:
     - A closing skip adds `TAP + SHOP_CLOSE`, or 0 with reduced motion.
     - `shopBought` adds `SHOP_CLOSE` when `closesShop` holds without reduced motion. With reduced motion it keeps today's `shopHold`.
     - `shopNoticeClosed` adds `NOTICE_OUT`, or 0 with reduced motion.
   - In `sceneSeconds` (`src/hooks/useRevealing.ts`), a `shopSkipped` case returns the skip scene's length (`TAP + ROLL`, or `TAP + SHOP_CLOSE` when it closes the shop; 0 with reduced motion), so the host's shop choices stay locked while the TV plays it (owner decision 216).
   - The reduced-motion `shopBought` row keeps `shopHold(false, …)`: `secondsToRound` runs only for an action that starts the round, so its purchase is always the last one and no buyer follows. The next buyer's pop is wire-shop's.
   - Check: `pnpm test:run`, with the new case.

**Reduced motion.** The rows swap and the notice appears without moving. A skip, the close and the notice's exit draw nothing and call `onDone` at once. The dim, "Falta N" and the buttons look the same.

## Tests

In `cues.test.ts`, `roundStartSounds`:

- After a last skip that closes the shop, `round-start` comes at `TAP + SHOP_CLOSE`.
- After a last purchase that closes the shop, it comes at `boughtSeconds + SHOP_CLOSE`.
- After the notice's Continuar, it comes at `NOTICE_OUT`.
- With reduced motion, the Continuar case gives 0.

## Stories

These go in `AN/anim-shop-skip.stories.tsx`. `AnimationQueue` drives them with `anim-shop` and `anim-shop-skip`, so each action's events play in order. Each story mounts the view empty first.

- `ChosenSkip`: Nina skips, and Davi rolls in.
- `BrokeTurn`: Nina skips, and broke Davi rolls in. The clock leaves and the cards dim.
- `SecondBroke`: Davi skips, and broke Rui rolls in.
- `PayerAfterBroke`: Rui skips, and Bia rolls in, with the clock back at 15.
- `NoticeAtOpening`: the notice, with no "Fecha a loja". A story button sends `shopNoticeClosed`.
- `NoticeMidShop`: Nina skips, then a `shopNotice` comes in the same action. She taps without a roll, the close plays from `before`, then the notice arrives.
- `NoticeAfterPurchase`: a purchase, then a `shopNotice` in the same action. anim-shop closes with the veil kept, then the notice arrives, and "Fecha a loja" never plays.
- `CloseAfterLastSkip`.
- `CloseAfterLastPurchase`.
- `RoundStartNoShop`: no shop phase, so nothing plays.
- `ReducedMotion` variants of `BrokeTurn`, `NoticeAtOpening` and `CloseAfterLastPurchase`, using `fakeReducedMotion`.

## Risks and questions

- **The arrival copy must match wire-shop's resting notice.** If wire-shop makes a notice component, the scene draws that component.
- **Accepted:** after a last purchase, the marks start leaving at the purchase's `end` (`AN/mark-exit.timing.ts:76`), under the close's last second.
- **Placeholders:** the names above may change when shop-leave-rules merges.
