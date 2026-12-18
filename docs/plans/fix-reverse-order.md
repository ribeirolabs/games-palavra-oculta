# Plan: fix-reverse-order

## Goal

When the target shows two face-up defenses, the Reverse, Deflect, Shield and Capture animations now start with the cards in the order the countdown drew them, and the card that moves is the one that was played. Today the used defense jumps to the last slot, so the two cards swap places the moment the countdown hands over to the animation.

## Scope

- Roadmap row `fix-reverse-order`.
- Design `animations/index.html`, group Ataque (scenes Reverso, Desvio, Escudo, Captura). The reference only draws one defense, so the design doesn't change. The copy just has to match the countdown it replaces.
- [cards.md](../scope/cards.md): defenses stay face down until their owner is attacked. `startAttack` (`src/engine/reaction.ts`) turns all of the target's defenses face up, so every defense in the copy was already on screen.
- AGENTS.md, "The TV never leaks". The copy adds back only the card the event names. Face-down cards keep their slot as `{ faceDown: true }`, and `AttackCountdown` doesn't draw them.

## Files owned

From the roadmap: `src/animations/anim-attack-redirect.tsx`, `src/animations/anim-attack-defend.tsx`, `src/animations/anim-attack-redirect.stories.tsx`, `src/animations/anim-attack-defend.stories.tsx`.

## Not included

- **No engine change.** `index?: number` is already on `attackDefended` and `attackRedirected` (`src/engine/types.ts`), and `playDefense` sets it to the `findIndex` slot it removes.
- **No change to `AttackCountdown`, `motion.ts` or the timing of any scene.** Only the copy's hand order changes, so this fix adds or changes no timing (owner decision 101). Both scenes' existing lengths are inline today (for example `durationMs: 5000` and the 2600 ms `endsAt`); turning them into exported constants is left out unless the owner asks for it here.
- **No two-player Deflect fall-back.** That is `anim-deflect-fallback`, which edits `anim-attack-redirect.tsx` next, so this diff stays small there.

## How

Both files build the copy the same way: the target's hand from `view` (after the action), with the used defense put back. Change that in both files:

```ts
const hand = [...p.hand];
const slot = event.index ?? hand.length; // missing: append, as today
hand.splice(slot, 0, { faceDown: false, card: defense, roundsLeft: null });
```

That splice is the whole code change. The lookups that find the moving card stay as they are. A player can't hold two copies of the same card ([cards.md](../scope/cards.md), and `capture.ts` and `card-steal.ts` enforce it), so there is only one card with the defense's name on the defense side:

- `anim-attack-redirect.tsx`: `cards(copy.defense).at(-1)` stays. `AttackCountdown` renders the attack side before the defense side. So when the chain's last link is the same card, for example Reverse answered with Reverse, the small used-card copy in the attack's tilt comes first and the defense comes last. Only rewrite the comment above it (line ~100, "the one put back last in the hand"), which is no longer true, to give this reason.
- `anim-attack-defend.tsx`: `defenses.find(...)` for `used` stays. `defenses` already leaves out the attack side.

The copy is built from `view`, whose hand is the target's hand after the action. A Capture appends the captured card at the end, after the slot, so `index` still points at the right place. A Reverse or Deflect followed by a hit in the same action only touches the attacker's hand.

## Steps

Each stories file gets one helper, `expectCopyOrder(canvasElement, names)`, for the order checks:

- It waits (`waitFor`) for the last `[role="region"]` in the canvas to be inside the animation layer, that is, `region.closest('[aria-hidden="true"]')` is not null. `AnimationLayer` renders after `Stage` and its box is `aria-hidden`. Nothing above the countdown's region is `aria-hidden`, so this tells the copy apart from the countdown or `TargetPicker` the story draws underneath. No new markup is needed.
- It reads the `aria-label`s of that region's `[role="group"]`s, keeps only the four defense names (`t("i18n-cards.<id>.name")` for each id in `defenses` from `src/engine/deck`), and expects the last `names.length` of them to equal `names`. The tail leaves out the small used-card copy on the attack side, in a chain.

Why not wait for two regions: the defend stories' `TvStage` draws no region, and the Reverse-answered-by-Reverse story ends in a hit, with no region underneath.

1. **Redirect.** In `anim-attack-redirect.tsx`, apply the splice and rewrite the comment. In `anim-attack-redirect.stories.tsx`, add the helper, then:
   - `TwoDefenses` (`davi: [up("reverse"), up("shield")]`) already shows the bug, so it needs no new arguments. Fix its doc comment and add a `play` that expects Reverso, Escudo.
   - Add `DeflectTwoDefenses` (`davi: [up("deflect"), up("shield")]`, play Deflect), with a `play` that expects Desvio, Escudo.
   - Add `ReverseAnsweredWithReverse` (`nina: [down("reverse"), down("shield")]`, `davi: [up("reverse")]`, two `playDefense` actions with `card: "reverse"`), with a `play` that expects Reverso, Escudo. The copy is mirrored, and `.at(-1)` has to skip the used Reverse on the attack side.
   - Check: in `pnpm storybook`, these stories begin in the same order as the countdown. `Reverse`, `Deflect`, `ReverseAfterDeflect`, `FaceDownElsewhere` and the others play exactly as before.
2. **Defend.** In `anim-attack-defend.tsx`, apply the splice. In `anim-attack-defend.stories.tsx`, add the helper. Add `index?: number` to `Setup` and pass it into the hand-built `attackDefended` event in `after`. Then:
   - Add `ShieldFirstOfTwo` (`defense: "shield"`, `index: 0`, `davi: [up("deflect")]`), with a `play` that expects Escudo, Desvio.
   - Add `CaptureTwoDefenses` (`attack: { card: "toll", roundsLeft: 2 }`, `defense: "capture"`, `index: 0`, `davi: [up("shield"), up("toll", 2)]`), with a `play` that expects Captura, Escudo.
   - Leave `ShieldTwoDefenses` without `index`. It keeps the "missing: append" path, so Shield still plays from the second slot.
   - Check: the new stories begin in the countdown's order. `Shield`, `Capture`, the `Hit*` stories, `FaceDownElsewhere` and `EightPlayers` play as before.

After each step, run `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Tests

No engine change, so no new engine tests. The five `play` order checks in the stories cover the fix. The existing `FaceDownElsewhere` plays in both files still check that nothing leaks.

## Stories

All five have the order check:

- Redirect: `TwoDefenses`, `DeflectTwoDefenses` and `ReverseAnsweredWithReverse`.
- Defend: `ShieldFirstOfTwo` and `CaptureTwoDefenses`.

`ShieldTwoDefenses` stays as the case where `index` is missing.

## Risks and questions

- **Story `play` timing.** The order check reads DOM order, which transforms don't change. The copy mounts in the same render as the story, and the check runs well before `onDone` removes it about 2 s later.
- **Merge order.** `anim-deflect-fallback` edits `anim-attack-redirect.tsx` after this. The redirect diff is the splice in the `useState` copy and one comment.
- No open owner questions. The design draws one defense, and the countdown already fixes the order for two.
