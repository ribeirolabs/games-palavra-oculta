# shop-continue

The owner, while playing (2026-12-24): after a purchase, the shop stops with the card in the buyer's hand and waits for a Continuar. Only then does the next buyer come in, or the shop close.

## What the table sees

1. The purchase plays as today, until the card lands in the hand.
2. It stops there: the hand with the new card, "Nina comprou uma Incomum" and "Você tem 13 pontos" beside it (`Shop`'s note slot, existing strings), and Continuar where Pular is, in the notice's look (`ShopNotice`). No options, no clock. The TV shows the same, with Continuar as a label, as it does Pular.
3. Continuar plays the skip's scene: its tap, then the next buyer's row rolls in, or "Fecha a loja". No new design: `anim-shop-skip` plays it, with the options coming in, since the purchase took them off.

The result in the middle (the big card) holds 1 s after every purchase. Today the last buyer's holds 2.9 s because nothing came after it; now the stop does.

## Engine

- `types.ts`: the shop phase gets `bought?: ShopOption`, set while the purchase waits. A field, not a new phase, so older saves stay valid. New action `shopContinue`; new event `{ kind: "shopContinued"; player; option }`, which carries what its scene draws.
- `shopBuy`: pays, gives the card, then keeps the seat with `option: null`, `bought: option` and `countdown: null`, instead of calling `nextShopper`. `shopChoose`, `shopBuy` and `shopSkip` are refused while `bought` is set.
- `shopContinue`, in `shopSkip.ts`, since both move to the next seat with the same waits: refused without `bought` or under card details (as `closeNobodyCanBuy`), and when the round can't start. It works under the host's pause, as every other Continuar does; the next clock then starts stopped.
- `config.shopWaitSeconds` keeps `skipped`, `lastSkipped` and `close`. `bought`, `discard`, `perPrice`, `faceDown` and `lastHold` go: nothing of the purchase is left to wait for. So the next buyer's 15 s start 1.59 s after Continuar, and the round's first turn clock 1.54 s after.
- `getting/shop.ts`, leaving or going away while it waits. The buyer's seat counts as already used:
  - the buyer: the next buyer's turn comes at once, or the round starts, with no notice check, since they were no longer "still to shop";
  - the last payer after them, leaving only broke players: the notice comes at once, as it does today during a broke player's turn. `leaveShop` and `awayInShop` look at the seats from `index + 1` while `bought` is set, so a buyer who still has points doesn't hide it;
  - someone else: it keeps waiting. An away player whose seat is still to come and who is back before Continuar gets their turn (nothing to build).

## Screens

- `Shop` takes `bought?: ShopOption | null`: header, options and divider turn `invisible` (they keep their place, so `anim-shop-skip` finds its parts), the note and Continuar show. `onSkip` is that place's button.
- Single: the control line holds Continuar (gold), Desfazer and the menu. No key: no shortcut was asked for, and the notice has none. This branch comes before the host's pause's, as the notice's does: no `PausedLine`, so there are never two Continuar, and only `useRevealing` locks it.
- Admin: the notice's block with the buyer's line as the title and "Tem 13 pontos" under it. It never says which card came.
- TV: passes `bought`.
- Undo: `shopBuy` stays a follow-up, so one press goes back before the purchase. `shopContinue` adds an entry, "fim da compra", and goes back to the waiting shop, at rest and silent.

## Scenes and sounds

- `anim-shop`: the shop always stays open after a purchase, so `next`, `closes` and `keepVeil` go, with `shopHold`'s first argument. From `q`, the result's row fades like its texts, the table goes back to its full height, and a `Shop` copy's note and Continuar fade in, so the last frame is the resting one.
- `anim-shop-skip`: `shopContinued` goes through `readSkip` with `bought` and no clock, and `Skipped` and `shops()` in the timing file take it in place of `shopBought`, so the last one closes the shop. `noticeFrom`'s purchase check goes: no notice comes in a purchase's action. In `roll`, after a purchase, the next buyer's options, divider and Pular come in too. A notice that comes while it waits closes the same resting table.
- `useRevealing`: `shopContinued` lasts as a skip. `cues.ts`: the "turn-change" and "round-start" sounds follow through `sceneSeconds`; the purchase's branch in `secondsToRound` goes. `mark-exit.timing.ts`: its purchase branch becomes `shopContinued`'s.

## Tests

Engine, each named after its rule: a purchase waits on the buyer with no clock (plain, full hand, defense, last buyer); the shop's other actions are refused meanwhile; Continuar brings the next buyer with 15 s after 1590 ms, a broke one with no clock, and after the last starts the round with the turn clock after 1540 ms; it is refused with nothing bought and under card details; under the host's pause the next clock starts stopped; the buyer leaves or goes away; the last payer after them leaves, with a buyer who can still pay; an away payer comes back before Continuar; the public view never says which defense; undo from each side; the same actions replay to the same game. Existing tests that buy and expect the next seat get a `shopContinue`.

Sounds: a purchase brings no pop or round start, Continuar does.

Stories: the shop's on the three screens (waiting, defense, full hand; the click and its lock), `anim-shop`, `anim-shop-skip` (Continuar to a payer, to a broke player, to the close) and `Shop`.

## No automatic skip at zero

Asked by the owner after the plan was approved: "This shop should not auto skip when the timer ends." At zero the shop waits, still on that buyer, until the host presses Pular or the purchase is done. No buzzer and no ticks (decisions 211 and 220). The clock rests on 0.

- `startShopTimer` starts the clock with no `onExpire`, so nothing in the game has one now. `timerExpired` and its ticker stay: about 30 test files send the action, so removing it is its own task.
- A game saved with the old skip waits too: `timerExpired` ignores a shop clock's `onExpire`.
- Tests: nothing happens at zero, Pular and a purchase still work, the last buyer's Pular ends the shop, a pause at zero, undo of a Pular made at zero, an old save. One story at zero per screen.

## For the coordinator

The scope (`getting-cards.md`, Card shop: Timer and Screen) and a new decision amending 227 and 228, and `screens.md`, Player away: a bought card on show doesn't grey out Ausente. The wording goes in the merge request.
