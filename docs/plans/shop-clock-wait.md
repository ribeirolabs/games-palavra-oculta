# shop-clock-wait

Owner decision 227 (with 216 and 219): after a purchase or a skip in the shop, the next buyer's 15 seconds start when the TV's purchase or skip scene ends, so decision 216's lock never eats into them.

## How

The lengths go in `src/engine/config.ts`, next to `choiceWaitSeconds`, as numbers that cover the timing files (decision 101), the way decision 219 does. The engine imports nothing from `src/animations`.

```ts
// Scope (getting-cards.md, Card shop; owner decision 227): seconds the next
// buyer's clock waits for the TV's purchase or skip scene. They cover
// `anim-shop.timing.ts` (`shopSteps` with a next buyer) and
// `anim-shop-skip.timing.ts` (`TAP + ROLL`).
shopWaitSeconds: {
  bought: 4.1,       // the scene with no discard, price 0, face up
  discard: 0.8,      // a full hand's discard first
  perPrice: 0.13,    // the points counting down, per point of the price
  faceDown: 0.3,     // a defense's longer hold
  skipped: 1.59,
},
```

These match `shopSteps(full, price, true, defense).end` = 0.3 + 0.25 + 1.15 + 0.3 + 0.13 × price + 1 + 1.1, plus 0.8 for a discard and 0.3 for a defense; and `TAP + ROLL` for a skip with a next buyer.

`G/shop.ts`:

- `nextShopper(state, meta, waitMs = 0)` passes `waitMs` to `seatFrom`, which passes it to `startShopTimer`.
- `startShopTimer` starts the clock as today, then, when it runs and `waitMs > 0`, sets `endsAt += waitMs` and `heldUntil = now + waitMs`. This is the hold `holdShopClock` in `E/resume.ts` already uses: `timeLeft` shows the full 15 until the scene ends, and a host pause turns `endsAt` to `null` with 15 s left (`setPauseReason` drops the hold), so the clock stays stopped. A clock started under a pause has `endsAt: null` and gets no hold.
- A broke player's seat and `endShop` ignore `waitMs`: no clock, and the round starts as today.

Callers:

- `A/shopBuy.ts` passes `Math.round(1000 × (bought + discard? + perPrice × price + faceDown?))`, with `faceDown` when the drawn card is a defense (`isDefense`, as `giveCard` deals it face down).
- `A/shopSkip.ts` passes `Math.round(1000 × skipped)`. The shop clock's own expiry is a `shopSkip`, so it waits too, as the TV plays the same skip scene.
- `leaveShop` passes nothing: a leave has no scene.

`E/resume.ts` and `E/timer.ts` don't change.

## Tests

In `G/shop.test.ts`, each named after its rule:

1. after a purchase the next buyer's clock ends at `now` + the purchase scene + 15 s, and shows 15 s until the scene ends. Literal milliseconds, not values built from `config`: a plain `rare` (price 7: 5010 ms) and a full-hand discard of a `defense` (price 2: 5460 ms), so each part of the length counts;
2. after a skip the next buyer's clock ends at `now` + the skip scene + 15 s;
3. a broke next player's turn still has no clock after a purchase or skip;
4. the last purchase or skip starts the round at `now`, as today;
5. a host pause during the wait keeps the shop clock stopped with 15 s left;
6. the same actions replay to the same game.

Existing tests that assert the next buyer's `endsAt` at `now` + 15 s ("the next player gets a fresh 15 seconds" and any the run shows) change to the new end.

## Skipped

A test pinning the config numbers to the timing files: `choiceWaitSeconds` has none either, and the timing files belong to anim-shop and anim-shop-skip. Add one when a timing change misses the config.

A leave on turn during the wait: the player after them gets the clock at the leave's `now`, while the scene may still play. Rare; add when it shows in play (`leaveShop` would pass what is left of `heldUntil`).

Reduced motion: the engine can't know it, so the wait is the same; with reduced motion the clock shows 15 until the full scene length, as decision 219's wait does.
