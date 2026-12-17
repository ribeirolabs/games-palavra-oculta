# Plan: anim-attack-redirect

## Goal

With Reverse, the attack hits the defense, both cards spin around each other, and the attack comes out aimed back at its sender while the board swaps sides into the next countdown. With Deflect, the attack glances off and flies off screen, and the Deflect card takes its place for choosing the new target.

## Scope

- Design `animations`, group Ataque: "Reverso" and "Desvio", both from their mark at 7.3 s, in `addStage('st-ataque', …)` of `docs/design/animations/index.html`. Shared pieces: `guard`, `lunge`, `wave`, `shake`.
- [cards.md](../scope/cards.md), Hidden defense cards: chaining, Reverse after Deflect.
- [design/README](../design/README.md), Look: the same object travels from one screen to the next.
- [ui-attack-countdown](ui-attack-countdown.md): `AttackCountdown` is the first frame and, chained, the last one.
- [anim-kit](anim-kit.md): the layer, `motion.ts` and the contract every `anim-*` follows.
- AGENTS.md: the TV never shows which defense a face-down card is.

## Files owned

From the roadmap: `src/animations/anim-attack-redirect.tsx`. Under the "Tests and stories" rule, also `src/animations/anim-attack-redirect.stories.tsx`. No translation file: the headlines are the next moment's (`AttackCountdown`, `TargetPicker`).

## Not included

- **No new countdown and no target list.** "Nina se defende?" (a new defense flying in, the ring) and "Novo alvo" (the rows, "Quem?") are the moments under the layer (`wire-reaction`). This scene ends where they begin.
- **No "attack falls back in".** After Deflect, choosing the new target (`chooseRedirectTarget`) fires no event, so the reference's last beat (the attack dropping in from Davi, "Bia se defende?") doesn't play (see Decisions).
- **No hit:** `anim-attack-defend` plays the `attackHit` that follows when the new target has no defense.

## How it draws

It follows [anim-kit](anim-kit.md)'s contract, with the helpers of `src/animations/motion.ts`:

- `export default function AttackRedirectAnimation({ event, view, onDone }: AnimationProps)` returns `<div ref={root} className="absolute inset-0">` on the layer's 1920×1080 canvas, so reference px are canvas px.
- It draws copies with the existing components, in the state before the event, and moves their parts. The screen under it already shows the state after. What it draws is frozen at mount (`useState(() => …)`).
- Parts of the copy are found by the accessible names the components already render, built with the same `t()` calls. A part not found doesn't move, and nothing throws. Boxes are measured with `toLayer`.
- `place(x, y, s, r)` below is `place(home(el, root.current), x, y, s, r)`, with `home` measured before the first move.
- `shake(t, a)` below is `play(root.current, shake(a), t, SHAKE)`.
- One `useLayoutEffect` runs one `timeline()`:
  - `play` makes the moves.
  - `after` calls `onDone`.
  - The cleanup calls `stop()`.
  - `reducedMotion()` is checked first.

## Steps

### 1. The duel copy and Reverse

`src/animations/anim-attack-redirect.tsx`, for `attackRedirected`:

- **The duel copy:** `AttackCountdown` with `event.attack` (the attack before the defense), `view.tiles`, `view.prizePosition`, `view.turnTimer` and no handlers.
  - **Players:** `view.players`, with `{ faceDown: false, card: event.defense, roundsLeft: null }` back in the target's hand. The countdown revealed it, and other face-down cards stay masked as the view gives them.
  - **Countdown:** frozen at 2.6 s (`{ id: "anim", kind: "reaction", owner, durationMs: 5000, endsAt: 2600, remainingMs: 2600 }`, `now={0}`).
- **Parts:**
  - **Cards:** each is the `[role="group"]` named `t("i18n-cards.<id>.name")`. Its parent (the tilt wrapper) moves, and its caption is the wrapper's next sibling.
  - **Ring:** `[role="timer"]`'s parent and the glow.
  - **Headlines:** the parents of the spans showing the two names.
  - **Backdrop and halves:** the copy's first child, then its first two children. The halves are `clip-path` polygons: attack `polygon(0 0, a 0, a−160px 784px, 0 784px)` and defense `polygon(b 0, 1920px 0, 1920px 784px, b−160px 784px)`, with a = b = 1040. The diagonal (the third child) moves with x = a − 1040.
- **In a chain** (say, Reverse after Deflect), the copy starts mirrored. Up to the clash, every reference x becomes 1920 − x − 186·s and rotations flip sign. The end positions are where the next moment draws the cards, so they are never mirrored: (1224, 176), (1622, 330) and (348, 176). The backdrop already has the chained look, so it doesn't flip in step 1.
- **Guard and lunge** (0 to `h = 0.78`), as Shield in `anim-attack-defend`:
  - The ring, glow and captions leave (0.22 s with `inn`).
  - The defense goes to `place(1010, 150, 2.15, 0)` at 0.05, in 0.35 s with `out`.
  - The attack goes to `place(170, 176, 2.05, −11)` at 0.3, in 0.3 s with `out`, then to `place(664, 176, 2, 3)` at 0.62, in 0.16 s with `inn`.
- **Reverse:**
  - **The clash (`h`):** `shake(h, 5)`. The attack is pushed to x 690 (0.1 s with `out`).
  - **They turn around each other:**
    - At `h + 0.08` the reverse card spins one full turn, `transform: perspective(1600px) rotateY(0 → 360deg)`, in 0.6 s with `io`.
    - At `h + 0.12` the attack goes to `place(850, 120, 1.8, 0)` in 0.3 s with `inn`, then at `h + 0.42` to `place(1224, 176, 2, 4)` in 0.35 s with `out`.
    - At `h + 0.5` the reverse card goes to `place(1622, 330, 1.3, 9)` in 0.5 s with `io`. That is where the chained board draws the used defense beside the attack.
  - **The board swaps (`h + 0.15`):**
    - The headlines leave (90 px out, 0.22 s) at `h + 0.2`.
    - The halves go to a = b = −260 in 0.45 s with `io`, all green.
    - At `h + 0.5` the backdrop mirrors (`scale: -1 1`, held), unseen while it is all one color. In a chain it is already mirrored and stays as it is. Then a = b go from −260 to 1040 in 0.45 s with `out`. That is the chained board's backdrop exactly, with the attack's red coming in from the right.
  - **Into the next moment (`h + 0.95`):** the copy fades in 0.3 s and reveals the screen under it. When the sender holds a defense, that is the chained `AttackCountdown`, whose attack and used cards sit where the copy left them. When an `attackHit` follows this event in `view.events`, the attack card doesn't fade: `anim-attack-defend` takes it from (1224, 176).
  - **End:** `h + 1.25`.
- **Reduced motion:** `onDone` at once. The next moment is already on screen.
- **Story:** `anim-attack-redirect.stories.tsx`, title `Animations/AttackRedirect`, `layout: "fullscreen"`. A story-only frame draws, inside `<main className="relative h-[1080px] w-[1920px]">`, a `Stage` with the after moment in `overlay` (the chained `AttackCountdown`, or `TargetPicker` with `redirect`). After it, `<AnimationLayer>` (anim-kit) holds the animation until `onDone`. "Replay" remounts it. Views are `publicView(makeState(…))` with the event put by hand in `events`, since Reverse and Deflect are parallel tasks.
- **Check:** all four commands. The Reverse story side by side with "Reverso" from 7.3 s. When the layer goes, the chained board doesn't move.

### 2. Deflect

- **Guard and lunge** as in step 1, with the deflect card tilting to r 16 at 0.4 (0.2 s with `out`), and the lunge ending at x 672.
- **The glance (`h`):**
  - The deflect card gives (x 1040, r 24, 0.08 s with `out`), then settles at x 1010 and r 10 (0.35 s with `io`).
  - A gold ring (`border-8 border-gold-260 rounded-[44px]`, 372×504) centered on it, turned 14deg, grows ×1.35 and fades from 0.9, in 0.45 s with `out`.
  - `shake(h, 7)`.
  - The attack flies off the top, to `place(800, −560, 2, −70)`, in 0.42 s, linear.
- **Taking the attack's place:** the headlines leave at `h + 0.15`. At `h + 0.55` the deflect card goes to `place(348, 176, 2, −4)` in 0.45 s with `io`. That is where `TargetPicker` (with `redirect`) draws it.
- **Into the next moment (`h + 1.0`):** the copy fades in 0.3 s, revealing the target list.
- **End:** `h + 1.3`.
- **Reduced motion:** `onDone` at once.
- The Deflect stories. **Check:** all four commands, side by side with "Desvio" up to "Novo alvo".

## Stories

`Animations/AttackRedirect`, each one replayable:

- **Reverse:** Nina's Block on Davi, who reverses it, and Nina holds Shield (chained countdown under it).
- **Reverse into no defense:** Nina holds none. The attack card stays at the end, as the hit starts from there.
- **Deflect:** Davi deflects Nina's Block (target list under it).
- **Reverse after Deflect:** the copy starts mirrored.
- **Two defenses:** Davi holds Reverse and Shield. Shield stays in its place and goes with the copy.
- **Face-down card elsewhere:** Bia holds a face-down defense. Inspect the DOM: no defense id of hers.
- **Long names.**

## Risks and questions

- **Contract with `anim-attack-defend`.** A hit after a Reverse starts at (1224, 176), scale 2, 4deg. Both plans give the same numbers.
- **Mirrored chains.** The reference draws no chained duel answered again. Mirroring the moves up to the clash is the plan's own rule, checked in the "Reverse after Deflect" story.
- **The spinning card's back.** The reference's defense has the defense back on its other face. The copy's card has none, so mid-spin it shows its own face mirrored. A back face would need a second `Card` stacked in the copy's card, which the copy doesn't allow.
- **Found by name.** As in every `anim-*`, if a label or the backdrop's child order changes in `AttackCountdown`, that part stops moving.

## Decisions for the owner

- Assumed: after a Deflect, the new target's choice plays no animation. The next screen is simply the new countdown, or the hit. Why: `chooseRedirectTarget` fires no event. The reference's "attack falls back in" would need one (a type task). (default)
- Assumed: the Reverse spin shows the card's own face mirrored halfway, not the defense back. Why: see Risks. It lasts about 0.3 s. (default)
- Assumed: parts are found by accessible names and by `AttackCountdown`'s backdrop order, as in `anim-letter`. (default)
