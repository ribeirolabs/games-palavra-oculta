# round-clock-wait

Owner decision 228 (with 227): after the last purchase or skip in the shop, the round's first turn clock starts when the TV's closing scene ends (the purchase or skip, then "Fecha a loja"). Until then it shows the full turn time.

## The scene lengths

From the timing files (decision 101), when the shop closes after the action (`closesShop`):

- Purchase: `shopSteps(full, price, next = false, defense).end` + `SHOP_CLOSE` (anim-shop.tsx waits `end + SHOP_CLOSE` when `closes`). With no next buyer the result holds 2.9 s, not 1 s (`shopHold`), so the scene is 1.9 s longer than the mid-shop one, then 1 s of close. A plain `rare` (price 7): 6.91 + 1 = 7.91 s.
- Skip: `TAP + SHOP_CLOSE` (`skipSeconds`), 0.54 + 1 = 1.54 s, with no `ROLL`.

## How

Three numbers join `shopWaitSeconds` in `src/engine/config.ts`, so the engine still imports nothing from `src/animations`:

```ts
shopWaitSeconds: {
  bought: 4.1,
  discard: 0.8,
  perPrice: 0.13,
  faceDown: 0.3,
  skipped: 1.59,
  // Owner decision 228: the last purchase or skip, then "Fecha a loja".
  lastHold: 1.9,    // the result's longer hold with no next buyer (`shopHold`)
  lastSkipped: 0.54, // Pular's tap alone (`TAP`), no next row rolling in
  close: 1,         // `SHOP_CLOSE`, after either
},
```

- `A/shopBuy.ts` computes the closing wait too: its mid-shop wait + `lastHold` + `close`. `A/shopSkip.ts`: `lastSkipped` + `close`. Both pass it to `nextShopper` as a new last argument, `closeMs` (default 0).
- `G/shop.ts`: `nextShopper` → `seatFrom` → `endShop(state, meta, closeMs = 0)`. After `startRound`, `endShop` calls `holdTurnTimer(next, closeMs, meta.now)` from `E/timer.ts`, the hold decision 219 already uses: `endsAt` moves by `closeMs` and `heldUntil` is `now + closeMs`, so `timeLeft` shows the full turn time until the scene ends.
- Unchanged, so no wait: the "nobody can buy" notice's Continuar and a shopper leaving on their turn (both reach `endShop` with no `closeMs`), and a round start refused by `startRound` (`holdTurnTimer` gets no running timer).
- A host pause: a held turn timer under pause keeps its full time (`timeLeft` is capped at `durationMs`), and the resume starts it from then, as with decision 219. Nothing new.

## Tests

A new `G/shop.round-wait.test.ts`, through the real `reduce` (`G/shop.test.ts` mocks it), each named after its rule, with literal milliseconds:

1. after the last purchase the first turn's clock ends at `now` + the purchase scene + the close + the turn time (a plain `rare`: 7910 ms; a `rare` with a full-hand discard: 8710 ms), and shows the full turn time until then;
2. after the last skip the first turn's clock ends at `now` + the skip scene + the close + the turn time (1540 ms);
3. the "nobody can buy" notice's Continuar starts the round's clock at `now`;
4. a host pause during the wait keeps the turn clock stopped with the full turn time, and the resume gives it from then;
5. the same actions replay to the same game.

`G/shop.test.ts`'s "the last purchase or skip starts the round at now" stays: `startRound` still gets the action's `now`.

Two tests in `G/shop.broke.edge.test.ts` asserted no wait and change, losing "with no wait" from their names: "after a last purchase two broke players' Pular start the round" (`3000 + 1540 + turnMs`), and "the second's purchase starts the round" (a last face-down defense: `5000` + 7300 + 130 × price + `turnMs`, as a literal). That one covers the face-down part of the closing wait.

## Found in review

`reduceWith` released any held turn clock on every accepted action, so a host changing the tick sound or the screen mode during the close started the clock early (decision 219's holds leaked the same way). `E/reduce.ts` now skips the release for `setScreenMode` and `setTickSeconds`. rules-tester's `G/shop.round-wait.edge.test.ts` covers it.

## Skipped

Leaves and joins during the close: a leave or join still cuts the hold, and a starter leaving gives the next player an unheld clock, as with decisions 219 and 227. Rare; add when it shows in play.

A broke last shopper's Pular is a skip like any other, so it waits 1.54 s too: no separate test.

Reduced motion: the engine can't know it, so the wait is the same, as decisions 219 and 227 do.
