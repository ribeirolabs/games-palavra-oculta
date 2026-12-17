# Plan: engine-player-status

## Goal

Nothing changes on screen. A player who leaves is removed from `players` (screens.md), so the engine drops the `status` field and the `playerReturns` action that kept a departed player around. A player who left can only come back by joining.

## Scope

- [screens.md, Corrections during a game](../scope/screens.md#corrections-during-a-game), Player leaves: "they are removed from the game: from the turn order, the scoreboard and the podium … They can only come back as a new player, following the rules for joining."
- [Roadmap, Risks](roadmap.md#risks): type changes run one at a time. This one merges first in wave 4, and `engine-choice-types`, `engine-lobby-names` and `engine-player-leaves` rebase on it.

## Files owned

From the roadmap:

- `src/engine/types.ts`
- `src/engine/round.ts` (the `status` filter)
- the `status` field in `src/engine/actions/lobby.ts`, `src/engine/actions/playerJoins.ts`, `src/engine/actions/createGame.ts` and `src/fixtures/index.ts`
- the `Player` literals in existing tests: `src/engine/actions/endGame.test.ts`, `lobby.test.ts`, `playerJoins.test.ts`, `resolveIncomingCard.test.ts`, `setScreenMode.test.ts`, `createGame.test.ts`, `cardDetails.edge.test.ts`, and `src/engine/expiry.test.ts`, `hand.test.ts`, `winners.test.ts`, `round.test.ts`

## Not included

- No `playerLeaves` handler: `engine-player-leaves` writes it.
- No other type change. The `incomingCard` reason, the card-details kinds and the held-back marker are `engine-choice-types`, which runs after this task.
- No migration of stored games. A game saved in Dexie before this change keeps a stray `status` field, which nothing reads. Only development data has one.

## Steps

### 1. Drop `Player.status` and `playerReturns`

- `src/engine/types.ts`: remove `status: "playing" | "left"` from `Player`, and `| { type: "playerReturns"; player: PlayerId }` from `ActionInput`. `PublicPlayer` is built from `Player` with `Omit`, so it loses the field too.
- `src/engine/round.ts`: `roundOver` checks `state.players.every((p) => p.out)` directly. Keep the comment that a player who leaves is removed from the game, so `players` holds only players still playing.
- Remove the `status: "playing"` line from `addPlayer` (`lobby.ts`), `playerJoins` (`playerJoins.ts`), `buildGame` (`createGame.ts`) and `makePlayer` (`src/fixtures/index.ts`).
- Tests:
  - Remove `status: "playing"` from the `Player` literals in `endGame.test.ts`, `lobby.test.ts` (two places), `playerJoins.test.ts` (two places), `resolveIncomingCard.test.ts`, `setScreenMode.test.ts`, `expiry.test.ts`, `hand.test.ts` and `winners.test.ts`.
  - `createGame.test.ts`, "starts everyone at 0 with no cards": remove `status: "left"` from the overrides. The test still shows every other field is reset.
  - `round.test.ts`: delete "a player who left doesn't keep the round going". A player who left is no longer in `players`, so "one player still in keeps it going" and "every player out ends the round with nobody" already cover the rule.
  - `cardDetails.edge.test.ts`: drop `status: "left"` from carla in `game()`, and delete "a card of a player who left can still be opened". A removed player has no hand to open.

All of this lands in one commit: removing the field breaks every literal that sets it, so no smaller step typechecks.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`, and a search of `src/` for `status: "playing"`, `status: "left"` and `playerReturns` finds nothing.

Commit: `refactor: remove players who leave instead of marking them`.

## State

- `Player`: `status` removed.
- `ActionInput`: `playerReturns` removed. `playerLeaves { player }` stays.
- `PublicPlayer`: loses `status` through `Omit<Player, …>`.

## Tests

No new rule, so no new test. The round-state tests in `src/engine/round.test.ts` still pass:

- Everyone out ends the round: ana, bruno and carla all `out` → `{ kind: "nobody" }`.
- One player still in keeps it going: ana and bruno `out`, carla in → `null`.
- With two players, the last one going out ends the round (existing edge case) → `{ kind: "nobody" }`.

## Risks and questions

- **Order in wave 4.** This task owns `types.ts` alone. `engine-choice-types`, `engine-lobby-names` (same `lobby.ts` and `playerJoins.ts`) and `engine-player-leaves` start after it merges. Other wave-4 engine tasks that write `Player` literals in their tests rebase on it first.
- **Nothing reads `status` outside the engine.** A search of `src/components` and `src/screens` finds no `status` on a player, so no story changes.

## Decisions for the owner

- No new test replaces the two deleted ones ("a player who left doesn't keep the round going", "a card of a player who left can still be opened"). Why: both described a state that can no longer exist, and `engine-player-leaves` tests the round ending when everyone left is out.
