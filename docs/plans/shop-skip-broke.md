# Plan: shop-skip-broke

## Goal

In the card shop, a player who can't afford the cheapest option gets no turn and no 15-second wait: the shop moves past them at their place in the order. When nobody can afford anything, no shopping round opens: the last-place card is still given out, then the round starts. The engine reports both, so `anim-shop-skip` can show a broke player's scene and the "nobody can buy" notice.

## Scope

- Roadmap row `shop-skip-broke`.
- [getting-cards.md, Card shop](../scope/getting-cards.md#card-shop), **When**: "The last-place card is given out first. A player who can't afford the cheapest option is skipped, and when nobody can, the shopping round is skipped and the round starts."
- [Owner decisions](owner-decisions.md) 82 (the rule; a price of 0 is allowed), 86 (the TV says why a broke player was skipped) and 88 (one short notice when nobody can buy, no per-player scenes).
- AGENTS.md: the engine is pure. Time and the seed still come in through `ActionMeta`.

## Files owned

From the roadmap: `src/engine/getting/shop.ts` and its tests, `src/engine/types.ts` (the `shopSkipped` event only).

**Needs a roadmap widening from main.** These files aren't owned, and no other wave-6 task owns them:

- `src/engine/actions/nextRound.ts`, **only the `continueNextRound` lines**. It calls `startRound(state, meta)` on the state from before `openShop`, so the "nobody can buy" event that `openShop` adds would be lost. It has to start the round from the state `openShop` returned.
- **The shop test files, setup scores only, with no assertion changes.** Their tests open a shop or move through it with players on the fixture's default score of 0, which is below the default cheapest price of 2. After this task those players are broke. The fix is the same in each: give the shoppers points in the setup (`score: 10`). The likely files are `actions/shopSkip.test.ts`, `shopBuy.test.ts`, `shopBuy.edge.test.ts`, `nextRound.test.ts`, `nextRound.edge.test.ts`, `playerLeaves.test.ts`, `playerLeaves.edge.test.ts`, `timerExpired.test.ts`, and `engine/pauseGate.edge.test.ts`, `resume.test.ts` and `resume.edge.test.ts`. The suite gives the exact list.
- `src/engine/actions/nextRound.test.ts` also gets one new test (see Tests), next to its setup fixes.

`src/engine/getting/index.ts` (`beforeRound`) is left alone.

New test file: `src/engine/getting/shop.broke.test.ts`, which runs the real `reduce`. `shop.test.ts` mocks `reduce` for the whole file.

## Not included

- **No wording, scene or screen.** The broke scene and the "nobody can buy" notice, with their wording, belong to `anim-shop-skip`. The shop screens belong to `wire-shop`. No i18n strings.
- **No change to `shopChoose`, `shopBuy` or `shopSkip`.** They already refuse an option the shopper can't afford, and a chosen or timed-out skip keeps its event as it is today.
- **No change to `AN/index.tsx`.** Both new event shapes are still `shopSkipped`, so its `Record<GameEvent["kind"], string>` compiles. `anim-shop` already calls `onDone` on any `shopSkipped` until `anim-shop-skip` takes over that entry.
- **No new config value.** The cheapest price is the minimum of `settings.shopPrices`, so prices the host changes in the lobby count. The two scene lengths are constants exported from `G/shop.ts` (see State), not settings.
- **No new action, event or pause for the wait.** The clock waits for the scenes by starting later (owner decision, 2026-12-18).

## State

In `src/engine/types.ts`, `GameEvent`'s `shopSkipped` becomes two variants:

```ts
  /**
   * A shop turn that ended without a purchase. `reason: "broke"`: the engine
   * skipped the player because their score is below the cheapest price, and
   * they got no timer. No reason: they chose Skip or their time ran out.
   */
  | { kind: "shopSkipped"; player: PlayerId; reason?: "broke" }
  /** Nobody could afford the cheapest option, so the shopping round never opened. */
  | { kind: "shopSkipped"; player: null; reason: "nobodyCanBuy" }
```

`PublicGameEvent` passes both through unchanged, and `view.ts` doesn't change.

**When the events come, in order within one action:**

- **Shop opens (`nextRound`, or the `resolveIncomingCard` that resumes a held next round):** the last-place `cardEarned` events, then one `broke` skip for each broke player before the first one who can pay. That player's turn and timer start, the timer after the scenes' wait (see below). Nobody broke gets a timer: `startTimer` runs only for a player who can pay.
- **After a purchase or a skip (`shopBuy`, `shopSkip`, `timerExpired`, `playerLeaves`):** that action's own events, then a `broke` skip for each broke player up to the next one who can pay. If nobody after them can pay, the round-start events follow, as they do after the last shopper today.
- **Nobody can pay:** the last-place `cardEarned` events, then exactly one `{ kind: "shopSkipped", player: null, reason: "nobodyCanBuy" }`, with no `broke` skips. The round starts in the same action, so `phase.kind` is `"turn"` and no `shop` phase is ever set. If the last-place card waits on a full-hand choice, the notice comes with the `resolveIncomingCard` that resumes the next round.
- A player is broke when `score < Math.min(...Object.values(settings.shopPrices))`, checked when their place comes. Only their own purchase changes their score during the shop, so the answer is the same as when the shop opened.

**The clock waits for the scenes (owner decision, 2026-12-18).** `G/shop.ts` exports two constants. The values are placeholders, and `anim-shop-skip` proposes the final lengths:

```ts
/** How long the TV's scene for one broke skip lasts. anim-shop-skip plays it for exactly this long. */
export const BROKE_SCENE_MS = 1500;
/** How long the TV's "nobody can buy" notice lasts. anim-shop-skip plays it for exactly this long. */
export const NOBODY_CAN_BUY_MS = 2500;
```

- **Next payer:** their shop timer starts at `now + skipped × BROKE_SCENE_MS`, where `skipped` is the number of broke players skipped in this action just before them. Only `startTimer`'s `now` argument moves. `timeLeft` caps at `durationMs`, so the clock shows a frozen 15 s during the scenes. This applies at the opening and after each purchase or skip.
- **Round start after trailing broke skips:** the first turn's timer waits in the same way: `startRound` gets `now + skipped × BROKE_SCENE_MS`.
- **Nobody can pay:** the first turn's timer starts at `now + NOBODY_CAN_BUY_MS`. `continueNextRound` passes `{ ...meta, now: meta.now + NOBODY_CAN_BUY_MS }` to `startRound`. This is safe because `startRound` uses `meta.now` only for the turn timer: `newRound` reads only `meta.seed`, and `startTurnFrom` passes `now` straight to `startTimer`. The `resolveIncomingCard` path goes through `continueNextRound` too, so it waits the same way.
- A timer started under a pause keeps today's behavior (`endsAt: null`, the full time), so the wait is dropped.

## Steps

### 1. The event type

- `types.ts`: the two variants above.
- **Check:** `pnpm typecheck`. Readers that map `shopSkipped` to `e.player` (`getting/index.test.ts:34`, `turn.test.ts:35`) still compile, because they only compare arrays.

### 2. Broke players skipped mid-shop

- `shop.ts`: add `cheapest(state)` and `broke(state, id)`. A player id missing from `players` doesn't count as broke, which keeps today's behavior. Add `seatFrom(state, index, meta)`. From `index` on, it appends a `broke` skip (`id: nextId`, then `nextId + 1`) for each broke player. It then starts the shop timer for the first player who can pay at `meta.now + skipped × BROKE_SCENE_MS`, or runs today's end path (`countdown: null`, `reduce` with `startRound` at that same shifted `now`, events joined). `startShopTimer` already takes `now`, so it doesn't change. Export `BROKE_SCENE_MS` and `NOBODY_CAN_BUY_MS`. `nextShopper` becomes `seatFrom(state, phase.index + 1, meta)`. `playerLeaves` already goes through `nextShopper`, so it gets the same behavior without changing.
- Fix the tests that break because their next shoppers have 0 points, as described under Files owned. Add the `nextShopper` tests.
- **Check:** the four commands.

### 3. Broke players at the opening, and nobody can buy

- `shop.ts`, `openShop`: if every player is broke, append the `nobodyCanBuy` event with `id: state.nextId`, set `nextId: state.nextId + 1`, and return without a `shop` phase or a timer. Otherwise set the `shop` phase at index 0 and call `seatFrom(state, 0, meta)`.
- `nextRound.ts`, `continueNextRound` (needs ownership):

  ```ts
  const opened = state.settings.shop ? openShop(state, meta) : state;
  if (opened.phase.kind === "shop") return opened;
  // openShop returns `state` itself unless it added the "nobody can buy" notice:
  // the first turn's clock waits for it.
  const wait = opened === state ? 0 : NOBODY_CAN_BUY_MS;
  const started = startRound(opened, { ...meta, now: meta.now + wait });
  ```

  The "nobody can play" fallback still returns `given`, which drops the notice together with the refused round start.

- Fix the tests that open a shop with 0-point players. Add the `openShop` tests and `shop.broke.test.ts`.
- **Check:** the four commands.

## Tests

`getting/shop.test.ts` (`reduce` mocked, as today):

- **"a player who can't afford the cheapest option is skipped at their place":** `roundNumber: 1`, scores ana 0, bruno 5, carla 5. `openShop` gives events `[{ kind: "shopSkipped", player: "ana", reason: "broke" }]`, the phase at `index: 1`, and the countdown owned by bruno.
- **"a broke player gets no timer":** the same start. The only timer started is bruno's, with a full 15 seconds (`endsAt` 16000). Ana never owns the countdown.
- **"a player with exactly the cheapest price gets a turn":** ana 2, prices at their defaults. The phase is at `index: 0`, the countdown is owned by ana, and there are no events.
- **"prices changed in the lobby set the cheapest":** `shopPrices` `{ defense: 3, common: 5, uncommon: 6, rare: 9 }`, ana 2, bruno 3. Ana is skipped as broke and bruno gets the turn.
- **"a shop price of 0 lets a player with no points shop":** `defense: 0`, everyone at 0. Ana gets the turn and there are no events.
- **"with nobody able to pay the shopping round is skipped":** all at 0, phase `roundEnd`. The phase is unchanged, `countdown` is `null`, the events are exactly `[{ kind: "shopSkipped", player: null, reason: "nobodyCanBuy" }]` with no `broke` skips, and `reduce` isn't called.
- **"no shop before round 2"** (existing): unchanged even with everyone at 0, and no notice.
- **"a broke player in the middle of the order is skipped at their place":** `shopAt(0)` with ana 10, bruno 0, carla 10. `nextShopper` gives the phase at `index: 2`, the countdown owned by carla, and one `broke` event for bruno.
- **"broke players after the last payer go straight to the round start":** `shopAt(0)` with bruno and carla at 0, and events `[ana's skip]`. `reduce` is called with `startRound`. The events are `[ana's skip, bruno broke, carla broke, …round start's]` and `countdown` is `null`.
- **"the next payer's clock waits one broke scene per broke player before them":** `shopAt(0)` with ana 10, bruno 0, carla 0, dani 10, `now` 1000. `nextShopper` gives dani's countdown `endsAt: 1000 + 2 × BROKE_SCENE_MS + 15000` and `durationMs: 15000`. At the opening, with ana 0 and bruno 10, bruno's `endsAt` is `1000 + BROKE_SCENE_MS + 15000`.
- **"a payer with no broke player before them gets the clock at now":** `shopAt(0)` with everyone at 10. Bruno's `endsAt` is `16000`.
- **"the round start waits for the broke scenes before it":** the "broke players after the last payer" start. `reduce` is called with `{ type: "startRound", now: 1000 + 2 × BROKE_SCENE_MS, seed: 3 }`.
- **"the existing nextShopper tests"**: their shoppers get `score: 10`.

`getting/shop.broke.test.ts` (real `reduce`, shop on, `roundNumber: 1`, phase `roundEnd`):

- **"with nobody able to pay the last-place card is still given out first, then the round starts":** ana 0, bruno 1, carla 1, so ana is last and nobody reaches 2. After `nextRound`, the event kinds are `["cardEarned" (source "lastPlace", ana), "shopSkipped" (nobodyCanBuy)]`, `phase.kind` is `"turn"`, `roundNumber` is 2, and the countdown isn't a shop timer.
- **"when nobody can pay the first turn's clock waits for the notice":** the same start, `now` 1000. The turn timer's `endsAt` is `1000 + NOBODY_CAN_BUY_MS + turnSeconds × 1000`.
- **"a last-place card to a full hand holds the notice until the discard":** the same scores, but ana's hand is full. `nextRound` leaves the phase at `roundEnd` with a pending card and no notice. `resolveIncomingCard` then gives the notice and starts the round, and the turn timer's `endsAt` also includes `NOBODY_CAN_BUY_MS`.
- **"a chosen skip has no reason":** ana and bruno at 10. After `shopSkip`, the event passes `toStrictEqual({ id: expect.any(Number), kind: "shopSkipped", player: "ana" })` and `not.toHaveProperty("reason")`.
- **"running out of time is a skip with no reason":** the same checks, through `timerExpired`.
- **"a buy followed by broke players starts the round":** ana 10, bruno and carla at 0. Ana buys `defense`. The events are `shopBought`, `cardEarned`, bruno broke, carla broke, and then the round starts.
- **"a shopper who leaves hands over past broke players":** four players, bruno shopping, carla at 0 and dani at 10. Bruno leaves. Carla is skipped as broke and dani gets the turn with a fresh timer.
- **"the same values give the same shop":** two runs of the broke sequence above are equal.

`actions/nextRound.test.ts`:

- **"when nobody can buy and nobody can play, the next round is refused":** shop on, everyone below the cheapest price, and the file's existing "nobody can play" setup. `next(state)` returns `state` itself, and no `nobodyCanBuy` event is added.

## Risks and questions

- **Roadmap ownership (for main).** The row needs widening for `src/engine/actions/nextRound.ts` (the `continueNextRound` lines only), the shop test files (setup scores only, with no assertion changes), and the one new test in `nextRound.test.ts`, all listed under Files owned. No other wave-6 task owns them. The alternative to the `nextRound.ts` change is to start the round inside `openShop`, but `continueNextRound` would still start it again from the old state. It doesn't work.
- **One event kind instead of a new one.** "Nobody can buy" is a second `shopSkipped` variant (`player: null`), not a new kind such as `shopUnaffordable`. A new kind would break `AN/index.tsx`'s exhaustive `fileFor`, which this task doesn't own, and `anim-shop-skip` owns only the `shopSkipped` entry there. The scope itself says the shopping round "is skipped". The cost is that consumers must check `reason` before `player`. `player: null` compiles silently in `view.players.find((p) => p.id === e.player)` and finds nobody. Both `anim-shop-skip` and `wire-shop` must check `reason` first, and `anim-shop-skip` must not play "Fecha a loja" on `nobodyCanBuy`.
- **Downstream contract: the close follows the last shop event of an action.** "Fecha a loja" plays after the action's last `shopBought` or `shopSkipped`, not after the first one that left the `shop` phase. For example, `[shopBought, cardEarned, broke, broke, round start]` closes after the second broke skip, not after the purchase. `anim-shop` must hand over to the close only when no shop event follows its purchase. `anim-shop-skip` needs a story "last purchase followed by broke skips" and a story for the `nobodyCanBuy` notice.
- **Downstream contract: the scene lengths come from the engine (owner requirement).** `anim-shop-skip` must import `BROKE_SCENE_MS` and `NOBODY_CAN_BUY_MS` from `src/engine/getting/shop.ts` and use them as its scene durations. It plays one broke scene per broke skip, and does not merge a run of them, so the TV and the clock stay in step. If it proposes other lengths, it changes the constants' values, not its own numbers.
- **Known limits of the wait.**
  - A pause during a scene drops the rest of the wait. The timer resumes with its full time, the capped `timeLeft`.
  - The purchase scene before trailing broke scenes isn't counted. That is the same as today, where the next shopper's clock starts during the purchase scene (decision 80).
  - Under reduced motion the stills may be shorter than the constants, so the clock can wait a little longer than the scene.
- **A refused round start at the end of the shop (today's behavior, not fixed here).** When the end path's `startRound` is refused because nobody can play, the phase stays `shop` with `countdown: null`, and the action's events are kept, broke skips included. That is how `nextShopper` already behaves today.
- **Test churn.** About ten unowned test files need `score: 10` added to their setup. It is mechanical, but `code-reviewer` should check that no assertion changed meaning.
- **Decided by the owner (2026-12-18): scenes that play while the next timer runs.** The clock waits for the scenes, using the constants above, with no new action or event.
- **Rules:** decisions 82, 86 and 88 answer them, with the owner's 2026-12-18 decision on the wait. No questions are open. The wording of the broke scene and of the notice is `anim-shop-skip`'s to propose.
