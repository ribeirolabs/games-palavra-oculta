# Plan: engine-player-leaves

## Goal

The host can remove a player mid-game. They disappear from the turn order, the scoreboard and the podium, and their cards go with them. The game carries on without a hitch: their turn passes, an attack on them or from them ends, their shop turn is skipped, and anything they cast stops. With only two players left, the host can't remove anyone and ends the game instead.

## Scope

- [screens.md, Corrections during a game](../scope/screens.md#corrections-during-a-game), Player leaves. The whole paragraph applies. The parts whose exact words matter: "If they were the target of an attack waiting on a countdown, the attack ends with no effect and its card goes back to the player who played it. If they played it, the attack ends and the card is discarded." "On their shop turn, they skip and pay nothing." "If everyone left in the round is out, the round ends as usual." "The host can't remove a player when only two are left."
- [rules.md, Streaks](../scope/rules.md#streaks): the starting player rotates. The roadmap row adds: if the leaver holds `round.startingPlayer`, move it back one seat, so the next round starts with the player who sat after them.
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): "If not used: the card stays in the hand and remains face up from then on."

## Files owned

From the roadmap: `src/engine/actions/playerLeaves.ts`. Under the "Tests and stories" rule, also `src/engine/actions/playerLeaves.test.ts`.

Rebases on `engine-player-status` first: `Player` no longer has `status`, and `playerLeaves { player }` is the only leave action. Also merges after `engine-choice-types`, for `Attack.roundsLeft`.

## Not included

- No menu: `wire-game-menu` dispatches `playerLeaves` from Tirar and disables it with two players.
- No `playerLeft` event: `GameEvent` has none, and no animation asks for one.
- No full-hand pause handling. Their waiting cards are discarded here. Clearing the `incomingCard` reason and carrying on with a held-back step when no card is left waiting is `engine-resume-after-choice` (wave 5), which depends on this task. A held-back prize draw for a player who left finds no one: `giveCard` already returns the state unchanged for an unknown player.
- No coming back: a player who left joins again through `playerJoins`, as a new player.
- No refusal while the host's pause or the menu is on: `playerLeaves` is a host action, and the menu is where Tirar lives (`engine-pause-gate`).

## Steps

### 1. Leaving during a turn or at round end

In `src/engine/actions/playerLeaves.ts`, the default export `{ playerLeaves } satisfies ActionHandlers`, taking `{ player, now, seed }`:

- Refused (same state) when the player isn't in `players`, when `players.length <= config.minPlayers`, or when the phase is `lobby` (the lobby has `removePlayer`) or `podium`. In this step, every phase other than `turn` and `roundEnd` is refused too. Steps 2 and 3 open them.
- The seat after the leaver is read before removing them: `after = players[(i + 1) % n].id`.
- Remove the player, which discards their hand. Then:
  - `pendingCards`: drop the ones whose `player` is the leaver ("a card waiting for their full-hand choice is discarded with their hand").
  - `effects`: drop every effect whose `from` or `on` is the leaver ("effects they cast or carry … end").
  - `round.banned`: drop the letters whose `by` is the leaver (a banned letter is not an `ActiveEffect`).
  - `round.startingPlayer`: if it is the leaver, set it to the seat before them, `players[(i - 1 + n) % n].id`. `nextStarter` in `startRound.ts` then picks the player who sat after them.
  - `cardDetails`: closed, with `setPauseReason(state, "cardDetails", false, now)`. Details may point at the leaver's hand. Closing them always is simpler than checking, and the host is in the menu anyway.
- During a round (phase not `roundEnd`, `shop`, `podium` or `lobby`): if `roundOver` (from `src/engine/round.ts`) now returns an end, return `closeRound(state, end)`. Only `nobody` can newly happen here, when the leaver was the last player still in.
- Otherwise, if `turn.player` was the leaver, return `startTurnFrom(state, after, now)` (from `src/engine/turn.ts`). It skips players who are out, runs the turn hooks and starts a fresh turn timer, paused if the menu is still open.

Check: the four commands pass.

Commit: `feat: remove a player from the game`.

### 2. Attacks, choosing steps and windows

Before removing the player, end whatever was waiting on them. The phases this step opens:

- `reaction` and `choosingRedirectTarget`, checked in this order. "The player who played it" is the player who played the attack card from their hand, which is always the turn player (attacks are played on your own turn):
  - The leaver sent it: the turn player or `attack.from` (who is the last deflector or reverser after a redirect). The attack ends and the card is discarded (owner decision 31).
  - Otherwise, the leaver is `attack.target`: the attack ends with no effect, and the card goes back into the turn player's hand as `{ card: attack.card, faceUp: true, roundsLeft: attack.roundsLeft ?? null }`, so a rare card keeps its count. Their hand has room, because the card left it.
  - Otherwise, the leaver redirected it earlier in the chain (a `by` in `attack.chain`): the attack ends and the card is discarded, as for `attack.from` (owner decision 31).
- `choosingTarget`, `choosingPosition`, `choosingLetter`, `choosingSteal` where `phase.play.player` is the leaver: the step ends and the card is discarded.
- `afterMiss` where `phase.player` is the leaver: the pause after the miss ends.
- `cutInGuess` where `phase.player` is the leaver: the Cut In ends (the card was spent), and the turn player's turn goes on.

Ending a step means phase `{ kind: "turn" }`, `countdown: null`, and `setPauseReason` off for `reaction` and `afterMiss`, so the turn timer resumes unless the host's pause holds it. No `attackHit` event, and no card hook runs. The target's defenses, revealed by the countdown, stay face up.

Then step 1 runs as before: if the leaver was the turn player, the turn passes, and if everyone left is out, the round ends. A player who is only one of the targets on offer in `choosingTarget` needs nothing: the target list (`targets` in `view.ts`) is built from `players`, so they drop off it.

Check: the four commands pass.

Commit: `feat: end attacks and steps that wait on a player who leaves`.

### 3. The shopping round

Phase `shop` is accepted. With `at = phase.order.indexOf(leaver)`, the order drops the leaver:

- `at > phase.index` (still to shop): only the order changes.
- `at < phase.index` (already shopped): `index` goes down by one, so the same player keeps their turn and timer.
- `at === phase.index` (their turn): they skip and pay nothing. Call `nextShopper({ ...state, phase: { ...phase, order, index: at - 1 } }, { now, seed })` (from `src/engine/getting/shop.ts`). It moves to `index + 1`, which is the next player, with a fresh 15 seconds and no option chosen, or starts the round when they were the last shopper. No `shopSkipped` event, since the screen has no player to show it for.

Check: the four commands pass.

Commit: `feat: skip the shop turn of a player who leaves`.

## State

No type changes. Uses `ActionInput` `{ type: "playerLeaves"; player }`, `GameState.players`, `pendingCards`, `effects`, `cardDetails`, `round.banned`, `round.startingPlayer`, the `reaction`, `choosingRedirectTarget`, `choosingTarget`, `choosingPosition`, `choosingLetter`, `choosingSteal`, `afterMiss`, `cutInGuess` and `shop` phases, and `config.minPlayers`.

## Tests

In `src/engine/actions/playerLeaves.test.ts`, through `reduceWith` with this handler map. States come from `makeState` (ana, bruno, carla, ana to play, `round.startingPlayer` ana) plus `makePlayer("dani")` where a fourth player helps. `../cards` is mocked with no cards (`allCards: () => []`, `getCard: () => undefined`), so turn hooks and round-end hooks do nothing. Actions carry `now: 1000, seed: 0`.

Step 1:

- A player who leaves is removed from the game: bruno leaves on ana's turn → players ana, carla, ana's turn and turn timer unchanged.
- Their cards are discarded: bruno holds block and a face-down shield → no player holds them afterwards.
- If it was their turn, it passes to the next player: ana leaves on her turn → bruno's turn, `lettersCalled: 0`, a fresh turn timer owned by bruno.
- Their turn passes over players who are out: ana leaves, bruno is out → carla's turn.
- The next turn starts paused while the menu is open: `pauseReasons: ["menu"]`, ana leaves → bruno's timer has `endsAt: null`.
- A card waiting for their full-hand choice is discarded: pending cards for bruno (id 1) and carla (id 2), bruno leaves → only carla's remains.
- Effects they cast end: a Curse from bruno on carla → gone.
- Effects they carry end: a Block from ana on bruno → gone. An unrelated Curse from carla on ana stays.
- A letter they banned is free again: `round.banned` has B by bruno and C by carla → only C by carla remains.
- The next round starts with the player after a starter who left: four players, `startingPlayer` bruno, bruno leaves → `startingPlayer` ana, and `newRound` on the result picks carla.
- The seat before the first player is the last one: ana, bruno, carla, dani, `startingPlayer` ana, ana leaves → `startingPlayer` dani.
- Card details close when a player leaves: `cardDetails` on bruno's card with its pause reason, bruno leaves → `cardDetails: null`, reason gone.
- The round ends as usual if everyone left is out: bruno and carla out, ana (still in) leaves on her turn → phase `roundEnd { end: { kind: "nobody" } }`, a `roundEnded` event.
- Leaving at round end keeps the round end: phase `roundEnd`, carla leaves → same phase, carla gone, other scores unchanged.
- They are off the podium: carla has the highest score and leaves, then the `endGame` handler (from `endGame.ts`) runs → `winners` doesn't include carla.
- The host can't remove a player when only two are left: ana and bruno, bruno leaves → same state.
- An unknown player can't leave: "zé" → same state.
- No one leaves from the lobby or the podium: phases `lobby` and `podium` → same state.

Step 2:

- If they were the target of an attack waiting on a countdown, it ends and the card goes back: phase `reaction`, ana's block on bruno, `reaction` countdown and reason, ana holds one other card; bruno leaves → phase `turn`, `countdown: null`, no `reaction` reason, ana's hand gains block, ana's turn timer running again, no `attackHit` event.
- A returned rare card keeps its count: the same with toll and `attack.roundsLeft: 1` → ana holds toll with `roundsLeft: 1`.
- If they played the attack, it ends and the card is discarded: ana's block on bruno's defense, ana leaves → nobody holds block, bruno's shield stays face up, bruno's turn.
- A target choosing where to deflect counts as the target: phase `choosingRedirectTarget`, attack on bruno, bruno leaves → the attack ends and block goes back to ana.
- If the player who deflected it leaves, the attack ends and the card is discarded: ana's block deflected by bruno to carla (phase `reaction`, `from` bruno, target carla, chain by bruno), bruno leaves → phase `turn`, `countdown: null`, no `reaction` reason, nobody holds block, carla's defenses stay face up, still ana's turn, no `attackHit` event.
- An earlier deflector who is no longer the sender ends it too: four players, ana's block deflected by bruno to carla, then by carla to dani (`from` carla, target dani, chain by bruno and carla), bruno leaves → the attack ends, nobody holds block.
- While picked as a target, they drop off the list: phase `choosingTarget { play: { player: "ana", card: "block" } }`, bruno leaves → phase unchanged, `hostView(next).targets` is `["carla"]`.
- A step waiting on their own card ends with the card: phase `choosingPosition` with ana's x-ray, ana leaves → bruno's turn, nobody holds x-ray.
- Their pause after a miss ends: phase `afterMiss { player: "ana" }`, its countdown and reason, ana leaves → bruno's turn, no `afterMiss` reason, `countdown: null`.
- Their Cut In ends and the turn goes on: phase `cutInGuess { player: "bruno" }` on ana's turn, bruno leaves → phase `turn`, still ana's turn.
- An out target can leave mid-countdown and the turn goes on: phase `reaction`, ana's block on bruno, bruno `out`, carla out; bruno leaves → the attack ends, block back to ana, still ana's turn (she is still in, so the round goes on).

Step 3:

- On their shop turn, they skip and pay nothing: phase `shop`, order ana, bruno, carla, index 1, `option: "rare"`, bruno leaves → order ana, carla, index 1, carla's 15 seconds start at `now`, `option: null`, scores unchanged, no `shopSkipped` event.
- A player who already shopped leaves: index 1, ana leaves → order bruno, carla, index 0, bruno's timer unchanged.
- A player still to shop leaves: index 0, carla leaves → order ana, bruno, index 0, ana's timer unchanged.
- The last shopper leaving starts the round: index 2, carla leaves → the round starts (phase `turn`, `roundNumber` up by one).

## Risks and questions

- **Plan size.** Three steps, within the roadmap's limit of about four, so the clean-up stays in this task.
- **Card Steal's victim leaving.** If the player being robbed leaves during `choosingSteal`, the thief has nothing to take. If `engine-card-choice` refuses a choice from a missing player, the step waits forever. `card-steal` (wave 5) should end the step with the card spent. This task can't see where the victim is stored before `card-steal` decides.
- **Names of players who left.** A round end can say `guessed { by }` for a player who has just left. `ui-round-end` and the round-end moments must show nothing, not crash, when that id is missing.

## Decisions for the owner

- "The player who played it" is the turn player, who played the attack card from their hand. A player who reversed or deflected it never receives it. If the turn player is the one leaving, the card is discarded even if they were also the target of a Reverse. Why: attacks are only played on your own turn, and handing an attack card to a defender who never held it would be strange.
- A returned rare card (Toll) comes back with the rounds it had left. Why: the attack carries the count (`Attack.roundsLeft`), as Capture keeps it.
- If the player who sent or deflected the attack leaves, including an earlier deflector, the attack ends and its card is discarded. Why: owner decision 31; otherwise Toll pays nobody and Reverse has nowhere to go. A leaver who is both the target and an earlier deflector counts as the target, so the card goes back to the player who played it.
- A Cut In in progress ends without its guess when the cutter leaves, and so does a Cut In whose turn player leaves (the turn passes). Why: the guesser or the turn is gone, and the card was already spent.
- Leaving closes any open card details. Why: details may point at the leaver's cards, and the host is in the menu at that moment.
- No one leaves from the lobby (it has `removePlayer`) or the podium (the game is over). Why: screens.md puts leaving under "Corrections during a game".
- A player who leaves on their shop turn produces no `shopSkipped` event. Why: the event would name a player the screens can no longer find.
