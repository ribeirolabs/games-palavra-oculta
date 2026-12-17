# Plan: anim-shop

## Goal

A purchase clears the table. The other cards fly off, and the bought one turns over in the middle as its price counts off the score. Then it drops into the hand. A defense stays face down, and a full hand loses its discard first, from the slot it was in. When another buyer is waiting, the result holds only briefly.

## Scope

- Design `animations`, group Loja, in `addStage('st-loja', …)` of `docs/design/animations/index.html`. Shared pieces: `buy`, `toDavi`, `leaveCards`.
  - "Compra uma carta" (`lj_compra`), from "Escolhe" at 6 s.
  - "Mão cheia" (`lj_cheia`), from "Sai o Raio-X" at 4.5 s.
  - "Compra uma defesa" (`lj_defesa`).
- [getting-cards.md](../scope/getting-cards.md), Card shop: mystery options, prices, 15 seconds each, and a full hand discards only if the purchase goes through.
- [cards.md](../scope/cards.md), Hidden defense cards: a defense comes in face down.
- [ui-shop](ui-shop.md): `Shop` is the first frame, and `ShopBought` is the purchase's result frame.
- [anim-kit](anim-kit.md): the layer, `motion.ts` and the contract every `anim-*` follows.
- [engine-event-details](engine-event-details.md): `shopBought.discardedIndex`.
- AGENTS.md: the TV never shows which defense a face-down card is.

## Files owned

From the roadmap: `src/animations/anim-shop.tsx`. Under the "Tests and stories" rule, also `src/animations/anim-shop.stories.tsx`. No translation file: the text is `Shop`'s and `ShopBought`'s.

## Not included

- **No skipping and no closing.** "Pula e passa a vez" (the Pular tap, the time-out shake, the table rolling to the next buyer) and "Fecha a loja" (the shop packing up into the round) are moved to a later task, `anim-shop-skip`, for the roadmap. Here `shopSkipped` calls `onDone` at once, and after the last purchase the layer goes and the new round's stage shows.
  - The roadmap row still says "four scenes … and skipping", so it needs that change.
- **No opening.** "Abre a loja" and "Dá as cartas" happen when the shopping round starts, which fires no event.
- **No choosing.** The full hand's "Escolhe" and "Qual carta sai?" are the shop moment's steps (`wire-shop`), shown before the purchase. The scene starts at the discard.
- **No `cardEarned` of its own.** A purchase fires `shopBought`, then `cardEarned` with `source: "shop"`. This file reads the card from that second event, and `anim-earn-card` skips it.
- **No score flying out of the header.** The reference turns the header's score into the result's big number. Here the result's number appears in its place instead (see Decisions).
- **No admin animation.** The admin has no stage.

## How it draws

It follows [anim-kit](anim-kit.md)'s contract, with the helpers of `src/animations/motion.ts`:

- `export default function ShopAnimation({ event, view, onDone }: AnimationProps)` returns `<div ref={root} className="absolute inset-0">` on the layer's 1920×1080 canvas, so reference px are canvas px.
- It draws copies with the existing components, in the state before the event, and moves their parts. The screen under it already shows the state after: the next buyer's shop, or the new round. What it draws is frozen at mount (`useState(() => …)`).
- Parts of the copies are found by text and by the accessible names the components already render, built with the same `t()` calls. A part not found doesn't move, and nothing throws. Boxes are measured with `toLayer`.
- One `useLayoutEffect` runs one `timeline()`:
  - `play` makes the moves.
  - `after` handles the card swap and `onDone`.
  - The score counts down in one `requestAnimationFrame` loop, which the cleanup cancels along with `stop()`.
  - `reducedMotion()` is checked first.

## Steps

### 1. Buying a card

`src/animations/anim-shop.tsx`:

- **`shopSkipped`:** nothing is drawn, and an effect calls `onDone`.
- **Reading a `shopBought`:**
  - The bought card is the `card` of the first later event in `view.events` with `kind: "cardEarned"`, `source: "shop"` and the same player. That card is a `PublicCard`, so a defense is already masked. With none, `onDone` at once.
  - `price` is `view.settings.shopPrices[event.option]`.
  - `next` (another buyer follows) is `view.phase.kind === "shop"`.
  - `nextRound` is `view.roundNumber + 1` while `next`, and `view.roundNumber` once the round has started.
- **The buyer before:** their view entry with `score + price`. Their hand is the view's hand without its last card (the bought one, which `giveCard` appended). When `event.discardedIndex` isn't `null`, `event.discarded` goes back in at that index.
- **The shop copy:** `Shop` with the buyer before, `prices`, `option` (`event.option` when the hand was full, the discard step, else `null`), and no handlers. The timer is frozen at 12 s: `{ id: "anim", kind: "shop", owner, durationMs: 15000, endsAt: 12000, remainingMs: 12000 }` with `now={0}`.
- **The result copy:** `ShopBought` with the name, option, card, the score after, `price` and `nextRound`, stacked above. It starts hidden, with its card and info parts hidden too.
- **Parts of the shop copy:**
  - **Options:** the first ancestor of `[aria-label=t("ui-card.back.common")]` with four children. Its children are, in order, defense, common, uncommon and rare. Each one's card is its `[role="group"]` or button, and its "keeps" line is its last child.
  - **Header:** the parent of the element whose text is the buyer's name, then that element's parent.
  - **Ring:** `[role="timer"]`'s parent.
  - **Divider:** the options row's next sibling.
  - **Hand:** the held cards and the `[role="img"]` named `t("ui-shop.empty")`.
  - **Pular:** the element whose text starts with `t("ui-shop.skip")`.
  - **Floor:** the root's second child.
- **Parts of the result copy:** its backdrop and floor (the root's first two children), the line (text `t("ui-shop.bought", …)`), the score and the delta, the text lines, and the card box (the root's last child).
- **The scene.** Time zero is the reference's "Escolhe" at 6 s, so `a = 0.3`.
  - **Escolhe (0):** the chosen option's card grows to 1.045 (0.2 s with `out`). At 0.1 the ring shrinks to 0.5 and fades (0.2 s with `inn`).
  - **The table clears (`a`):**
    - The other three options fly up and outward: y −620, x ∓60 and r ∓5, in 0.4 s with `inn`, 0.06 s apart, from `a + 0.08`.
    - All four "keeps" lines fade down 14 px (0.2 s).
    - The divider fades.
    - Pular slides 90 px right and fades (0.25 s).
    - The hand slides 330 px down and hides (0.32 s with `inn`, 0.04 s apart). The empty slots fade (0.15 s, from `a + 0.25`).
    - The header rises 24 px and fades (0.22 s with `inn`).
    - At `a + 0.2` the floor's height eases from 492 to 404 px (0.5 s with `io`). The result copy's backdrop and floor fade in over it (0.5 s), with their info still hidden.
  - **The card comes forward (`m = a + 0.25`):**
    - The chosen option's card hides, and the flying card takes over in its place. It is a box with `transform-style: preserve-3d`. Its front is `Card card={card} size="detail"`, and its back is `Card card={{ faceDown: true, back: option }} size="detail"`, turned 180deg. Both have `backface-visibility: hidden`.
    - It starts with the option's measured box and moves to the result's card box (top-left 100, 296, 540 wide) in 0.75 s with `io`.
    - From `m + 0.1` it turns, `rotateY(180deg)` → `360deg`, in 0.65 s with `io`.
    - At `m + 0.75` it hides and the result's own card shows, in the same place.
  - **The result (`m + 0.7`):** the line comes in from 40 px right (0.4 s with `out`).
  - **The price (`z = m + 1.15`):**
    - The delta pops from 1.7 and fades in (0.25 s with `out`).
    - At `z + 0.3` the score, shown as `score + price`, counts down to `score` over `price · 0.13` s. It bumps from 1.28 at the end (`e`, 0.28 s with `out`).
    - The text line rises 18 px and fades in at `e + 0.2` (0.4 s with `out`).
  - **Vai para a mão (`q`):**
    - `q` is `e + 1` while `next`, since the next buyer's 15 s are already running under the layer. Otherwise it is `e + 2.9`, the reference's hold.
    - The text lines go (10 px, 0.22 s), and the result copy fades out (0.4 s).
    - The shop copy's hand comes back up from 330 px below (0.4 s with `out`, 0.05 s apart, from `q + 0.1`). Its empty slots fade in at `q + 0.3`.
    - From `q + 0.2` the result's card shrinks into the buyer's first empty slot (measured at mount), in 0.65 s with `io`. It settles 4 px up at `q + 0.85` (0.09 s with `out`), then back (0.14 s with `io`).
  - **End:** `q + 1.1`. Under the layer is the next buyer's shop or, after the last buyer, the new round's stage.
- **Reduced motion:** `ShopBought`, still, for 1 s while `next`, or 2.9 s otherwise, then `onDone`.
- **Story:** `anim-shop.stories.tsx`, title `Animations/Shop`, `layout: "fullscreen"`.
  - Inside `<main className="relative h-[1080px] w-[1920px]">`, a `Stage` with the after moment in `overlay`: the next buyer's `Shop`, or the stage of the new round. After it, `<AnimationLayer>` (anim-kit) holds the animation until `onDone`. "Replay" remounts it.
  - Views are `publicView(makeState(…))` in the `shop` phase, with `shopBought` (with `discardedIndex`) and `cardEarned` by hand on `events`.
- **Check:** all four commands. "Buy, last buyer" side by side with "Compra uma carta" from "Escolhe": same beats and times. "Buy" is the same up to the result, with the shorter hold.

### 2. A defense, and a full hand

- **A defense** (the card is face down, `card.faceDown`): no turn. The flying card's front is the defense back too, so it only grows. The result shows the two `faceDown` lines, the second at `e + 0.65`. The hold is 0.3 s longer: `q` is `e + 1.3` while `next`, otherwise `e + 3.2`, and reduced motion holds 0.3 s longer too. A face-down defense never shows anything but its back, here or in the result.
- **A full hand** (`event.discardedIndex !== null`): the shop copy is at its discard step, with a mark on every hand card and "Qual carta sai?". Time zero is the reference's "Sai o Raio-X" at 4.5 s.
  - **Sai (0):**
    - The discarded card (the copy's hand card at `discardedIndex`) lifts 22 px (0.2 s with `out`).
    - Its mark bumps to 1.35 (0.14 s with `out`), then back (0.2 s with `io`). The other marks shrink out from 0.1 (0.18 s with `inn`).
    - The note and the ring fade at 0.1 (0.2 s).
    - At 0.45 it falls: y +370 and r −14 in 0.42 s with `inn`. It is gone at 0.87, and its slot shows the empty well.
  - **The purchase** then runs as step 1 from `a = 0.8`, with no "Escolhe" beat. The emptied slot is the first empty slot, where the new card drops. The real hand after has the new card at the end, so if the discard wasn't the last card, the cards close up when the layer goes (see Risks).
- Stories for a defense and for a full hand. **Check:** all four commands, side by side with "Compra uma defesa" and with "Mão cheia" from "Sai o Raio-X".

## Stories

`Animations/Shop`, each one replayable:

- **Buy:** Nina buys an Incomum and gets X-Ray, 17 → 13, Davi next. The result holds 1 s.
- **Buy, last buyer:** the reference's full hold, then the new round's stage.
- **Buy a defense:** 17 → 15, the defense back all the way, "Vai virada para a mão". Inspect the DOM: no defense id anywhere.
- **Full hand, first card thrown away:** X-Ray at slot 0 thrown away, Dobro bought.
- **Full hand, last card thrown away.**
- **Full hand, a face-down defense thrown away:** it falls as its back.
- **Rare:** rare back, rare face with its pips.
- **Long name:** "Maria Eduarda Albuquerque" in the header and the result line.
- **Skipped:** `shopSkipped` calls `onDone` with nothing drawn.

## Risks and questions

- **Found by text and structure.** The shop's parts come from `Shop`'s and `ShopBought`'s nesting (the options row, the header, the root's children). A change there stops that part from moving, and the stories show it.
- **The next buyer's timer.** With a 4-point price, the scene lasts about 4.6 s while the next buyer's 15 s run under the layer. The shorter hold cuts about 1.9 s of that. Pausing that timer during the animation would be an engine or wiring change (see Decisions).
- **The new card's slot.** The card drops into the slot the discard left, but `giveCard` appends it at the end. When the discard wasn't the last card, the real hand under the layer is in another order, and the cards jump when the layer goes. The first-card story shows how much.
- **The frozen timer.** The copy shows 12 s, not the seconds that were left: the view after has the next buyer's timer, not the old one.

## Decisions for the owner

- Assumed: while another buyer waits, the result holds 1 s (1.3 s for a defense) instead of the reference's 2.9 s, and their timer isn't paused. Why: their 15 s run under the layer. If the owner prefers the full hold, the shop timer would need to start after the animation, which is a wiring task. (default)
- Assumed: skipping and closing the shop are a later task (`anim-shop-skip`), and after the last purchase the new round appears with no closing beat. Why: review, to keep this task to one review. (default)
- Assumed: the bought card drops into the slot the discard left, matching the discard step, and the hand closes up when the layer goes. Why: dropping it at the end would need the other cards to slide first, a beat the reference doesn't have. (default)
- Assumed: the result's score appears in place and counts down, instead of flying out of the header as in the reference. Why: the header and the result are two components, and the score's start and end sizes and fonts differ. A crossfade keeps it readable. (default)
- Assumed: the timer copy shows 12 s. Why: see Risks. (default)
- Assumed: parts are found by text and accessible names, as in `anim-letter`. (default)
