# Plan: card-banned-letter

## Goal

After a miss, a player holding Banned Letter can play it in the same 5 second pause as Second Chance, choose a letter nobody has called yet, and end their turn. Nobody else can call that letter until the banner's next turn would start or the round ends. It has no single target, so no defense stops it, and a miss that puts the player out offers nothing.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Banned Letter: "Played at the end of your turn, after a miss. Choose a letter nobody has called yet. No other player can call it until your next turn would start, or until the round ends. Defense cards can't stop it, because it has no single target. It is offered in the same 5 second pause after a miss as Second Chance. A player holding both chooses one … It can't be played after a miss that puts the player out."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): "Banned Letter at the end of the turn."
- Owner decisions 19 (a removed letter can't be banned), 23 and 36 in [owner-decisions.md](owner-decisions.md).

## Files owned

From the roadmap: `src/engine/cards/banned-letter.ts`. Under the "Tests and stories" rule, also `src/engine/cards/banned-letter.test.ts`.

## Not included

- No pause or decline: `offerAfterMiss` and `declineAfterMiss` (engine-after-miss-window). `playCard` closes the pause and opens `choosingLetter`; `chooseLetter` (`src/engine/actions/chooseCard.ts`) calls `play` with the letter and keeps the choice open when `play` refuses.
- No refusing the banned letter: `callable` in `src/engine/actions/callLetter.ts` already refuses a letter in `round.banned` by someone else, and the view already marks it `banned`.
- No clean-up for a banner who leaves: `playerLeaves` drops their bans.
- No new round reset: `newRound` already starts with `banned: []`.
- No event: `GameEvent` has no ban kind, and the alphabet shows the ban.
- No screen: `wire-card-letter`, `wire-after-miss`.

## Steps

### 1. The Banned Letter card

`src/engine/cards/banned-letter.ts` default-exports a `CardDefinition`: `id: "banned-letter"`, `type: "attack"`, `timing: "afterMiss"`, `needs: "letter"`. A local `free(round, letter)`: not in `round.called`, `round.removed` or `round.banned`.

- `canPlay(state)`: there is a round and at least one letter A to Z is `free`. `offerAfterMiss` asks this at the miss, when the missed letter is already in `called`.
- `play(state, { player }, meta, choice)`: return `state` (refused, the choice stays open) unless `choice` is a `letter` and it is `free`. Otherwise add `{ letter, by: player }` to `round.banned`, then `passTheTurn(next, meta.now)` (`src/engine/turn.ts`): the turn ends, the streak resets and the next player starts. `chooseCard` has already set phase `turn`.
- `turnStart(state, player)`: drop the bans of every player whose seat the turn has just come round to: the seats after `state.turn.player` up to and including `player`, in `players` order (`findTurn` runs before `startTurnFrom` replaces `turn`). That includes out players, whom `findTurn` passes over without hooks, so a banner who is out loses the ban when their seat comes round. When `state.turn` is `null` or its player is gone (a leaver), only `player`'s own bans. `skip: false`. Return the same state object when nothing changes. `findTurn` runs every hook before it checks `skip`, so a ban also lifts when a Block takes that turn: the turn "would start".

`banned-letter.test.ts` mocks `./index` so `getCard` and `allCards` return only the real Banned Letter plus fakes: `second-chance` (`timing: "afterMiss"`, `needs: "nothing"`) and, where a test asks, a `block` whose `turnStart` skips ana. Actions run through the real `reduce`.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: add the Banned Letter card`.

## State

No type changes. Uses `RoundState.banned` (`BannedLetter { letter, by }`), the `afterMiss` and `choosingLetter` phases and the `turnStart` hook.

## Tests

`makeState()` on "pão de queijo", ana to play holding `banned-letter`, turn timer started at 0. Z and K are not in the word; B is not called. Actions use `now: 10000`, `seed: 1`. `passTurn` is only accepted at the turn timer's zero, so one helper passes: `pass = (s) => reduce(s, { type: "passTurn", now: s.turnTimer?.endsAt ?? now, seed: 1 })`.

- Banned Letter is registered: `type: "attack"`, `timing: "afterMiss"`, `needs: "letter"`.
- It is offered after a wrong letter: `callLetter Z` → phase `afterMiss { cards: ["banned-letter"], missed: "Z" }`.
- It is offered after a wrong guess with guesses left: `judgeGuess false`, ana `wrongGuesses: 0` → phase `afterMiss`.
- Banning a letter ends the turn: play, then `chooseLetter B` → `round.banned` `[{ letter: "B", by: "ana" }]`, bruno's turn, ana's streak 0, the card gone from her hand, `afterMiss` reason gone.
- Other players can't call it: on bruno's turn `callLetter B` → same state.
- Defense cards can't stop it: bruno holds a face-down `shield` → after the ban, phase `turn`, no `reaction` reason, `countdown` `null`, bruno's shield still face down.
- The ban ends when your next turn starts: `pass` (bruno) → carla's turn, still banned; `pass` → ana's turn, `round.banned` `[]`, `callLetter B` accepted.
- The ban ends when your turn would start, even if a card takes it: fake `block` skips ana → after carla passes, bruno's turn, `round.banned` `[]`.
- The ban ends when your seat comes round even if you are out: after the ban, ana is set `out` (a missed Cut In); `pass` (bruno) → carla's turn, still banned; `pass` → ana is passed over, bruno's turn, `round.banned` `[]`.
- A seat not yet reached keeps its ban: carla banned Q and is out; ana passes to bruno → Q still banned.
- The ban ends with the round: `newRound` on the banned state → `round.banned` `[]`.
- Only bans of the seats reached lift: carla's ban on Q and ana's on B, carla passes to ana → only Q by carla remains.
- An already-called letter is refused and the choice stays open: `chooseLetter Z` → same state, phase `choosingLetter`.
- A removed letter is refused: `round.removed: ["K"]`, `chooseLetter K` → same state.
- A letter someone else banned is refused: `round.banned: [{ letter: "Q", by: "carla" }]`, `chooseLetter Q` → same state.
- It is refused after a miss that puts the player out: ana `wrongGuesses: 1`, `judgeGuess false` → no pause, ana `out`, bruno's turn, card still in her hand.
- It isn't offered when no letter is left to ban: every letter in `called`, `removed` or `banned` → `canPlay` false.
- Holding both, the player picks one: ana holds `banned-letter` and the fake `second-chance` → the pause offers both; ban B → bruno's turn, `second-chance` still in ana's hand.
- It can't be played on a normal turn: phase `turn`, `playCard banned-letter` → same state.

## Risks and questions

- **The turn timer during the letter choice.** `playCard` closes the pause before the letter is picked, so the turn timer runs again while the host chooses. At zero nothing happens by itself.
- **`peekNextPlayer` runs `turnStart`.** It throws the changes away, so the "next player" label never lifts a ban.

## Decisions for the owner

- Chosen: the ban lifts when the banner's seat comes round, even if they are out by then (a missed Cut In). Why: "until your next turn would start"; their turn would start at their seat. The hook lifts bans for every seat the turn passes, since `findTurn` runs no hook for out players.
- The turn timer runs while the letter is chosen, as while a target is picked (owner decision 41). Why: the pause after the miss ends when the card is played. (default)
- No event for a ban; the alphabet shows it. Why: no animation in the design asks for one. (default)
