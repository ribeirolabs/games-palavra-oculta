# Plan: card-toll

## Goal

A player plays Toll on their turn and picks someone still in the round. If that player guesses the word this round, the Toll player takes half of the points the guess earns away from the guesser, counted after any multiplier. A second Toll on the same player takes half of what is left. Letter points are never touched, and the Toll ends with the round. The card text says the points are taken from the guesser.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Toll: "Choose one player. If they guess the word this round, you take half of the points they earn, counted after Double or All or Nothing. Letter points are not affected." Limit: "Target must still be in the round."
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): choosing a target, the defense countdown and chaining.
- Owner decision 20 in [owner-decisions.md](owner-decisions.md).

## Files owned

From the roadmap: `src/engine/cards/toll.ts`. Under the "Tests and stories" rule, also `src/engine/cards/toll.test.ts`.

Per the review decision, also the `toll.short` and `toll.effect` strings in `src/i18n/pt-BR/i18n-cards.ts` (step 2). No other wave-5 task edits that file.

## Not included

- No target step or defense window: `playCard` opens `choosingTarget`, `chooseTarget` checks `canTarget` and calls `startAttack`, and `landAttack` (`src/engine/reaction.ts`) calls `play` with `{ player: attack.from }` and the target as the choice. After a Reverse or Deflect, `attack.from` is whoever sent it last.
- No redirect-target filtering: `canRedirectTo` (`src/engine/redirect.ts`) already asks `canTarget`; the admin's list is `card-deflect`.
- The Double and All or Nothing cases: `card-toll-combos` (wave 7). A fake multiplier here shows the order.
- No screen: `wire-card-target`.

## Steps

### 1. The Toll card

`src/engine/cards/toll.ts` default-exports a `CardDefinition`: `id: "toll"`, `type: "attack"`, `timing: "turn"`, `needs: "target"`.

- `canTarget(state, _from, target)`: the target is a player who is not `out`.
- `canPlay(state, player)`: there is a round and some other player is not `out`, so the target step never opens with nobody to pick.
- `play(state, { player }, _meta, choice)`: return `state` unless `choice` is a `target`. Otherwise add `{ id: state.nextId, card: "toll", from: player, on: choice.target, sinceRound: state.roundNumber, spent: false }`, `nextId + 1`.
- `afterGuessScored(state, guesser, points)`: start with `left = points`, the guess's final value after every `scoreGuess` hook. For each `toll` effect `on` the guesser, in `effects` order (the order they landed), take `Math.floor(left / 2)`, move it from the guesser to the effect's `from` (both `score` and `roundPoints`), and lower `left` by it. One Toll takes 6 of 12; a second takes 3 of the 6 left.
- `roundEnd(state)`: drop every `toll` effect. Return the same state when there is none. `closeRound` runs it after `afterGuessScored`.

`toll.test.ts` mocks `./index` so `getCard` and `allCards` return only the real Toll, plus a fake triple (`scoreGuess` × 3) where a test asks. Actions run through the real `reduce`; `../getting` stays real (no prize position, no streak reached).

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: add the Toll card`.

### 2. The card text says who pays

`src/i18n/pt-BR/i18n-cards.ts`:

- `toll.short`: "Se o alvo acertar a palavra nesta rodada, você tira dele metade dos pontos."
- `toll.effect`: "Escolha um jogador. Se ele acertar a palavra nesta rodada, você tira dele metade dos pontos que ganhar."

Check: the four commands, and the Card stories show the new text.

Commit: `fix: say that Toll takes the points from the guesser`.

## State

No type changes. Adds an `ActiveEffect` with `card: "toll"` (`from` the collector, `on` the target); uses `canTarget`, `afterGuessScored` and `roundEnd`.

## Tests

Word "jabuticaba" with J, B and C revealed (6 hidden, a guess is worth 12). ana, bruno, carla at 0 points. A Toll effect from ana on bruno unless a test plays it. Actions use `now: 1000`, `seed: 1`.

- Toll is registered: `type: "attack"`, `timing: "turn"`, `needs: "target"`.
- Playing it aims at a player and lands as an effect: ana `playCard toll`, `chooseTarget bruno` (no defense) → effect `{ card: "toll", from: "ana", on: "bruno" }`, card gone from ana's hand.
- A guess by the target pays half: bruno's turn, `judgeGuess true` → bruno `score: 6`, `roundPoints: 6`; ana `score: 6`, `roundPoints: 6`.
- Letters are not affected: bruno `callLetter A` (3 positions) → bruno +3, ana +0, effect still on.
- No payment when someone else guesses: carla guesses → carla +12, ana +0.
- The half is counted after a multiplier: fake triple card, bruno guesses → bruno earns 36 and pays 18.
- A Cut In guess by the target pays too: phase `cutInGuess { player: "bruno" }` on carla's turn, `judgeGuess true` → ana +6.
- The Toll ends with the round: after the round closes (any ending), no `toll` effect.
- An out player can't be the target: bruno `out` → `chooseTarget bruno` → same state, and `hostView(state).targets` leaves him out.
- It can't be played with nobody left to target: bruno and carla `out` → `canPlayCard(state, "ana", "toll")` false.
- It waits for the defense countdown: bruno holds a face-down `shield` → after `chooseTarget bruno`, phase `reaction`, no effect yet; `letAttackThrough` → the effect lands.
- A deflected Toll can't go to an out player: `canRedirectTo(state, tollOnBruno, "carla")` false with carla `out`.
- A reversed Toll is collected by the player who sent it back: `landAttack` with `{ card: "toll", from: "bruno", target: "ana", chain: [reverse by bruno] }` → effect from bruno on ana; ana guesses → bruno takes half.
- A second Toll takes half of what is left: Tolls from ana (landed first) and carla on bruno, bruno guesses 12 → ana +6, carla +3, bruno keeps 3.
- An odd amount left rounds down for the taker: three Tolls on bruno, a guess of 12 → 6, 3, then 1; bruno keeps 2.

## Risks and questions

- **Rounding.** A guess is always worth an even number (double the hidden letters, then ×2 or ×3), so one Toll takes an exact half. Further Tolls can meet an odd amount left; `Math.floor` keeps the extra point with the guesser.
- **Target going out later.** The "still in the round" limit applies when the target is picked. A target who goes out afterwards can't guess, so the Toll simply never pays.

## Decisions for the owner

- Chosen: the half is taken from the guesser and given to the Toll player, and the card text now says so ("você tira dele"). Why: cards.md says "you take half of the points they earn".
- Chosen: with two Tolls on the same target, each takes half of what is left, in the order they landed (12 → 6 taken → 3 taken), with an odd amount rounded down for the taker. Why: the guesser always keeps something.
- Chosen: after a Reverse or Deflect, the player who sent the Toll last collects it. Why: the engine lands every redirected attack as played by its last sender, as Pressure's "the new target gets it" does.
