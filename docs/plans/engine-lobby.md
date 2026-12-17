# Plan: engine-lobby

## Goal

When the host leaves the startup screen, the lobby opens empty with the default settings: 10 rounds, 60 seconds per turn, the TV setup and the shop off. The host can add up to 8 players, remove, reorder and rename them, and change any setting, and the game knows when there are enough players to start.

## Scope

- [screens.md, Screens](../scope/screens.md#screens): Lobby ("add 2 to 8 players …" and "A new game starts with 10 rounds, 60 seconds per turn, the TV setup and the shop off"), Lobby layout (players in turn order), More options (streak length, shop prices, hidden-word limit).
- [rules.md, Words and hints](../scope/rules.md#words-and-hints): hints "on by default".
- [rules.md, Turns](../scope/rules.md#turns): wrong word guesses "for example 2", wrong letters "The default is no limit".
- [getting-cards.md, Earning cards](../scope/getting-cards.md#earning-cards): streak of 3, "from 3 up to 5". [Card shop](../scope/getting-cards.md#card-shop): prices.
- Design `lobby` for the wrong-guess default (2), which the owner confirmed along with the defaults above.

## Files owned

From the roadmap: `src/engine/actions/lobby.ts`. Under the roadmap's "Tests and stories" rule, also `src/engine/actions/lobby.test.ts`.

## Not included

- `createGame` and its refusal below 2 players: `engine-create-game` owns `A/createGame.ts` and imports `canStartGame` from here (roadmap edge `engine-lobby → engine-create-game`).
- Writing the first record: `storage-game-record` seeds it with `newLobby()` (roadmap edge `engine-lobby → storage-game-record`).
- Default player names ("Jogador 1") and what happens to a blank name at start: `screen-lobby`.
- Checking names: no trimming, no duplicate or empty-name refusal. The scope says nothing about it.
- Bounds for turn time, game end, wrong guesses, wrong letters and prices. The lobby's steppers and option buttons (`ui-lobby-settings`, `ui-lobby-more-options`) decide which values can be picked. The engine checks only the streak's 3 to 5.
- Which hidden-word values the host can pick (G17). `hiddenLimit` keeps `config.hiddenLimit`.
- The TV connection status in the Tela row (`tv-connection`). Avatars: there are none.

## Steps

### 1. The empty lobby

- In `src/engine/actions/lobby.ts`:
  - `export const defaultSettings: Settings` with the values in State.
  - `export function newLobby(): GameState`: phase `lobby`, `defaultSettings`, no players, `round: null`, `roundNumber: 0`, `turn: null`, empty `effects`, `pendingCards`, `pauseReasons` and `events`, `cardDetails`, `turnTimer`, `countdown` and `lastAction` all `null`, `nextId: 1`.
  - `export function canStartGame(state: GameState): boolean`: phase is `lobby` and `players.length >= config.minPlayers`.
  - The default export, `ActionHandlers`, has no `openLobby` handler: `reduce` returns the state unchanged for it in every phase. In the lobby there's nothing to open, and elsewhere it must not wipe a game. Opening the lobby from the startup screen is storage writing `newLobby()` when there is no record.
- Tests for the defaults, `openLobby` and `canStartGame`.
- Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 2. Players

- Add `addPlayer`, `removePlayer`, `movePlayer` and `renamePlayer` to the handler map. Each returns the state unchanged outside the lobby phase, and for an unknown player id.
  - `addPlayer { name }`: refused at `config.maxPlayers`. Appends a player with id `` `p${state.nextId}` `` and increments `nextId`. Fields are in State.
  - `removePlayer { player }`: removes them. The list may drop below 2 or to 0 (the design's "0 de 8").
  - `movePlayer { player, toIndex }`: takes the player out and puts them back at `toIndex`, the final position. Refused when `toIndex` is outside `0..players.length - 1`.
  - `renamePlayer { player, name }`: stores the name exactly as typed. The input dispatches while typing, so trimming here would eat the space in "Ana Paula".
- Tests for each.
- Check: the four commands.

### 3. Settings

- Add `updateSettings { settings }`: refused outside the lobby phase. Merges `settings` into `state.settings` one level deep, so `gameEnd` and `shopPrices` are replaced whole (the screen sends the full object). Refused when the result has a `streakLength` outside 3 to 5 (getting-cards.md): a local `minStreakLength = 3` up to `config.streakLength.max`. `config.ts` has no `min` and this task doesn't own it; that the default is also 3 is a coincidence, not the bound.
- Tests for it.
- Check: the four commands.

## State

No type changes. Everything below uses `src/engine/types.ts` and `src/engine/config.ts` as merged.

New exports from `src/engine/actions/lobby.ts`: `defaultSettings`, `newLobby()`, `canStartGame(state)` and the default `ActionHandlers` map with `addPlayer`, `removePlayer`, `movePlayer`, `renamePlayer` and `updateSettings`.

### Default settings

- `gameEnd: { kind: 'rounds', rounds: 10 }`, `turnSeconds: 60`, `screenMode: 'split'`, `shop: false`: screens.md (lobby), "A new game starts with …".
- `maxWrongGuesses: 2`: rules.md (turns), "for example 2", and design `lobby` (confirmed by the owner).
- `maxWrongLetters: null`: rules.md (turns), "The default is no limit".
- `hints: true`: rules.md (words and hints), "It is on by default".
- `streakLength: config.streakLength.default` (3): getting-cards.md (streak).
- `shopPrices: config.shopPrices` (2, 2, 4 and 7): getting-cards.md (prices).
- `hiddenLimit: config.hiddenLimit` (0.5): open-questions.md, "Version 1 uses half".

### A player added in the lobby

`{ id: 'p<nextId>', name, score: 0, hand: [], status: 'playing', joinedRound: 0, streak: 0, streakFrozen: false, roundPoints: 0, wrongGuesses: 0, wrongLetters: 0, out: false }`.

`joinedRound` is `state.roundNumber` at the moment the player is added, which is 0 in the lobby. `engine-player-joins` uses the same meaning, so `getting-last-place` gets one rule: a player counts for last place at the start of round R when R ≥ `joinedRound` + 2.

## Tests

In `src/engine/actions/lobby.test.ts`, each named after its rule. Actions carry `now: 0, seed: 0`. Handlers run through `reduceWith` with this file's map.

- A new game has the default settings: `newLobby().settings` equals the list above (10 rounds, 60 s, split, shop off, 2 wrong guesses, no wrong-letter limit, hints on, streak 3, config prices and hidden limit).
- The lobby opens empty: `newLobby()` has phase `lobby`, no players, `roundNumber` 0, no round, turn, timers or pause reasons, and `nextId` 1.
- Opening the lobby again keeps its players: a lobby with 3 players, `openLobby` → the same object.
- Opening the lobby never wipes a game: phase `turn` with 3 players, `openLobby` → the same object.
- A new player starts with no score and no cards: add "Bia" to an empty lobby → one player with the fields above, id `p1`, `nextId` 2.
- Players keep the order they were added: add Bia, Leo, Nina → that order, ids all different.
- A lobby holds at most 8 players: 8 players, add one → unchanged.
- Players are added only in the lobby: phase `roundEnd`, add → unchanged (joining mid-game is `playerJoins`).
- A removed player leaves the turn order: remove Leo from Bia, Leo, Nina → Bia, Nina.
- The lobby may drop to no players: 1 player, remove them → 0.
- An unknown player can't be removed, moved or renamed → unchanged.
- A moved player lands at the chosen position: Bia to index 2 of Bia, Leo, Nina → Leo, Nina, Bia. Nina to index 0 → Nina, Bia, Leo.
- A player can't move outside the list: index -1 or 3 with 3 players → unchanged.
- Names are kept as typed: rename Leo to "Ana " → "Ana ", untrimmed. Others unchanged.
- A setting change touches only that setting: `{ shop: true }` → only `shop` changes, and `streakLength` stays 3 (the lobby keeps both, More options shows one).
- A game end setting is replaced whole: `{ gameEnd: { kind: 'points', target: 50 } }`, then `{ gameEnd: { kind: 'endless' } }` → each replaces the last.
- The wrong-letter limit can go back to none: `{ maxWrongLetters: 5 }`, then `{ maxWrongLetters: null }` → null.
- A streak is 3 to 5 long: `{ streakLength: 3 }` and `{ streakLength: 5 }` accepted, `{ streakLength: 2 }` and `{ streakLength: 6 }` → unchanged.
- Settings change only in the lobby: phase `turn` → unchanged (mid-game mode changes are `setScreenMode`).
- A game needs 2 players: `canStartGame` is false with 0 and 1 players, true with 2 and 8, false in phase `turn` with 4.

There are no card interactions: nobody holds a card in the lobby.

## Stories

None. This task has no component.

## Risks and questions

- **Seeding the first record.** `openLobby` changes nothing and storage skips a write when `reduce` returns the same object, so `storage-game-record` must write `newLobby()` itself when there is no record. Its plan says how.
- **Points target when switching modes.** The design shows only "10 Rodadas", so the target score offered when the host picks Pontos isn't in the design. That is for `ui-lobby-settings` or `screen-lobby`, not the engine.
- **Split by default before wave 6.** Split mode can stop at moments that have no split-mode screen yet, so until then a host switches to "Uma tela" in the lobby (roadmap risks).
