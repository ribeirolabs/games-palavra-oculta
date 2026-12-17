# Plan: shop-round

## Goal

With the card shop on, from round 2 on, a shopping round opens before the word appears. Each player gets a turn in order with 15 seconds of their own. Skip, or the time running out, moves on to the next player, and after the last one the round starts.

## Scope

- [getting-cards.md, Card shop](../scope/getting-cards.md#card-shop): "**When:** a shopping round runs before each round, from the second one on, before the word appears. In turn order, each player buys one card or skips. The last-place card is given out first." "**Timer:** each player has 15 seconds, separate from the turn timer. Running out of time counts as skipping." "**Full hand:** … skipping at that point costs nothing."
- [rules.md, Turns](../scope/rules.md#turns): the shop timer pauses with the host's pause, the menu and the peek.
- [technical.md](../scope/technical.md), Timers.

## Files owned

From the roadmap: `src/engine/getting/shop.ts`, `src/engine/actions/shopSkip.ts`. Under the "Tests and stories" rule, also `src/engine/getting/shop.test.ts` (replaces the placeholder test) and `src/engine/actions/shopSkip.test.ts`.

## Not included

- No buying, no `shopChoose`, no discard: `shop-buy` (wave 4) handles `shopChoose` and `shopBuy` in `src/engine/actions/shopBuy.ts`. It calls `nextShopper` from here after a purchase.
- No call site. `beforeRound` (`getting/index.ts`) calls `openShop` after the last-place card, and `engine-next-round` calls `beforeRound`.
- No screen: `ui-shop` and `wire-shop`.
- No pause rules: `src/engine/timer.ts` already pauses a `shop` timer for `manual`, `menu`, `peek` and `cardDetails`.
- No player leaving mid-shop (G13, `engine-player-leaves`).

## Steps

### 1. Open the shop and move between players

`src/engine/getting/shop.ts`: replace the placeholder body, keep the `GiveCards` type on `openShop`.

- `openShop(state, meta)`: `state.roundNumber` is the round just played (`startRound` raises it), so `upcoming = state.roundNumber + 1`. If `upcoming < config.shopFromRound`, return the state unchanged. Otherwise set `phase` to `{ kind: "shop", order: state.players.map((p) => p.id), index: 0, option: null }` and start the first player's timer.
- Private `startShopTimer(state, now)`: `startTimer(state, "countdown", { kind: "shop", owner: order[index], durationMs: config.shopSeconds * 1000, onExpire: { type: "shopSkip" } }, now)`.
- `export function nextShopper(state: GameState, meta: ActionMeta): GameState`: outside the shop phase, return the state unchanged. If another player is left, `index + 1`, `option: null`, and a fresh timer. After the last player, clear `countdown`, then `next = reduce(cleared, { type: "startRound", ...meta })`. `reduce` starts each action from empty `events`, so keep the earlier ones (a `shopSkipped` or `shopBought` from this action): return `cleared` when `next === cleared` (start refused), otherwise `{ ...next, events: [...cleared.events, ...next.events] }`.
- `reduce` is called inside the function only, never at load time, as in `timerExpired.ts`, so the cycle `reduce → actions → getting → reduce` stays safe.

`src/engine/getting/shop.test.ts`: the `openShop` and `nextShopper` tests below, with `../reduce` mocked as in `timerExpired.test.ts`.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 2. `shopSkip`

`src/engine/actions/shopSkip.ts`: default-exports `{ shopSkip } satisfies ActionHandlers`.

- Outside the shop phase: return the state unchanged.
- Otherwise add `{ id: nextId, kind: "shopSkipped", player: order[index] }` to `events`, raise `nextId`, and return `nextShopper(…, action)`. Score and hand are untouched, also when an option was already chosen.

`src/engine/actions/shopSkip.test.ts`: the `shopSkip` tests below, through the real `reduce`.

Check: the four commands pass.

## State

No type changes. Used as they are: `Phase` `shop` (`order`, `index`, `option`), `TimerKind` `shop`, `Timer.onExpire`, `GameEvent` `shopSkipped`, `ActionInput` `shopSkip` and `startRound`, `ActionMeta`, `startTimer` (`timer.ts`), `config.shopFromRound`, `config.shopSeconds`.

New export from `src/engine/getting/shop.ts`: `nextShopper`, for `shop-buy`.

## Tests

`shop.test.ts` (`../reduce` mocked; `meta = { now: 1000, seed: 3 }`):

`roundNumber` is the round just played, so `roundNumber: 1` opens the shop before round 2.

- No shop before round 2: `roundNumber: 0` → unchanged (`toBe`).
- The shop opens in turn order: `roundNumber: 1`, players ana, bruno, carla → `phase` is `{ kind: "shop", order: ["ana", "bruno", "carla"], index: 0, option: null }`.
- Each player has 15 seconds: → `countdown` has `kind: "shop"`, `owner: "ana"`, `durationMs: 15000`, `endsAt: 16000`, `onExpire: { type: "shopSkip" }`.
- The shop timer is separate from the turn timer: a `turnTimer` in the state → unchanged after `openShop`.
- A shop opened during a host pause waits: `pauseReasons: ["menu"]` → `countdown.endsAt` is `null`.
- The next player gets a fresh 15 seconds: shop at index 0 → `nextShopper` gives index 1, `owner: "bruno"`, a new timer id, `option: null`.
- The round starts after the last player: shop at index 2 of 3 → `reduce` called once with `countdown: null` and `{ type: "startRound", now: 1000, seed: 3 }`, and its result returned.
- The last shopper's skip is kept with the round start's events: state with `events: [shopSkipped for carla]`, mocked `reduce` returning `events: [marker]` → `events` is `[shopSkipped, marker]`.
- A refused round start keeps the shop's events once: mocked `reduce` returning its input → the cleared state, `events` not duplicated.
- Outside the shop nothing moves: `phase: { kind: "turn" }` → `nextShopper` returns the state unchanged.

`shopSkip.test.ts` (real `reduce`; `openShop` builds the starting state at `roundNumber: 1`):

- Skip moves to the next player: `shopSkip` → index 1, `owner: "bruno"`, one `shopSkipped` event for ana, scores and hands unchanged.
- Skipping after choosing an option costs nothing: `option: "rare"`, a full hand → index 1, `option: null`, same score and hand.
- Running out of time counts as skipping: `timerExpired` with the countdown's id at `now >= endsAt` → index 1, a `shopSkipped` event for ana.
- A stale expiry doesn't skip twice: skip by hand, then `timerExpired` with ana's old timer id → unchanged.
- A paused shop timer doesn't skip: `setPause` isn't merged yet, so the state is built with `pauseReasons: ["manual"]` and a paused countdown, then `timerExpired` → unchanged.
- Skip is refused outside the shop: `phase: { kind: "turn" }` → unchanged.

## Risks and questions

- **`engine-start-round` must accept a start from the shop.** After the last shopper, this task reduces `startRound` while `phase.kind` is `shop`. Its plan (same wave) must allow that phase, next to round end and a new game.
- **A card waiting from last place during the shop.** If last place's card waits for the full-hand choice, the shop still opens. Whether the shop timer should pause while a card waits is G20 territory (`wire-incoming-card`).
- **Nothing on screen until `wire-shop`** (roadmap risk). The timers still run out, so the game never freezes.

## Decisions for the owner

- The shop goes in the players' list order, starting from the first player, not from the next round's starting player. Why: "in turn order" names the order, not a start, and the next starting player is only picked by `startRound`, after the shop. Options aren't shared between players, so the order doesn't change what anyone can get. (confirmed by product-manager)
- A player who joined at this round's end shops too. Why: screens.md only stops joining during the shop, and they are a player like the others. (confirmed by product-manager)
