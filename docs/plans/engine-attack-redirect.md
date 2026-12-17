# Plan: engine-attack-redirect

## Goal

A reversed or deflected attack becomes a new attack: the new target's defenses turn face up and they get their own 5 second countdown, or are hit at once with no defense. After a Deflect, the host picks where the attack goes. Each link is recorded, so Reverse after Deflect goes back to the deflector, and the chain ends when nobody answers.

## Scope

- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): "Chaining: a reversed or deflected attack counts as a new attack, so the new target's defense cards are revealed and they can answer with one of their own. Each answer gets its own countdown. A chain always ends, because each card is used once." and "Reverse after Deflect: the attack goes back to the player who deflected it, not to the original attacker."
- [cards.md, Card list](../scope/cards.md#card-list): Deflect "to another player you choose, other than the attacker"; Reverse "back to the player who used it".

## Files owned

From the roadmap: `src/engine/redirect.ts`, `src/engine/actions/chooseRedirectTarget.ts`. Under the "Tests and stories" rule, also `src/engine/redirect.test.ts` and `src/engine/actions/chooseRedirectTarget.test.ts`.

## Not included

- No Reverse or Deflect card: `card-reverse` and `card-deflect` (wave 5). Their `play` uses the helpers here. Tests use fake cards.
- No countdown or event handling: `startAttack` (`src/engine/reaction.ts`) opens or lands the new attack, and `playDefense` already adds `attackRedirected`.
- `targets` in `src/engine/view.ts` keeps its own filter for `choosingRedirectTarget` (not the attacker, not the deflector); it doesn't call the card's `canTarget`. See Risks.

## Steps

### 1. `src/engine/redirect.ts`

- `export function redirectAttack(attack: Attack, defense: DefenseCardId, to: PlayerId): Attack`: the player answering is `attack.target`. Returns `{ ...attack, from: attack.target, target: to, chain: [...attack.chain, { by: attack.target, defense, to }] }`. The spread keeps the card and any field added to `Attack` later.
- `export function canRedirectTo(state: GameState, attack: Attack, to: PlayerId): boolean`: `to` is in `players`, is not `attack.target` (no sending it to yourself), and the attack card's own limit allows it from the new sender: `getCard(attack.card)?.canTarget?.(state, attack.target, to) ?? true`. Out players pass unless the card says otherwise, as when choosing a target.

Since `from` becomes whoever sent it last, Reverse is `redirectAttack(attack, "reverse", attack.from)`, and after a Deflect that is the deflector.

`redirect.test.ts` mocks `./cards` with a fake `toll` whose `canTarget` refuses out players.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: build a redirected attack and its chain`.

### 2. The `chooseRedirectTarget` handler

`src/engine/actions/chooseRedirectTarget.ts` default-exports `{ chooseRedirectTarget } satisfies ActionHandlers`. With `{ target, now, seed }`:

- Refused (state unchanged) when the phase is not `choosingRedirectTarget`, card details are open, `target === attack.from` (Deflect's "other than the attacker"), or `!canRedirectTo(state, attack, target)`.
- Otherwise `startAttack(state, redirectAttack(attack, "deflect", target), { now, seed })`. Only Deflect opens this phase, so the link's defense is always `deflect`. `startAttack` keeps the `reaction` reason on and starts a new countdown for a target with a defense, or lands the attack and clears it.
- No event: `playDefense` already added `attackRedirected` when Deflect was played.

`chooseRedirectTarget.test.ts` mocks `../cards` (mutable map from `vi.hoisted`, as `playDefense.test.ts` does): fake `block` (attack, `play` a `vi.fn`), `shield` (`play` sets phase `turn`), `reverse` (`play` sets phase `reaction` with `redirectAttack(phase.attack, "reverse", phase.attack.from)`), `deflect` (`play` sets phase `choosingRedirectTarget { attack: phase.attack }`), and `toll` with a `canTarget` that refuses out players. The chain tests run through `reduce` with the real `playDefense`.

Check: the four commands pass.

Commit: `feat: send a deflected attack to the chosen player`.

## State

No type changes. Uses `Attack`, `ChainLink`, `DefenseCardId`, phase `choosingRedirectTarget { attack }`, `ActionInput` `chooseRedirectTarget { target }` and `startAttack`.

New exports from `src/engine/redirect.ts`: `redirectAttack`, `canRedirectTo`.

## Tests

`makeState()` (ana, bruno, carla, dani added with `makePlayer`), ana to play, turn timer started at 0. Base attack `{ card: "block", from: "ana", target: "bruno", chain: [] }`.

`redirect.test.ts`:

- A redirect records who sent it where: `redirectAttack(base, "deflect", "carla")` → `from: "bruno"`, `target: "carla"`, `chain: [{ by: "bruno", defense: "deflect", to: "carla" }]`, `card: "block"`.
- Links add up: a second `redirectAttack(…, "reverse", "bruno")` → two links in order, `from: "carla"`, `target: "bruno"`.
- Reverse after Deflect goes to the deflector: after bruno deflects to carla, `redirectAttack(attack, "reverse", attack.from)` → target `bruno`, not `ana`.
- A player can't redirect to themselves: `canRedirectTo(state, base, "bruno")` → false.
- A player not in the game can't be chosen: `"zoe"` → false.
- An out player can be chosen: carla `out: true`, card `block` → true.
- The attack card's limit still applies: card `toll`, carla `out: true` → false; called with `(state, "bruno", "carla")`.

`chooseRedirectTarget.test.ts`:

- A deflected attack reveals the new target's defenses: phase `choosingRedirectTarget { attack: base }`, carla holds a face-down `shield`, choose carla at 2000 → phase `reaction` with target carla and one `deflect` link, carla's shield face up, a new `reaction` countdown owned by carla ending at 7000, the `reaction` reason still on, the turn timer still paused.
- A deflected attack on a player with no defense lands at once: carla holds nothing → `block`'s `play` called with `{ player: "bruno", card: "block" }` and target `carla`, an `attackHit` event, phase `turn`, `reaction` reason gone, turn timer running.
- The attacker can't be chosen: choose ana → the same object.
- The deflector can't choose themselves: choose bruno → the same object.
- The attack card's limit refuses a player: attack card `toll`, carla `out: true` → the same object; dani → accepted.
- Refused outside the redirect step (phase `reaction`, phase `turn`) and while card details are open → the same object.
- A chain of three ends: ana's Block on bruno (bruno holds `reverse`, ana holds `deflect`, carla holds `shield`, all face down), opened with `startAttack(state, base, meta)`, then through `reduce`: bruno plays `reverse` → ana's defenses revealed, new countdown; ana plays `deflect`; choose carla → carla's shield revealed, new countdown; carla plays `shield` → phase `turn`, no countdown, `reaction` reason gone, `block`'s `play` never called, and the last attack's chain is `[reverse by bruno to ana, deflect by ana to carla]`.
- Every link reveals the new target's defenses: in the chain above, after each step, only the current target's defenses turned face up in that step, and dani's face-down card stays down.
- A chain ends with a hit when the last target lets it through: same chain, `letAttackThrough` instead of carla's shield → `block`'s `play` called with `{ player: "ana" }` and target `carla`.

## Risks and questions

- **Merge order.** Rebase on `engine-player-status` (no `status` in `Player` literals).
- **The host view's redirect targets.** `targets` in `src/engine/view.ts` leaves out the attacker and the deflector but doesn't apply `canRedirectTo`, so for a deflected Toll or Block the admin could offer a player this handler refuses. The fix is one call to `canRedirectTo` in `view.ts`, which this task doesn't own. Roadmap gap: give it to `card-deflect` or a small fix task.
- **Deflect with nobody to send to.** With two players, Deflect has no valid target and the phase would wait. `card-deflect`'s `canPlay` must refuse then (some player passes `to !== attack.from && canRedirectTo`).
- **Reverse onto a refused player.** If the attack card's limit refuses the original sender (Toll back to a player now out), `card-reverse`'s `canPlay` should check `canRedirectTo(state, attack, attack.from)`.

## Decisions for the owner

- "The attacker" Deflect can't choose is whoever sent the attack last (`attack.from`), not the first attacker. Why: after a Reverse the reverser is the one attacking now, and it matches `view.ts`. (default, scope silent)
- A redirected attack still follows its card's limit from the new sender (Toll only on a player still in the round, Block never twice in a row). Why: cards.md calls it "a new attack", and a Block deflected onto a just-blocked player would break its limit. (default, scope silent)
- Out players can receive a redirected attack, unless the card's limit refuses them. Why: the same rule as choosing a target (owner decision 20). (default)
