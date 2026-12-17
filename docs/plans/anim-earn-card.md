# Plan: anim-earn-card

## Goal

An earned card comes out of the streak tray, grows out of the prize star, or pops in at the center. It turns over in the middle of the stage over a dark veil and drops into the player's hand. With a full hand, the hand rises instead, with a red mark on every card and "Qual carta sai?". A defense arrives face down and never turns.

## Scope

- Design `animations`, group Na vez: "Ganha uma carta" (`carta`, built on `ganha()`), "Ganha com a mão cheia" (`cheia`), and the second half of "Letra com estrela" (`estrela`, from "Vira uma carta" at 2.85 s), in `addStage('st-ataque', …)` of `docs/design/animations/index.html`.
- [design/README](../design/README.md), Look: the same object travels instead of fading out and in.
- [cards.md](../scope/cards.md), Hand rules, and Hidden defense cards: dealt face down. [getting-cards.md](../scope/getting-cards.md): streak, prize, last place.
- [ui-incoming-card](ui-incoming-card.md): `IncomingCard`'s two steps are this animation's frames.
- [anim-kit](anim-kit.md): the layer, `motion.ts` and the contract every `anim-*` follows.
- AGENTS.md: the TV never shows which defense a face-down card is.

## Files owned

From the roadmap: `src/animations/anim-earn-card.tsx`. Under the "Tests and stories" rule, also `src/animations/anim-earn-card.stories.tsx`. No translation file: the text is `IncomingCard`'s.

## Not included

- **No shop card.** A purchase fires `shopBought`, then `cardEarned` with `source: "shop"`. `anim-shop` plays both, so this file skips `"shop"`.
- **No starting hand.** `source: "start"` is skipped: the deal doesn't animate (engine-create-game).
- **No discard.** Choosing which card leaves is `resolveIncomingCard`, which fires no event. The reference's "Escolhe o Raio-X", "Sai da mão" and "A nova entra" don't play (see Decisions).
- **No last diamond.** The diamond that completes the streak pops in `anim-letter`, so this scene starts after it.
- **No Capture.** A captured card fires `attackDefended` only (card-capture), which is `anim-attack-defend`'s.

## How it draws

It follows [anim-kit](anim-kit.md)'s contract, with the helpers of `src/animations/motion.ts`:

- `export default function EarnCardAnimation({ event, view, onDone }: AnimationProps)` returns `<div ref={root} className="absolute inset-0">` on the layer's 1920×1080 canvas, so reference px are canvas px.
- It draws copies with the existing components, in the state before the event, and moves their parts. The screen under it already shows the state after, so when the layer goes nothing jumps. What it draws is frozen at mount (`useState(() => …)`).
- Real screen parts are looked up from `partsRoot(root.current)`, by the accessible names the components already render, built with the same `t()` calls. A part not found doesn't move, and nothing throws. Boxes are measured with `toLayer`.
- `place(…, x, y, s, r)` below is `place(home(el, root.current), x, y, s, r)`, with `home` measured before the first move.
- One `useLayoutEffect` runs one `timeline()`:
  - `play` makes the moves.
  - `after` switches to the choose step and calls `onDone`.
  - The cleanup calls `stop()`.
  - `reducedMotion()` is checked first.

## Steps

### 1. A card that pops in at the center

`src/animations/anim-earn-card.tsx`, for `cardEarned`:

- **Skipped sources:** `"shop"` and `"start"` render nothing and call `onDone` from an effect.
- **Copies, on mount:**
  - **Frame:** `IncomingCard step="reveal"` with the earner's name, `event.card`, `event.source` and their hand. Its veil starts at opacity 0 and its caption is hidden. Its own card is hidden too: the `[role="group"]` named `t("i18n-cards.<id>.name")`, or `t("i18n-cards.faceDown.label")` for a face-down card.
  - **The flying card:** a 186×252 box with `transform-style: preserve-3d`. Its front is `Card card={event.card}` and its back is `Card` with `back`, turned 180deg. Both faces have `backface-visibility: hidden`. The back is the defense back for a face-down card, otherwise the back of the card's rarity from `config.rarity`.
- **Other sources** (`lastPlace`, `steal`): reference times of the star scene minus 2.85 s:
  - 0: the veil comes in (opacity 0 → 1, 0.4 s).
  - 0.45: the card shows its back at the center, `place(…, 746.1, 240, 1.5)` → `place(…, 746.1, 240, 2.3)`, in 0.32 s with `back`. It fades in over 0.1 s.
  - 1.3: it turns over, `transform: perspective(1600px) rotateY(180deg)` → `360deg`, in 0.55 s with `io`. A face-down card doesn't turn, so the defense back stays.
  - 1.85: the frame's caption fades in (0.3 s).
- **To the hand (3.15):** the caption and the veil fade out (0.4 s). The card goes to its slot in 0.55 s with `io`. It settles at 3.7 (0.1 s with `out`: scale 0.98, 4 px up) and at 3.8 (0.12 s with `io`: back to 0.95). After a 0.6 s hold, the end is 4.55 (the star scene's 7.4).
  - **Current player, turn phase** (`view.turn?.player === event.player` and `view.phase.kind === "turn"`): the slot is `place(…, 1235 + 201·i, 816, 0.95)`, with `i` = the card's index in the hand after. Until the card lands, an empty well (`footer().well()` from `StageFooter/variants`) covers that slot of `[role="group"][aria-label=t("ui-stage-footer.hand")]`, which already shows the new card.
  - **Anyone else:** the card goes to the center of the player's name in the players row. That is the first element under the parts root, outside the layer, whose own text is the name and whose top is above 300. It ends at scale 0.3 and fades out in its last 0.1 s.
  - **No name found:** it fades out where it is.
- **Reduced motion:** the frame shows at once with its own card, still, for 1.5 s, then `onDone`.
- **Story:** `anim-earn-card.stories.tsx`, title `Animations/EarnCard`, `layout: "fullscreen"`. A story-only `TvStage` draws, inside `<main className="relative h-[1080px] w-[1920px]">`, a `Stage` with the after view (`PlayerRow`/`PlayerPanel` with `StreakTray`, `WordBoard`, `RoundInfo`, `StageFooter`). After it, `<AnimationLayer>` (anim-kit) holds the animation until `onDone`. "Replay" remounts it. Views come from `publicView(makeState(…))`, with each event built by hand on the view's `events`.
- **Check:** all four commands. The stories below for last place, a face-down defense and someone who isn't the current player.

### 2. Out of the streak tray, out of the star

- **Streak** (`source: "streak"`): reference times of `ganha()` and `carta` minus 0.45 s (its 0.4 s beat played in `anim-letter`).
  - **Copy, on mount:** `StreakTray streak={length} length={length}` over the real tray, which is `[role="img"][aria-label=t("ui-streak-tray.label", { count, length })]` with the view's count.
  - 0.4: each diamond `i` pulses at `0.4 + 0.1·i`, to 1.35 in 0.12 s with `out`, then back in 0.16 s with `io`.
  - 0.8: the tray copy's card slot (its last child) hides. The card's back appears centered on it at scale 0.2. The veil comes in (0.4 s). The card flies to `place(…, 746, 240, 2.3)` in 0.6 s with `io`.
  - 1.5: it turns over (0.55 s with `io`). At 1.55 the tray copy hides, showing the real, emptied tray. The caption comes in at 2.05.
  - 3.15: to the hand, as in step 1, but the end is 4.45 (the reference's 4.9).
- **Prize** (`source: "prize"`):
  - **Copy, on mount:** a star where `anim-letter` left it, over the real board's prize tile (tile `k` of `[role="group"][aria-label=t("ui-word.board")]` for `view.prizePosition`). It is centered at (tile left + 84, tile top − 33), scale 1.12, rotated 72deg. It is a 150×150 `svg` with `viewBox="0 26.5 100 100"` and the polygon of `WordBoard.tsx`'s `starPoints` (copied), filled as `tile({ state: "hiddenPrize" }).oval()`.
  - 0: the veil comes in. The star goes to center (960, 530) at scale 1.72, turning to 360deg, in 0.55 s with `io`.
  - 0.45: the card's back takes its place, as in step 1. The star hides at 0.77.
  - Then as step 1: it turns at 1.3, goes to the hand at 3.15, and ends at 4.55.
- Stories for the streak and the prize. **Check:** all four commands, and the stories side by side with "Ganha uma carta" and "Letra com estrela".

### 3. A full hand

When `event.fullHand`: the same scene up to the hold. Then, at `T`, the flip's end plus 0.8 s, instead of going to the hand. `T` is 2.85 for a streak (the reference's 3.3 minus 0.45) and 2.65 for the other sources.

- A state update switches the frame copy to `step="choose"`, and the flying card stays where it is, over the new card's place. The veil darkens from the reveal's 0.82 to the choose step's 0.93 (opacity keyframe on the frame's veil, 0.3 s).
- **Hand cards:** they are found in the copy by their accessible names, and each one's parent is the moving part. Card `i` appears (0.2 s, linear), lifts 8 px at `T + 0.08·i + 0.1` (0.16 s with `out`), then settles (0.2 s with `io`).
- **Marks:** each card's mark (its last child) pops from scale 0.2 at `T + 0.08·i + 0.35`, in 0.26 s with `back`. The new card's big mark pops at `T + 0.6`, to 1.2 then 1.
- **Caption:** it rises 24 px at `T + 0.25`, in 0.4 s with `out`.
- **End:** `T + 1.2`. The screen under it is `IncomingCard step="choose"`, so the layer goes unseen.
- **Reduced motion:** `onDone` at once. The choose step is already on screen.
- Stories for a full hand with each start, and with a face-down defense coming in. **Check:** all four commands, and the full-hand stories side by side with "Ganha com a mão cheia" up to "Escolhe o Raio-X".

## Stories

`Animations/EarnCard`, each one replayable:

- **Streak:** Nina completes three; the Vida extra card (the reference).
- **Prize:** the star becomes the Dobro card.
- **Last place:** Davi, not the current player, so the card goes to his panel.
- **Face-down defense:** the defense back pops in, doesn't turn, and the caption has the two "Ninguém sabe qual é" lines. Inspect the DOM: no defense id anywhere.
- **Rare card:** rare back, rare face with its pips.
- **Full hand, streak** and **Full hand, prize.**
- **Full hand, defense coming in face down.**
- **Eight players:** last-place card into a small panel.
- **Skipped:** `source: "shop"`, which calls `onDone` with nothing drawn.

## Risks and questions

- **Contract with `anim-letter`.** The star's resting place and look must match `anim-letter`'s end. Both plans give the same numbers. A held-back prize (drawn after a full-hand choice) starts from the same spot over the prize tile.
- **Contract with `wire-incoming-card`.** After this animation the reveal has already played, so the moment should show `step="choose"` at once. Its plan decides the step timing (`ui-incoming-card`: "the caller decides").
- **Two cards waiting.** A second waiting card for the same player also ends on the choose frame, but the moment shows the first one. The choose frame would briefly show the wrong card.
- **Found by name.** As in every `anim-*`, a part whose label changes stops moving, but nothing breaks.

## Decisions for the owner

- Assumed: before it turns, a face-up card shows the back of its own rarity, and a defense shows the defense back and never turns. Why: the reference's card has no back drawn. The rarity back says no more than the face shown a second later, and the defense back is all the TV may show. (default)
- **For the owner (kept after review):** last-place and stolen cards pop in at the center, with no start point. Why: the reference draws only the streak and the star. A stolen card flying from the victim's panel, or a last-place card from the round end's mark, would need its own design. (default)
- Assumed: the discard after a full hand isn't animated. Why: `resolveIncomingCard` fires no event. A `cardDiscarded` event would be a type task. (default)
- Assumed: a card earned by someone other than the current player flies to their name in the players row and fades. Why: their hand there is a row of mini cards with no handle. (default)
- Assumed: parts are found by accessible names, as in `anim-letter`. (default)
