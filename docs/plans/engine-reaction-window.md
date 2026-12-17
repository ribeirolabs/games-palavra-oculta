# Plan: engine-reaction-window

## Goal

When a player with a defense is attacked, their defense cards turn face up for everyone, the turn timer stops and a 5 second defense countdown runs. At zero nothing happens on its own: the host plays one of the revealed defenses or lets the attack through. A defense that isn't used stays in the hand, face up from then on. A player with no defense is hit at once, with no countdown.

## Scope

- [cards.md, Hand rules](../scope/cards.md#hand-rules): "Defense cards answer an attack during a 5 second countdown on screen."
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): "When attacked: the target's defense cards are revealed, and the target chooses whether to use one during the countdown.", "Countdown at zero: the attack waits for the host, who plays the defense or lets the attack through. Someone may answer just before the host clicks.", "If not used: the card stays in the hand and remains face up from then on.", and "Chaining: … Each answer gets its own countdown."
- [technical.md](../scope/technical.md): "Reaction window: a turn step that pauses the turn timer, shows the countdown and waits for the host to play a reaction or let it pass."
- [rules.md, Turns](../scope/rules.md#turns): the host's pause, the menu and the peek also pause the defense countdown (already in `src/engine/timer.ts`).

## Files owned

From the roadmap: `src/engine/reaction.ts`, `src/engine/actions/letAttackThrough.ts`, `src/engine/actions/playDefense.ts`. Under the "Tests and stories" rule, also `src/engine/reaction.test.ts`, `src/engine/actions/letAttackThrough.test.ts` and `src/engine/actions/playDefense.test.ts`.

Merge note: calls `play(state, play, meta, choice?)` with the shape `engine-card-play-meta` sets, so it rebases on that task before merging.

## Not included

- Choosing the target and the rules on who can be targeted: `engine-choose-target` (wave 4, G8). It calls `startAttack` from here.
- What each defense does: `card-shield`, `card-capture` (wave 4), `card-deflect`, `card-reverse` (wave 5). This task fixes the contract their `play` follows (step 3) and tests it with fake cards.
- Choosing where a deflected attack goes and building the chain links: `engine-attack-redirect` (`src/engine/redirect.ts`, `chooseRedirectTarget`). Its handler calls `startAttack` for the new attack.
- What an attack does when it lands: each attack card's `play` (`card-block`, `card-curse`, `card-toll`, `card-steal`, `card-pressure`).
- Screens and animations: `ui-attack-countdown`, `wire-reaction`, `anim-attack-defend`, `anim-attack-redirect`.

## Steps

### 1. `src/engine/reaction.ts`: start and land an attack

Pure helpers, all taking `meta: ActionMeta` (`now` and `seed`) from the calling action:

- `hasDefense(state, player): boolean` (private): the player's hand holds a card from `defenses` (`src/engine/deck.ts`), face up or down. A defense revealed by an earlier attack still counts.
- `export function startAttack(state, attack: Attack, meta: ActionMeta): GameState`: the one entry for a new attack, from `chooseTarget` or a redirect.
  - The target has no defense: return `landAttack(state, attack, meta)`.
  - Otherwise open the window:
    - Turn every defense in the target's hand face up (`faceUp: true`). Other players' cards and the target's other cards are untouched.
    - Phase `{ kind: 'reaction', attack }`.
    - `setPauseReason(…, 'reaction', true, meta.now)`: the turn timer stops; the countdown is never stopped by its own reason.
    - `startTimer(…, 'countdown', { kind: 'reaction', owner: attack.target, durationMs: config.defenseCountdownSeconds * 1000 }, meta.now)` with no `onExpire`, so `timerExpired` at zero changes nothing. If the host's pause, the menu, the peek or card details are on, it starts paused.
- `export function landAttack(state, attack: Attack, meta: ActionMeta): GameState`: the attack hits.
  - Close any window first: `countdown: null`, phase `{ kind: 'turn' }`, `setPauseReason(…, 'reaction', false, meta.now)`, which resumes the turn timer when nothing else holds it.
  - Append an `attackHit { attack }` event (id from `nextId`).
  - Then call the attack card's definition (`getCard(attack.card)` from `src/engine/cards/index.ts`): `play(state, { player: attack.from, card: attack.card }, meta, { kind: 'target', target: attack.target })`. Its `play` may set a following phase (Card Steal opens `choosingSteal`, per the `CardNeeds` comment in `types.ts`); `landAttack` doesn't override it. A card with no file just closes the window.

Tests mock `./cards` with `vi.mock` and `vi.hoisted`, so `getCard` returns fake definitions.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: open the defense countdown or land an attack`.

### 2. `src/engine/actions/letAttackThrough.ts`

Default-exports `{ letAttackThrough } satisfies ActionHandlers`. The handler takes `{ now, seed }` as `meta`:

- Phase is not `reaction`, or card details are open (`cardDetails !== null`): return the state unchanged.
- Otherwise `landAttack(state, phase.attack, meta)`. No time check: the host may let it through before or after zero. The target's revealed defenses stay in the hand, face up.

Check: the four commands pass.

Commit: `feat: let an attack through`.

### 3. `src/engine/actions/playDefense.ts`

Default-exports `{ playDefense } satisfies ActionHandlers`. The handler takes `{ card, now, seed }`, with `meta = { now, seed }`:

- Refused (state unchanged) when: phase is not `reaction`; card details are open; the target (`phase.attack.target`) doesn't hold `card`; `getCard(card)` has no definition; or its `canPlay(state, target)` is false. No time check: "Someone may answer just before the host clicks", so a defense works after zero too.
- Otherwise:
  1. Remove `card` from the target's hand and set `countdown: null`. The phase still holds the attack, so the defense can read `phase.attack`.
  2. `next = definition.play(state, { player: target, card }, meta)`.
  3. Read the outcome from `next.phase` (the contract every defense follows):
     - `turn`: the attack is cancelled (Shield, Capture). Append `attackDefended { attack, defense: card }` and clear the `reaction` reason.
     - `reaction` with a new attack (Reverse): append `attackRedirected { attack, defense: card }`, then `startAttack(next, newAttack, meta)`, which opens a new countdown for the new target or lands it.
     - `choosingRedirectTarget` (Deflect): append `attackRedirected` and keep the `reaction` reason, so the turn timer stays stopped until `chooseRedirectTarget` starts the new attack.
     - Any other phase: treat as cancelled (clear the reason) so a faulty card can't leave the turn timer stopped.
  - `attack` in the events is the one that was answered (the old `phase.attack`). Defense cards add no events of their own.

Check: the four commands pass.

Commit: `feat: play a defense during the countdown`.

## State

No type changes. Used as merged in `src/engine/types.ts`, after `engine-card-play-meta`: `ActionMeta`, `CardDefinition.play(state, play, meta, choice?)`, phase `reaction { attack }` and `choosingRedirectTarget { attack }`, `Attack`, `ChainLink`, `HeldCard.faceUp`, `ActionInput` `{ type: 'playDefense'; card: DefenseCardId }` and `{ type: 'letAttackThrough' }`, the `reaction` reason and timer kind, events `attackHit`, `attackDefended`, `attackRedirected`. Also `defenses` from `src/engine/deck.ts` and `config.defenseCountdownSeconds` (5).

New exports from `src/engine/reaction.ts`: `startAttack`, `landAttack`.

## Tests

States come from `makeState` (`src/fixtures/index.ts`): ana, bruno and carla, ana to play, with a turn timer of 60000 started at `now: 0` and hands from `toHeldCard`. The attack is `{ card: 'block', from: 'ana', target: 'bruno', chain: [] }`. Fake definitions (via `vi.mock`):

- `block`: an attack whose `play` is a `vi.fn` that adds a marker effect. `card-steal`: an attack whose `play` sets phase `choosingSteal`.
- `shield`: `play` sets phase `turn`. `reverse`: `play` sets phase `reaction` with `{ card, from: target, target: attack.from, chain: [link] }`. `deflect`: `play` sets phase `choosingRedirectTarget { attack }`. `capture`: `play` sets phase `turn`.
- The fakes live in a mutable map from `vi.hoisted`, so one test can swap a card: a `capture` whose `canPlay` is false, or no `capture` at all.

`src/engine/reaction.test.ts`:

- An attack on a player with no defense lands at once: bruno holds `[double]`, `startAttack` with `{ now: 1000, seed: 4 }` → `block`'s `play` called with `{ player: 'ana', card: 'block' }`, `{ now: 1000, seed: 4 }` and `{ kind: 'target', target: 'bruno' }`, an `attackHit` event, phase `turn`, no countdown, no `reaction` reason.
- Being attacked reveals the target's defenses: bruno holds `[shield (down), double, deflect (down)]` → shield and deflect face up, double unchanged, carla's face-down shield still face down, phase `reaction { attack }`.
- The defense countdown lasts 5 seconds: at 1000 → `countdown` kind `reaction`, owner `bruno`, `endsAt: 6000`, no `onExpire`.
- The defense countdown pauses the turn: at 20000 → `pauseReasons` has `reaction`, turn timer `endsAt: null` with 40000 left.
- A countdown started during the host's pause starts paused: `manual` set → countdown `endsAt: null`, `remainingMs: 5000`.
- A revealed defense still opens the window: bruno holds a face-up `shield` → phase `reaction`.
- A landed attack closes its window: from an open window at 20000, `landAttack` at 23000 → countdown `null`, `reaction` reason gone, turn timer `endsAt: 63000`, phase `turn`.
- A landed attack can set its next step: `card-steal` on bruno with no defense → phase `choosingSteal`.

`src/engine/actions/letAttackThrough.test.ts`:

- Letting an attack through applies it: window open → `block`'s `play` called once, `attackHit` event, countdown `null`, reason gone, turn timer running again.
- An unused defense stays face up: bruno's revealed shield and deflect are still in his hand, face up, after the attack lands.
- Nothing happens on its own at zero: window opened at 0, `timerExpired { timerId: countdown.id }` at 6000 (the `timerExpired` handler) → the same object, phase still `reaction`.
- The host can let it through after zero: `now` past the countdown's `endsAt` → accepted.
- Refused outside the defense countdown: phase `turn` → the same object.
- Refused while card details are open → the same object.

`src/engine/actions/playDefense.test.ts`:

- A played defense leaves the hand: bruno plays `shield` → shield gone, deflect still there face up, `shield`'s `play` called with `{ player: 'bruno', card: 'shield' }`.
- A cancelled attack never lands: after `shield` → `block`'s `play` not called, `attackDefended { attack, defense: 'shield' }`, phase `turn`, countdown `null`, reason gone, turn timer running.
- A reversed attack gets its own countdown: ana holds a face-down `capture`, bruno plays `reverse` → `attackRedirected`, phase `reaction` with the new attack on ana, ana's capture face up, a new countdown id, `endsAt` = now + 5000, `reaction` still set, turn timer still paused.
- A reversed attack on a player with no defense lands at once: ana holds nothing → `attackRedirected` then `attackHit` on ana, `block`'s `play` called with `{ player: 'bruno', … }` and target `ana`, reason gone.
- A deflected attack waits for its new target: bruno plays `deflect` → phase `choosingRedirectTarget`, countdown `null`, `reaction` still set, turn timer still paused.
- A defense can answer after zero: `now` past `endsAt` → accepted.
- Only the target defends, with a card they hold: bruno plays `reverse` he doesn't hold → refused; carla's defense isn't playable for bruno's attack.
- A defense whose rules say no is refused: bruno holds `capture`, swapped to `canPlay` false → the same object.
- A defense with no rules file can't be played: bruno holds `capture`, removed from the fakes → the same object.
- Refused outside the defense countdown, and while card details are open → the same object.

## Stories

None. This task has no component.

## Risks and questions

- **Timers stay out of cards.** `play` gets the action's `meta`, but defense and attack cards still don't touch timers: every countdown starts and stops here, in `startAttack`, `landAttack` and `playDefense`. That is why a defense reports what it did through the phase it returns, and `engine-attack-redirect`, `card-shield`, `card-capture`, `card-reverse` and `card-deflect` must follow the contract in step 3 (and add no events of their own).
- **Reverse vs. Deflect.** Reverse has no choice, so its new attack opens inside `playDefense`. Deflect's opens in `chooseRedirectTarget` through `startAttack`. If `engine-attack-redirect` prefers Reverse to build the new attack in `src/engine/redirect.ts`, the Reverse card's `play` calls that helper and still returns the `reaction` phase.
- **Players who are out (G8).** `startAttack` doesn't check whether the target is out; `engine-choose-target` does, once G8 is answered.
- **The full-hand choice during a countdown.** Capture can make a card wait for a full hand right as the window closes. The game should then wait with every countdown paused, which needs a new `PauseReason` (`wire-incoming-card`).

## Decisions for the owner

- A defense reports its result through the phase its `play` returns (`turn` = cancelled, `reaction` with a new attack = Reverse, `choosingRedirectTarget` = Deflect), and `playDefense` adds the events and starts the next countdown. Why: one place for the timers and the events keeps the four defense cards small. (confirmed by product-manager)
- The turn timer stays stopped while the defender picks where to deflect. Why: technical.md calls the reaction window "a turn step that pauses the turn timer", and the deflect choice is part of answering the attack. (confirmed by product-manager)
- A target whose only defenses were already revealed by an earlier attack still gets the countdown. Why: they still hold a defense they can use, and cards.md opens the countdown for any defense, face up or not. (confirmed by product-manager)
- Card actions (`playDefense`, `letAttackThrough`) are refused while card details are open. Why: the modal's backdrop covers the countdown, every timer is paused under it, and a removed card would make the open details point at another card. (confirmed by product-manager)
