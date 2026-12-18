# Plan: fix-deflect-two-players

## Goal

Deflect is no longer a dead card when nobody but the attacker could take the attack. The most common case is a two-player game. Instead of opening the target pick, the attack goes straight back to whoever sent it, as Reverse does. The attacker then gets a countdown if they hold a defense, or is hit. If the attacker can't take the attack either, Deflect stays refused. The same fall-back now also happens when a player leaves while the host is choosing where to deflect, and nobody else is left to take the attack.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Deflect: "With only two players in the game, there is nobody else, so it works like Reverse: the attack goes back to the attacker."
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): chaining, and the attack card's own limit still applies.
- [Owner decision 87](owner-decisions.md): Deflect's glance plays, then the attack falls back on the attacker. The engine's part is the chain link `{ by, defense: "deflect", to: attacker }`, which `anim-deflect-fallback` reads.
- [Owner decision 98](owner-decisions.md): when no player other than the attacker can legally take the attack, Deflect falls back on the attacker, provided `canRedirectTo(state, attack, attack.from)` allows it. Otherwise it is refused. Two players is just the common case.
- [Owner decision 99](owner-decisions.md): a player leaves while the Deflect pick is open, and nobody else valid is left. The attack falls back on the attacker under the same check. Otherwise [decision 37](owner-decisions.md)'s ending stays.
- The owner also asked for the doc comment in `playDefense.ts` to be fixed in this task.

## Files owned

`src/engine/cards/deflect.ts`, `src/engine/cards/deflect.test.ts` and `src/engine/cards/deflect.edge.test.ts` come from the roadmap. The owner's answers add `src/engine/actions/playerLeaves.ts`, `src/engine/actions/playerLeaves.test.ts`, `src/engine/actions/playerLeaves.edge.test.ts`, and `src/engine/actions/playDefense.ts` (its doc comment only). The main session should widen the roadmap row to match. No other open task owns these files.

## Not included

- No animation. Until `anim-deflect-fallback` merges, the TV plays the existing Deflect scene for a fall-back.
- No change to `chooseRedirectTarget`, `view.ts`, `redirect.ts` or `types.ts`. `playDefense` already treats a `reaction` phase with a new attack as a redirect: it reports `attackRedirected` (with `defense: "deflect"` and `index`) and calls `startAttack`.
- No new event for the fall-back after a leave. `attackRedirected` was already reported when Deflect was played. The new chain link shows up on the next `reaction` phase or on the `attackHit` event.
- Leaves that end the attack under decision 31 stay as they are: the attacker, the deflector, someone in the chain, or the turn player leaving.

## Steps

### 1. The fall-back helper and the Deflect card

In `src/engine/cards/deflect.ts`, add one exported helper. It builds on `canRedirectTo` and `redirectAttack` from `src/engine/redirect.ts`. Don't import `reverse.ts`: its `play` would record `defense: "reverse"` in the chain.

```ts
/** With nobody but the attacker able to take it: the attack sent back to them, or null. */
export function deflectFallback(
  state: GameState,
  attack: Attack,
): Attack | null;
```

- It returns `null` when some player other than `attack.from` passes `canRedirectTo`, because then the pick opens. It also returns `null` when `canRedirectTo(state, attack, attack.from)` is false. Otherwise it returns `redirectAttack(attack, "deflect", attack.from)`.
- `canPlay`: keep the phase and target checks, then `state.players.some((p) => canRedirectTo(state, attack, p.id))`. That set includes the attacker, so the card is playable when the pick has someone in it or when the fall-back is allowed.
- `play`: `const back = deflectFallback(state, attack)`. If `back` is set, return phase `{ kind: "reaction", attack: back }`. Otherwise return `choosingRedirectTarget` as today.
- `attack.from` is whoever sent the attack last, so after a Reverse or an earlier Deflect it is the redirector, the same as Reverse.
- Rewrite the doc comment to state the rule.
- In `src/engine/actions/playDefense.ts`, change only the doc comment. `reaction` with a new attack now means a Reverse or a Deflect that fell back on the attacker, and `choosingRedirectTarget` means a Deflect with a pick.
- Change the deflect tests the new `canPlay` breaks, in this step. See "Changed" under Tests.

Check: `pnpm test:run src/engine/cards/deflect`.

### 2. Fall back when a leave empties the pick

In `src/engine/actions/playerLeaves.ts`, change `endDeadEnd` so it takes `meta: { now, seed }` (the call site has both). When the phase is `choosingRedirectTarget` and `deflectFallback(state, phase.attack)` returns an attack, return `startAttack(state, back, meta)`. Otherwise keep the current "stuck → `endStep`" logic. It runs after `remove`, so the check sees the game without the leaver. Add `import { deflectFallback } from "../cards/deflect"`, as the file already imports `stealVictim` from `../cards/card-steal`, and `import { startAttack } from "../reaction"`. Update the doc comment to mention the fall-back.

Change the `playerLeaves` tests listed under Tests.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

There are no new types or actions. A Deflect that falls back goes straight from `reaction` to a new `reaction`, or to `turn` when the attack lands. Either way it skips `choosingRedirectTarget`. Its chain link is `{ by: <deflector>, defense: "deflect", to: <attack.from> }`. When the attacker holds a defense, the link is on the new `phase.attack`. When the attack lands, it is on the `attackHit` event's `attack`.

## Tests

### `deflect.test.ts` (fake `block` and `toll`; the fake `toll` refuses out players)

`block.play` is one shared `vi.fn`, and the vitest config has no `clearMocks`. Every test that checks `block.play` must call `vi.mocked(block.play).mockClear()` before playing the Deflect, as `"opens the redirect step"` does.

New:

- `with two players sends the attack straight back to the attacker`. Setup: `open({ players: ["ana", "bruno"] })`, ana holds nothing.
  - Before the play, `canPlay` is true and `hostView(...).playable` contains `"deflect"`.
  - After the play, the phase is never `choosingRedirectTarget`. The events are `attackRedirected` (`attack: blockAttack`, `defense: "deflect"`, `index: 0`), then `attackHit` with `attack = { card: "block", from: "bruno", target: "ana", chain: [{ by: "bruno", defense: "deflect", to: "ana" }] }`.
  - `block.play` gets `player: "bruno"` and target `ana`. The phase is `turn`, there is no `reaction` pause, and bruno's hand is empty.
- `with two players the attacker with a defense gets a countdown`. Same setup, but ana holds a face-down `shield`. The phase is `reaction` with the attack above, `countdown.owner` is `"ana"`, ana's shield is face up, and `block.play` isn't called.
- `with two players after a Reverse, sends the attack back to whoever sent it last`. Setup: `attack: redirectAttack(blockAttack, "reverse", "ana")`, ana holds a Deflect and bruno a Shield.
  - The phase attack is `from: "ana"`, `target: "bruno"`.
  - The chain is `[reverse link, { by: "ana", defense: "deflect", to: "bruno" }]`.
  - The countdown owner is bruno.
- `with two players is refused where Reverse would be: a Toll sent back to an attacker who is out`. Setup: `open({ attack: tollAttack, players: ["ana", "bruno"], out: ["ana"] })`. `canPlay` is false, `reduce(state, deflect)` returns the same `state`, and `playable` doesn't contain `"deflect"`.
- `with three players still opens the target pick`. Setup: `open({ players: ["ana", "bruno", "carla"] })`. The phase is `choosingRedirectTarget` with the original attack.

Changed:

- `"can't be played in a two-player game"` is removed. The first test above replaces it.
- `"can't be played when no player can receive the attack"` becomes `falls back on the attacker when nobody else can take a Toll`. Setup: 3 players, carla out, ana holds nothing. The phase is `turn`. The `attackHit` event's attack is `{ card: "toll", from: "bruno", target: "ana", chain: [{ by: "bruno", defense: "deflect", to: "ana" }] }`.
- It gets a companion: `is refused when nobody can take the attack, the attacker included`. Setup: a Toll with 3 players, ana and carla out. `canPlay` is false, `reduce` returns the same state, and `playable` doesn't contain `"deflect"`.

### `deflect.edge.test.ts` (real cards)

The tests replace or rename the old refusals, which the new rule breaks.

- `in a two-player game a deflected Block lands on the attacker as if the deflector had played it`. This replaces `"in a two-player game Deflect is never playable…"`.
  - `effectsOf` is `[{ card: "block", from: "bruno", on: "ana" }]`.
  - The phase is `turn`, the turn player is ana, there is no `reaction` pause, and nobody holds the Block.
- `a Toll deflected when everyone else is out falls back on the attacker`. This replaces `"Deflect can't be played on a Toll when everyone else is out"`. Setup: 3 players, carla out.
  - The Toll lands from bruno on ana.
  - The `attackHit` chain ends with `{ by: "bruno", defense: "deflect", to: "ana" }`.
- `a Block deflected when the only other player just lost a turn to Block falls back on the attacker`. This replaces `"Deflect can't be played when the only other player just lost a turn to Block"`. The effects gain `{ card: "block", from: "bruno", on: "ana" }`.
- `Deflect is refused when the attacker can't take the attack either`. Setup: 3 players, `effects: [effect("block", "bruno", "carla", true), effect("block", "carla", "ana")]`.
  - `canPlay` is false, `playable` is `["shield"]` when bruno also holds a Shield, and `deflect(s)` returns `s`.
  - The host can still `letAttackThrough`.
- `a new target whose Deflect has nobody else to go to sends it back to the deflector`. This replaces `"a new target whose Deflect has nobody to go to gets a countdown but can't play it"`.
  - Carla's Deflect is playable.
  - The Block lands from carla on bruno, and the chain ends with `{ by: "carla", defense: "deflect", to: "bruno" }`.
- `in a two-player game the attacker can Shield the deflected attack and her turn timer resumes`. Ana holds a Block and a face-down Shield.
  - After `deflect`, the countdown owner is ana.
  - After `defend shield`, the phase is `turn`, there are no effects, and `turnTimer.endsAt` is `now + 59000`.
- `in a two-player game a deflected Toll pays the deflector when the attacker guesses the word`. Ana guesses `"pão de queijo"`, and bruno gets half of her word points.

### `playerLeaves.test.ts` (cards mocked; `block` has no fake, so it has no limit and lands without a hook)

- `"a redirect with no one left to receive it is cancelled"` becomes `a redirect with nobody else left falls back on the attacker`. Setup: 3 players, the pick open on `block` from ana to bruno, and carla leaves.
  - The phase is `turn`.
  - The last event is `attackHit` with chain `[{ by: "bruno", defense: "deflect", to: "ana" }]`.
  - The turn player is still ana.
- New: `a redirect with nobody left, the attacker included, is cancelled`. Before the run, set `fakes.block = { canTarget: (_s: GameState, _f: string, t: string) => t !== "ana" } as unknown as CardDefinition`, in the `fakes.curse` pattern. Carla leaves, then `delete fakes.block` before the expects.
  - The phase is `turn` and nothing is held, which is decision 37 unchanged.
- New: `a redirect that falls back on an attacker holding a defense opens her countdown`. Ana holds a Shield.
  - The phase is `reaction` with `target: "ana"`, and `countdown.owner` is `"ana"`.
- `"a redirect goes on while someone can receive it"` is unchanged.

### `playerLeaves.edge.test.ts`

- `"when the only player a deflect could go to leaves, the deflect step doesn't wait forever"` keeps passing. Make it explicit that the attack falls back on ana. In this test's setup, bruno holds no defense, so `startAttack` lands ana's Block on bruno before the phase is overwritten. That Block effect stays. Two fixes work, so pick one:
  - Give bruno a Shield in the setup (`makePlayer("bruno", { hand: [toHeldCard("shield")] })`). Then the effects after the leave are exactly `[{ card: "block", from: "bruno", on: "ana" }]`.
  - Or check with `toContainEqual(expect.objectContaining({ card: "block", from: "bruno", on: "ana" }))`.

## Risks and questions

- There are no open owner questions. Decisions 98 and 99 settled them.
- cards.md still says "With only two players in the game". The main session should widen it to match decision 98.
- `hostView(...).targets` in `view.ts` (the redirect branch) and `deflectFallback` both check "players other than `attack.from` who pass `canRedirectTo`". They can't disagree in practice, because both use `canRedirectTo`. `view.ts` isn't touched, to keep the diff small.
- Until `anim-deflect-fallback` merges, `anim-attack-redirect` plays the Deflect scene with a target list for a fall-back. The engine state is already correct. The fall-back after a leave has no Deflect glance at all, because the glance already played when Deflect was played. `anim-deflect-fallback` should know that this case exists.
