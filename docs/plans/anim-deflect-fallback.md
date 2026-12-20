# Plan: anim-deflect-fallback

## Goal

When a Deflect has nobody else to go to, the attack glances off the top of the screen as usual, then falls back in on the attacker. It lands in the attacker's countdown, or goes straight into the hit. No target list shows.

## Scope

- [cards.md](../scope/cards.md), Card list (Deflect) and Hidden defense cards (Chaining).
- [Owner decisions](owner-decisions.md) 87 (the glance, then the fall-back), 98 (any player count), 99 (after a leave) and 101 (timings as exported constants).
- Design `animations`, group Ataque: `Desvio` for the glance and the attack's re-entry, `Reverso` for the board swap.
- [anim-attack-redirect](anim-attack-redirect.md): how the scene draws, and the mirroring rule in a chain.

## Files owned

`src/animations/anim-attack-redirect.tsx`, its stories, and `src/animations/anim-attack-redirect.timing.ts`. Step 2 also needs `startOf` in `src/animations/anim-attack-defend.tsx` and its `HitAfterDeflect` story, approved by the `Wave 6` session (2026-12-19).

## Not included

- **A fall-back after a leave.** It emits no `attackRedirected`, so this scene doesn't play. The attacker's countdown appears the way it does after a target pick. A hit plays `anim-attack-defend`'s direct flight, from the list's card position. The product-manager confirmed that decision 99 asks for no more than this.
- **No change to the Deflect with a pick, to Reverse, or to reduced motion** (`onDone` at once).

## How it tells the cases apart

The frozen `copy` gets one more field, `fallback`: the defense is `deflect` and the new attack goes back to `event.attack.from`. The new attack is the `attack` of the `attackHit` that follows, or else of the `reaction` phase. Its last chain link is read: `defense: "deflect"`, `to` the attacker. A pick can never choose the attacker, so a pick never looks like a fall-back. The existing `hitFollows` then tells the hit from the countdown. Player count is never read, so decision 98 is covered.

## Steps

Times are in seconds, `h` is `CLASH`, and poses are `(x, y, scale, rotation)`. Up to the glance's settle (`h + 0.43`), both cards, the gold wave, the shake and the names stay exactly as they are.

### 1. Into the attacker's countdown

In `anim-attack-redirect.tsx`:

- **Share the board swap.** Lift what Reverse does after its spin out of its branch, so Reverse and this case run the same code at the same times:
  - the `split` helper, its two calls (`h + 0.15` and `h + 0.5`) and the backdrop flip, which a chain skips;
  - the defense's move to the used-card slot, `(1616.6, 353.1, 1.3, 13)`, at `h + 0.5`;
  - not the fade of the chain's old used card, which a fall-back does earlier (below).
- **The board starts turning green during the glance,** at `h + 0.15`, when the names leave. The cards' own moves don't change.
- **The attack falls back in.** At `h + 0.75`, still above the screen, it jumps to `(1128, -560, 2, -30)`. That mirrors the design's re-entry, because the chained board has the attack on the right. It falls to `(1224, 176, 2, 4)` in 0.45 with `out`, behind the Deflect card. A `shake(4)` starts 0.42 after the fall starts.
- **The target's other defenses fade** with their captions at `h + 0.15`, with the names. Otherwise they would cover the landing attack.
- **The copy fades** at `h + 1.3` for `FADE`, showing the real countdown with both cards in the same place.
- **In a chain** (Deflect answering a Reverse), the glance is already `mirrored`. The jump, the fall and the slot never are. The old used card sits inside the attack's tilt and hangs on screen when the attack is off it, so in a fall-back it fades at `h + 0.15`, with the names, instead of Reverse's `h + 0.5`.
- **The look is derived.** No design draws the glance followed by the board swap. It joins `Desvio` and `Reverso` with the design's own poses. The design session approved deriving it (2026-12-19), with three things to keep: the attack is fully off screen from `h + 0.42` to `h + 0.75`, the Deflect card stays in front of the attack, and no text is added.
- **The move to the target list's place** (`h + 0.55`) now runs only when `fallback` is false.
- Update the component's doc comment.

In the timing file, export the fall's start and length, its shake's start, the fade's start, and the scene's length (fade start plus `FADE`). The lifted Reverse times may stay inline, since they don't change.

In the stories, `Setup` gets two options: `players`, the ids in the game (all three by default, and `viewAfter` filters by it), and `effects`, passed to `makeState`.

**Check:** the new countdown stories. The Reverse and Deflect stories, replayed before and after the change, look the same, and their `play` functions pass. All four commands pass.

### 2. Into the hit

- **The scene** is the same as into the countdown: the board swaps, the attack falls back in and lands. At the fade, when `hitFollows`, the attack stays, as after a Reverse.
- **In `anim-attack-defend.tsx`,** `startOf` starts every hit that follows a redirect in the same action at `(1224, 176, 2, 4)`. Only a fall-back reaches it with a Deflect, so the old start above the screen goes away. Update the `HitAfterDeflect` story to match.
- The design session chose this (2026-12-19) after the first build, where the board only faded and a small card dropped in, read as a plain hit.
- **The story frame:** add a `thenHit` option. With it, `Replay` plays `AttackDefendAnimation` with the `attackHit` event after the redirect ends, then shows "done". It also draws the players in a `PlayerRow`, because the hit flies to the target's name, and passes no overlay. Without `thenHit`, the frame stays as it is.

**Check:** the hit story plays both scenes with no jump between them. All four commands pass.

## Stories

In `Animations/AttackRedirect`, all through the real engine:

- **DeflectFallback:** Nina and Davi only. Nina blocks Davi, he deflects, and Nina holds Shield. Its `play` function finishes the layer's running animations, then checks that the copy's Block and Deflect cards sit within 2 px of the same cards in the countdown underneath.
- **DeflectFallbackIntoHit:** the same two players, and Nina holds no defense, with `thenHit`. Its `play` function waits for "done".
- **DeflectFallbackInAChainIntoHit:** Nina and Davi only. Davi reverses, Nina deflects, and Davi holds no defense, with `thenHit`.
- **DeflectFallbackTwoDefenses:** the first story, with Davi also holding Shield. The Shield must not cover the landing attack.
- **DeflectFallbackInAChain:** Nina and Davi only. Davi holds Reverse and Shield, and Nina holds Deflect. Davi reverses, Nina deflects, and it falls back on Davi. It has the same position check. The old Reverse must not come back in with the attack.
- **DeflectFallbackThreePlayers:** Bia already has a Block `effects` entry, so Block's own limit rules her out and the attack falls back on Nina, who holds Shield.

There are no engine changes, so no engine tests.

## Risks and questions

- **Time under the countdown.** The attacker's 5 seconds start when Deflect is played, and the scene covers the first 2.38. Reverse already covers 2.03.
- **The mark shows early.** In the hit, the attacker's Block mark can show through the fade for up to 0.3 s before `anim-attack-defend` hides it and pops it in. Reverse into a hit does the same today, and a fix belongs in a task of its own.
- **Order of moves.** `move` chains each card's poses in call order. After the lift, each card's calls must still run in time order: the glance before the slot, and the fly-off before the jump and the fall.
- No open owner questions.
