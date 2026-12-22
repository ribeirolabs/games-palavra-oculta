# Plan: shop-leave-rules

## Goal

The shop starts with the coming round's starting player. A broke player gets a shop turn with no clock, and only Pular moves it on. When nobody can pay, the game waits on the "nobody can buy" notice until Continuar. After a full-hand choice, the shop clock waits for the choice's scene.

## Scope

[Roadmap entry](roadmap/wave-8.md#shop-leave-rules), [getting-cards.md, Card shop](../scope/getting-cards.md#card-shop) (When, Timer), and [owner decisions](owner-decisions.md) 102, 104, 215 and 219 (the shop-leave-rules row).

## Files owned

These are the roadmap's files. `E/timer.ts` isn't needed. I read "the reducer entry" as a new `A/closeNobodyCanBuy.ts` plus its line in `E/reduce.ts`.

**This needs a roadmap widening from main:**

- `A/nextRound.ts`, `continueNextRound` only, because it adds `NOBODY_CAN_BUY_MS`.
- `src/screens/undo.ts`, one `what` entry, to compile.
- `src/screens/single/moments/shop.tsx` (`ShopFallback`), two lines: its skip sends `closeNobodyCanBuy` while `phase.nobodyCanBuy` is set, so an all-broke shop doesn't stall the app before wire-shop lands. wire-shop replaces it.
- nextRound.edge's "nobody able to afford anything".
- The test setups in `A/shopSkip.test.ts`, `A/shopBuy.test.ts`, `A/shopBuy.edge.test.ts`, `E/pauseGate.edge.test.ts` and `E/lastPlaceHold.edge.test.ts`.

`src/animations/index.tsx` and `anim-shop.stories.tsx` don't import the constants, and no event kind is added, so they stay as they are.

## Not included

- No screens, stories or animations.
- No change to `shopBuy.ts`, `shopSkip.ts` or `timerExpired.ts`. They already refuse an option the player can't afford, and they refuse when `order[index]` is missing.

## State

- **The notice:** `Phase`'s shop gains `nobodyCanBuy?: true`. While the notice waits, `index` is `order.length`, so nobody has a turn, with `option: null` and `countdown: null`. `publicView` passes `phase` through, so a reloaded TV reads `view.phase.nobodyCanBuy`. No screen needs a new `phase.kind`, and the notice holds only ids, so nothing leaks.
- **The broke turn:** the normal shop phase at that player's `index`, with `countdown: null`. Screens see it as `countdown === null` with `order[index]` set, and `Shop` already dims the options the player can't afford. No new view field.
- **The action:** `{ type: "closeNobodyCanBuy" }` with `now` and `seed`. It is refused unless the phase is the notice with no card details open, and refused if the round can't start. In `refusedWhileHeld` it is `false`, like `closeLastPlaceCards`, so under a host pause it starts the round with the turn clock stopped. Its undo label is `"wire-undo.nextRound"`.
- **The events:** the skip becomes `{ kind: "shopSkipped"; player: PlayerId }`, because `reason: "broke"` goes and a broke Pular is a plain skip. `{ kind: "shopSkipped"; player: null; reason: "nobodyCanBuy" }` stays and marks the notice's arrival. anim-shop-skip tells the opening from the mid-shop case by `before?.phase`.
- **Removed:** `BROKE_SCENE_MS` and `NOBODY_CAN_BUY_MS`.
- **i18n:** `shop-leave-rules.nobodyCanBuy`, `.roundStarts` and `.continue`, shaped like `fix-last-place-card-wait.ts`. The glob in `i18n/index.ts` registers the file.
- **Leave, undo and podium:** a leave during the notice only shortens `order`, and `index` stays `order.length`. Undo restores snapshots, so undoing Continuar brings the notice back. `endGame` works from the notice.

## Steps

### 1. The shop order

- Export `nextStarter` from `startRound.ts`, and have `openShop` rotate the ids to start there. Tests not about the order set `makeRound({ startingPlayer: <last seat> })`.
- **Check:** the four commands.

### 2. The broke turn and the notice at the opening

- `seatFrom` gives a broke player `countdown: null`. Anyone else gets `startShopTimer` at `meta.now`.
- Past the end, an exported `endShop(state, meta)` clears the countdown, starts the round at `meta.now` and keeps the events.
- With everyone broke, `openShop` sets the notice and its event.
- Remove both constants and the wait in `continueNextRound`.
- Add the type, the handler, the `reduce.ts` and `undo.ts` entries, and the i18n file.
- **Check:** the four commands.

### 3. Leaving during the shop

- An exported `leaveShop(before, removed, player, meta)` shows the notice when all of these hold:
  - the leaver could pay;
  - they were still to shop (`at >= index`);
  - everyone left from the current place on is broke;
  - someone is still left from the current place on (if nobody is, the last shopper left and the round starts, as today).
- The notice branch sets `index: order.length`, `option: null` and `countdown: null`, so the leaver's clock doesn't stay running.
- Otherwise it does what it does today. On their own turn, the next player is seated; for anyone else, only `order` and `index` change.
- `playerLeaves.ts`'s shop branch becomes this one call.
- **Check:** the four commands.

### 4. Decision 219

- After `holdTurnTimer`, `settleIncoming` holds a running `countdown` of `kind: "shop"` only (never a reaction or afterMiss one) for `choiceSceneMs`. That means `endsAt + ms` and `heldUntil = now + ms`.
- Moving the `incomingCard` pause is no longer needed. It only kept the broke offsets, which are gone, and either order now gives the same clocks.
- **Check:** the four commands.

## Tests

- **"the shop starts with the coming round's starting player and wraps round"** (shop): everyone at 10 and `startingPlayer: "bruno"` give `[carla, ana, bruno]`.
- **"the shop order is the next round's turn order"** (nextRound.edge): after everyone skips, carla starts the round.
- **"after the starter left mid-round the shop starts with the player after their seat"** (nextRound.edge): four players, bruno the starter. He leaves, and the order is `[carla, dani, ana]`.
- **"a broke player's shop turn has no clock"** (shop): ana at 0 first gives `index` 0 and `countdown: null`.
- **"a broke player's shop turn refuses a purchase"** (shop.broke): each `shopChoose`, and `shopBuy`, returns the state.
- **"a broke player's turn moves on only on a skip"** (shop.broke): `shopSkip` gives a plain skip, and the next payer's clock ends at `now` + 15 s. `timerExpired` is refused.
- **"with nobody able to pay the shop waits on the notice"** (shop): everyone at 0 gives the notice phase and one event. `shopSkip` is refused.
- **"Continuar on the notice starts the round from its now"** (shop.broke): at 7000 it gives `turn`, round 2 and `endsAt` 7000 + turnMs. A second press is refused.
- **"Continuar is refused outside the notice"** (shop.broke): in a payer's turn, and at `roundEnd`.
- **"the last payer leaving with only broke players after them gives the notice"** (shop.broke.edge): ana at 10 on her turn, the rest at 0. The result is `[bruno, carla]`, one event and `countdown: null`.
- **"a payer leaving during a broke turn with only broke players left gives the notice"** (shop.broke.edge).
- **"a payer after the leaver still gets the shop"** (shop.broke): bruno at 0 gets a clockless turn, and carla is still to come.
- **"the last shopper leaving starts the round"** (playerLeaves): it also expects no `shopSkipped`.
- **"a leave during the notice keeps it waiting"** (shop.broke.edge).
- **"the last-place owner leaving during the choice with nobody able to pay gives the notice once"** (resume.edge), for decision 104 with "rare cards count down once".
- **"under a host pause the owner leaving during the choice opens the shop with its clock stopped at full time"** (resume.edge).
- **"Continuar under a host pause starts the turn clock stopped"** (shop.broke.edge).
- **"the same actions replay to the same game"** (shop.broke.edge): a broke turn, a leave, the notice and Continuar.

**Existing expectations that change:**

- **Decision 219:** resume "with the shop on it holds back the shop" ends at `55000 + keep × 1000`, and resume.edge "a tie where one hand has room" at `55000 + refuse × 1000`.
- **The order:** shop "the shop opens in turn order", nextRound.edge "newcomer last", playerLeaves.edge "leaves at the round end" (`[carla, ana]`) and lastPlaceHold.edge "joined during the hold".
- **A clockless turn instead of a skip:** shop's "skipped at their place" (both), "a broke player gets no timer", "prices changed in the lobby" and "broke players after the last payer", and shop.broke's "a buy followed by broke players" and "a shopper who leaves hands over past broke players".
- **The notice instead of the round:** shop "the shopping round is skipped", nextRound.edge "nobody able to afford anything", shop.broke's three nobody-can-pay cases, shop.broke.edge's "tied at zero" and "joins when everyone is broke", and lastPlaceHold.edge "nobody able to pay".
- **Deleted, since they test broke scenes:**
  - shop's two "waits … broke scene" cases;
  - shop.broke.edge's eight-player case, both delayed-timer cases, the timed-out shopper and the pause during a scene;
  - shop.broke.edge's leave under pause past broke players, both "leaving … starts the round", "leaves before their place" and "broke skips never change a score".

## Risks

- A test loop that skips while `phase.kind === "shop"` hangs on the notice.
- If nobody can play, Continuar is refused and the notice stays, as at today's shop end (decided: same as today).
- Continuar works under a host pause, like the last-place Continuar (decided: same pattern).
- Step 2 is large: build it as two commits, first the clockless turn, `endShop` and removing `BROKE_SCENE_MS`, then the notice, the action and removing `NOBODY_CAN_BUY_MS`.
- Decision 219 isn't in getting-cards.md yet: main adds a line to Timer.
