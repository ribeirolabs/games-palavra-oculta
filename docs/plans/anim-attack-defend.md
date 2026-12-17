# Plan: anim-attack-defend

## Goal

When an attack is answered, the duel plays it out. Let through, the attack knocks the defenses aside, "Davi não se defendeu!" lands, and the card flies into Davi's panel. A Shield takes the hit and the attack falls away ("se defendeu!"). A Capture catches the card and keeps it ("capturou!"). An attack on someone with no defense flies straight into their panel.

## Scope

- Design `animations`, group Ataque: "Não se defende" (`hit`, from "Ataque entra" at 10.7 s), "Escudo" and "Captura" (both from their mark at 7.3 s), in `addStage('st-ataque', …)` of `docs/design/animations/index.html`. Shared pieces: `guard`, `lunge`, `toGreen`, `exit`, `wave`, `shake`.
- [cards.md](../scope/cards.md), Hidden defense cards: the countdown, at zero it waits for the host, Shield, Capture.
- [design/README](../design/README.md), Look: things lift, turn, hit and settle.
- [ui-attack-countdown](ui-attack-countdown.md): `AttackCountdown` is the first frame.
- [anim-kit](anim-kit.md): the layer, `motion.ts` and the contract every `anim-*` follows.
- AGENTS.md: the TV never shows which defense a face-down card is.

## Files owned

From the roadmap: `src/animations/anim-attack-defend.tsx`. Under the "Tests and stories" rule, also `src/animations/anim-attack-defend.stories.tsx`. The roadmap's per-task translation file is `src/i18n/pt-BR/anim-attack-defend.ts`.

## Not included

- **No target choice and no countdown.** The reference's opening (throwing the card, "Escolhe quem", turning the defense, the countdown) is the moments' (`wire-card-target`, `wire-reaction`). This scene starts where the action happens.
- **No Reverse or Deflect:** that is `anim-attack-redirect`.
- **No card effect.** Block's mark, a captured card in the hand and a Toll on the target are the real panel's. The scene only brings the card to it.

## How it draws

It follows [anim-kit](anim-kit.md)'s contract, with the helpers of `src/animations/motion.ts`:

- `export default function AttackDefendAnimation({ event, view, onDone }: AnimationProps)` returns `<div ref={root} className="absolute inset-0">` on the layer's 1920×1080 canvas, so reference px are canvas px.
- It draws copies with the existing components, in the state before the event, and moves their parts. The screen under it already shows the state after. What it draws is frozen at mount (`useState(() => …)`).
- Parts of the copy are found by the accessible names the components already render, built with the same `t()` calls. Real screen parts (the target's name, the mark) are looked up from `partsRoot(root.current)`. A part not found doesn't move, and nothing throws. Boxes are measured with `toLayer`.
- `place(x, y, s, r)` below is `place(home(el, root.current), x, y, s, r)`, with `home` measured before the first move.
- `shake(t, a)` below is `play(root.current, shake(a), t, SHAKE)`, which moves the whole copy.
- One `useLayoutEffect` runs one `timeline()`:
  - `play` makes the moves.
  - `after` calls `onDone`.
  - The cleanup calls `stop()`.
  - `reducedMotion()` is checked first.

## Steps

### 1. The duel copy and the Shield

`src/i18n/pt-BR/anim-attack-defend.ts`, merged into `Messages` like the other files:

- `hit: "não se defendeu!"`
- `shielded: "se defendeu!"`
- `cancelled: "Ataque anulado"`
- `captured: "capturou!"`
- `keeps: "Fica com a carta"`

`src/animations/anim-attack-defend.tsx`:

- **The duel copy:** `AttackCountdown` with `event.attack`, `view.tiles`, `view.prizePosition`, `view.turnTimer` and no handlers (the TV look).
  - **Players:** `view.players`. For `attackDefended` only, the used card goes back into the target's hand as `{ faceDown: false, card: event.defense, roundsLeft: null }`. It was revealed by the countdown, and face-down cards stay masked as the view gives them.
  - **Countdown:** a frozen timer, `{ id: "anim", kind: "reaction", owner: target, durationMs: 5000, endsAt: 2600, remainingMs: 2600 }` with `now={0}`, which shows 3, as the reference's 2.6 s.
- **Parts of the copy:**
  - **Cards:** each card is the `[role="group"]` named `t("i18n-cards.<id>.name")`. The moving part is its parent (the tilt wrapper, which isn't zoomed), and its caption is the wrapper's next sibling.
  - **Ring:** `[role="timer"]`'s parent, plus the glow (the root's second child).
  - **Headlines:** the parents of the spans whose text is the two names.
  - **Halves:** the backdrop's first two children. They are drawn with `clip-path` polygons: the attack half is `polygon(0 0, a 0, a−160px 784px, 0 784px)` and the defense half is `polygon(b 0, 1920px 0, 1920px 784px, b−160px 784px)`, with a = b = 1040 at the start. The diagonal (the third child) moves with x = a − 1040.
  - **The band's word:** the copy's `[role="group"][aria-label=t("ui-word.board")]`.
- **In a chain** (`attack.chain.length > 0`) the copy is mirrored, so every reference x becomes 1920 − x − 186·s and every rotation flips sign. The halves need no change: the backdrop is mirrored by its own class.
- **The outcome text:** a block drawn by the layer, at reference place:
  - The target's name at (670, 200), `font-ui` 170 px white, the theme's title shadow.
  - The verb at (672, 382), 112 px, gold for a defense, light red for a hit.
  - The line at (676, 526), 56 px cream.
  - Colors are theme tokens. A reference color with no token uses the nearest one, and is listed in the PR.
- **Shield** (`attackDefended`, `shield`), time zero = the reference's 7.3 s:
  - **The defense steps in front (0):** the ring and glow shrink to 0.5 and fade (0.22 s with `inn`). Both captions fade. The shield goes to `place(1010, 150, 2.15, 0)` at 0.05, in 0.35 s with `out`.
  - **The lunge (0.3):** the attack goes to `place(170, 176, 2.05, −11)` in 0.3 s with `out`, then at 0.62 to `place(664, 176, 2, 3)` in 0.16 s with `inn`. The hit is `h = 0.78`.
  - **The hit (`h`):**
    - The shield gives (x 1046, r 3, 0.07 s with `out`), then settles (0.35 s with `io`).
    - A gold ring (`border-8 border-gold-260 rounded-[44px]`, 372×504) centered on the shield grows ×1.35 and fades from 0.9, in 0.45 s with `out`.
    - `shake(h, 8)`.
    - The attack bounces: x 330 and r −38 in 0.5 s with `out`, y 120 in 0.18 s with `out`, then falls to y 860 in 0.45 s with `inn`. It is gone at `h + 0.6`.
  - **The board turns (`h + 0.25`):** the headlines leave (90 px out, 0.22 s with `inn`). At `h + 0.3` the halves go to a = b = −260 in 0.55 s with `io`. At `h + 0.4` the shield goes to `place(190, 136, 2, −3)` in 0.5 s with `io`. At `h + 0.7` the text comes in from 60 px right, in 0.4 s with `out`: name, `shielded`, `cancelled`.
  - **Back to the game (`e = h + 2.7`):**
    - The text leaves (0.22 s).
    - The halves open to a = −260 and b = 2180 in 0.55 s with `io`.
    - The band's word rises to the stage word's place: centered at (960, 499), ×1/0.6, in 0.6 s with `io`.
    - The rest of the copy fades in 0.55 s.
    - The shield lifts away (y 60, scale 1.7, fades, 0.35 s with `inn`).
  - **End:** `e + 0.6`.
- **Reduced motion:** the copy with the outcome text, still, for 2 s, then `onDone`.
- **Story:** `anim-attack-defend.stories.tsx`, title `Animations/AttackDefend`, `layout: "fullscreen"`. A story-only `TvStage` draws, inside `<main className="relative h-[1080px] w-[1920px]">`, a `Stage` with the after view (`PlayerRow`/`PlayerPanel`, `WordBoard`, `RoundInfo`, `StageFooter`). After it, `<AnimationLayer>` (anim-kit) holds the animation until `onDone`. "Replay" remounts it. The after view is `publicView(makeState(…))`, with the event put by hand in its `events`, since the attack cards are parallel tasks.
- **Check:** all four commands. The Shield story side by side with "Escudo" from 7.3 s.

### 2. Capture

- **Capture** (`attackDefended`, `capture`), time zero = 7.3 s:
  - **Guard and lunge:** as Shield, but the lunge ends at x 700.
  - **The catch:** at `h − 0.08` the capture snaps to x 900 and r −5 (0.14 s with `out`). `shake(h, 5)`. The attack is pushed to x 690 and r 8 (0.12 s with `out`).
  - **Pulled in (`h + 0.25`):** the attack goes to `place(1010, 250, 1.3, 12)` and the capture to `place(960, 140, 2.15, 0)`, both in 0.45 s with `io`. The headlines leave at `h + 0.3`, and the halves turn at `h + 0.35`.
  - **Taken (`h + 0.8`):** the capture goes to `place(190, 136, 2, −3)` and the attack to `place(345, 420, 1.2, 8)`, both in 0.5 s with `io`. At `h + 1.05` the text comes in: name, `captured`, `keeps`.
  - **Back to the game (`e = h + 3`):** as Shield, with the capture lifting away. At `e + 0.1` the attack flies to the target's name in the players row in 0.65 s with `io`, ending at scale 0.26. It is gone at `e + 0.82`. The name is the first element under the parts root, outside the layer, whose own text is the name and whose top is above 300.
  - **End:** `e + 0.9`.
- The Capture stories. **Check:** all four commands, side by side with "Captura".

### 3. Let through, and no defense at all

- **After the countdown** (`attackHit` with `view.lastActionType === "letAttackThrough"`), time zero = the reference's 10.7 s. The copy's countdown is frozen at 0 (`endsAt: 0`).
  - **The attack goes in (0):** the ring, captions and headlines leave. The attack goes to `place(150, 176, 2.1, −12)` in 0.32 s with `out`, then at 0.34 to `place(1000, 176, 2, 4)` in 0.2 s with `inn`. The hit is `h = 0.54`.
  - **The hit (`h`):**
    - At `h − 0.09` the halves go to a = b = 1720 in 0.26 s with `out`, then at `h + 0.25` to 1600 in 0.4 s with `io`.
    - At `h − 0.02` the target's defenses are knocked to `place(1609, 220, 1.25, 11)` in 0.3 s with `out`, then to r 4 in 0.35 s with `io`. With several, each is offset 40 px.
    - `shake(h, 14)`.
    - At `h + 0.12` the attack steps back to `place(190, 136, 2, −4)` in 0.5 s with `io`.
    - At `h + 0.42` the text pops from scale 1.22 in 0.3 s with `out`: name, `hit`, and the attack card's `t("i18n-cards.<id>.short")`.
  - **Back to the game (`e = h + 2.3`):**
    - The text leaves, and the copy goes as in Shield.
    - The defenses shrink toward the target's name in 0.45 s with `io` and hide at `e + 0.4`. They stay in the hand, face up.
    - At `e + 0.05` the attack flies to the target's name (scale 0.24, 0.6 s with `io`). It is gone at `e + 0.6`.
    - At `e + 0.6` the real mark, if any, pops from 1.9 in 0.28 s with `out`. That is `[role="img"][aria-label=t("i18n-cards.block.name")]` or the curse one, in the players row.
  - **End:** `e + 0.9`.
- **No countdown** (any other `attackHit`, when the target had no defense): no duel copy.
  - The attack card alone (`Card`, a face-up attack) starts at `place(348, 176, 2, −4)`, where the target list shows it. After a Reverse (`lastActionType === "playDefense"`) it starts at `place(1224, 176, 2, 4)`, where `anim-attack-redirect` leaves it.
  - At 0 it flies to the target's name in 0.6 s with `io`, at scale 0.24. The mark pops at 0.6. The end is 0.9.
- **Reduced motion:** after the countdown, the copy with the text, still, for 2 s. With no countdown, `onDone` at once.
- The hit stories. **Check:** all four commands, and the countdown hit side by side with "Não se defende" from "Ataque entra".

## Stories

`Animations/AttackDefend`, each one replayable:

- **Shield:** Nina's Block on Davi, who holds Shield (the reference).
- **Shield, two defenses:** Davi holds Shield and Deflect. Deflect stays in its place and goes with the copy.
- **Shield in a chain:** after a Reverse, so the copy is mirrored.
- **Capture:** Toll captured by Davi (rare attack card).
- **Hit after the countdown:** Block on Davi, who held Reverse; the Block mark pops.
- **Hit, two defenses knocked aside.**
- **Hit, no countdown:** Curse on Bia, who holds no defense; the curse mark pops.
- **Hit after a Reverse:** the card starts on the right.
- **Face-down card elsewhere:** Bia holds a face-down defense. Inspect the DOM: no defense id of hers.
- **Long names.**
- **Eight players:** the card finds a small panel.

## Risks and questions

- **Hit text.** The design writes "Davi bloqueado!" with "Perde a próxima vez". That reads for Block only, and "bloqueado" changes with gender, so the plan uses a neutral verb (see Decisions).
- **Contract with `anim-attack-redirect`.** After a Reverse into a player with no defense, the same action fires `attackRedirected`, then `attackHit`. The redirect scene leaves the card at (1224, 176) at scale 2 and 4deg, and the hit starts there.
- **Found by name.** If a part's label changes in `AttackCountdown` (say, the halves' order), that part stops moving.

## Decisions for the owner

- **Kept after review:** a hit reads "{name} não se defendeu!" over the attack card's `short` text, for every attack card. Why: the design's "bloqueado!" fits only Block and only a male name. Per-card verbs would need new copy for five cards. (default)
- Assumed: an attack on a player with no defense plays only the card flying into their panel, with no text. Why: the reference draws only the countdown case. Without a duel there is no board to play out. (default)
- Assumed: on the way out, the duel's halves open and the band's word rises to the stage, but the rest of the copy fades. Why: the stage under it is the real one, and its other parts can't be moved from here. (default)
- Assumed: parts are found by accessible names, as in `anim-letter`. (default)
