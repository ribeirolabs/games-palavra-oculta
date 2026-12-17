# Plan: foundation

## Goal

Nobody playing will notice anything. Every later task gets one place to read the game's shapes (state, actions, cards, timers, views, translations) and its tunable numbers, so tasks can run in parallel against shared types instead of each other's code.

## Scope

- [technical.md](../scope/technical.md): game engine, cards, timers, storage, languages
- [rules.md](../scope/rules.md), [cards.md](../scope/cards.md), [getting-cards.md](../scope/getting-cards.md), [screens.md](../scope/screens.md): the fields the types need
- [README.md](../scope/README.md#changing-the-scope): "Values marked 'Proposed' are starting points to tune in playtesting, so keep them in one place in the code and easy to change."
- [Roadmap](roadmap.md): the "File structure" table lists every shape this task promises

## Files owned

From the roadmap: `src/engine/types.ts`, `src/engine/config.ts`, and a `.gitkeep` in each empty folder. Under the roadmap's "Tests and stories" rule, this task also owns `src/engine/config.test.ts` and `src/engine/types.test.ts`.

The task touches no other file. `vite.config.ts` already has `passWithNoTests: true`, and `tsconfig.app.json` already includes `src` with `vite/client` types.

## Not included

- No runtime code besides the `config` constants: no `reduce`, registries, helpers, masking, timers or placeholders. Those are `scaffold-engine`, `scaffold-app` and the `engine-*` tasks.
- No `MomentProps`. It needs React types and belongs to `scaffold-app` (`src/screens/moment.ts`).
- No default lobby settings the scope doesn't state, such as the default turn time or game end mode. `engine-lobby` takes those from the design.
- No translation text or `t()` function, only the `Messages` type.
- No answer to any open question. Where a type touches one, it stays neutral (see "Gaps and how the types stay neutral").

## Steps

### 1. Folder layout and config

- Add a `.gitkeep` to each folder later tasks fill:
  - `src/engine/actions/`, `src/engine/cards/`, `src/engine/getting/`
  - `src/components/`, `src/animations/`, `src/fixtures/`, `src/hooks/`
  - `src/i18n/pt-BR/`, `src/storage/`, `src/theme/`, `src/tv/`, `src/words/`
  - `src/screens/startup/`, `src/screens/lobby/`
  - `src/screens/single/moments/`, `src/screens/admin/moments/`, `src/screens/tv/moments/`

  Git doesn't track empty folders, so the `.gitkeep` keeps them. Later tasks leave it in place: it is harmless, `import.meta.glob('./moments/*.tsx')` doesn't match it, and leaving it avoids changing a file this task owns.

- Write `src/engine/config.ts`: one exported `config` object `as const`. Every value has a short comment with its label:
  - **Proposed**: a value the scope marks "Proposed", to tune in playtesting.
  - **Scope**: a value the scope states.
  - **Pending G<n>**: a placeholder for an open question, which tasks must not build rules on until it is answered.
- Write `src/engine/config.test.ts` (see Tests).
- Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 2. Core state types

- Write the first half of `src/engine/types.ts`: ids, cards, players, round, turn, settings, timers, effects, phases, events and `GameState` (see State). It uses only `export type` and `export interface`, because `verbatimModuleSyntax` is on.
- Check: `pnpm typecheck && pnpm lint`.

### 3. Actions, handlers, views and translations

- Add `ActionInput`, `ActionMeta`, `Action`, `ActionHandlers`, `PublicView`, `HostView`, `Messages` and `MessageKey` to `src/engine/types.ts`.
- Write `src/engine/types.test.ts` with Vitest's built-in `expectTypeOf`, which needs no new dependency.
- Check: all four commands pass. `pnpm dev` and `pnpm storybook` still start, because no imported file changed.

## State

All of these live in `src/engine/types.ts`. Field lists are the contract. Names can be adjusted in review, and after that a change is its own small task.

### Ids and cards

- `PlayerId = string`.
- `Letter`: `'A'` to `'Z'`.
- `CardId`: the 18 cards as kebab-case ids, matching the file names the roadmap uses: `block`, `toll`, `banned-letter`, `pressure`, `card-steal`, `curse`, `cut-in`, `shield`, `reverse`, `deflect`, `capture`, `double`, `x-ray`, `second-chance`, `extra-life`, `all-or-nothing`, `remove-1-letter`, `remove-3-letters`.
- `DefenseCardId`: `shield`, `reverse`, `deflect`, `capture`. This set is fixed by cards.md.
- `CardType`: `attack`, `reaction`, `advantage`. These are the types in cards.md.
- `Rarity`: `common`, `uncommon`, `rare`. Which card has which rarity is in `config`, because the split is Proposed.
- `HeldCard`: `{ card: CardId; faceUp: boolean; roundsLeft: number | null }`. `roundsLeft` is `null` for cards that aren't rare.
- `CardTiming`: `turn` (before a letter or guess), `afterMiss` (Second Chance, Banned Letter), `defense`, `outOfTurn` (Cut In).
- `CardNeeds`: `nothing`, `target`, `position`, `letter`, `steal`. This decides which choosing step opens after `playCard`.
- `CardChoice`: one of these, by kind:
  - `{ kind: 'target'; target: PlayerId }`
  - `{ kind: 'position'; position: number }`
  - `{ kind: 'letter'; letter: Letter }`
  - `{ kind: 'steal'; from: PlayerId; card: CardId }`
- `CardPlay`: `{ player: PlayerId; card: CardId }`.
- `CardDefinition`:
  - `id: CardId`, `type: CardType`, `timing: CardTiming`, `needs: CardNeeds`
  - `canPlay(state, player): boolean`
  - `play(state, play, choice?): GameState`
  - optional hooks that the turn logic calls:
    - `canTarget(state, from, target)`
    - `turnStart(state, player)`
    - `turnSeconds(state, player)`
    - `scoreLetter(state, player, points)`
    - `scoreGuess(state, player, points)`
    - `afterGuessScored(state, guesser, points)`
    - `guessMissed(state, player)`
    - `maxWrongGuesses(state, player, base)`
    - `roundEnd(state)`

  The card has no rarity and no expiry field, because cards.md says rare expiry is "one rule for the whole level, not a setting on each card".

- `ActiveEffect`: `{ id: number; card: CardId; from: PlayerId; on: PlayerId; sinceRound: number; spent: boolean }`. This covers Block, Curse, Double, Toll, Pressure, Extra Life and All or Nothing. `spent` lets a card keep a marker after it applies, such as Block's "just lost a turn".
- `PendingCard`: `{ id: number; player: PlayerId; card: CardId; source: CardSource }`. `CardSource` is one of `start`, `streak`, `prize`, `lastPlace`, `shop`, `capture`, `steal`.
- `ShopOption`: `defense`, `common`, `uncommon`, `rare`.

### Players, settings and round

- `AvatarId`: the 8 animals in design `lobby`: `cat`, `bear`, `rabbit`, `fox`, `owl`, `fish`, `mouse`, `frog`.
- `Player`:
  - `id`, `name`, `avatar: AvatarId`, `score`, `hand: HeldCard[]`
  - `status: 'playing' | 'left'`
  - `joinedRound: number` (when they joined, for the last-place card)
  - `streak: number` and `streakFrozen: boolean` (a carried streak, frozen until its owner's first turn)
  - `roundPoints` (points this round, for All or Nothing and the panel's "points this time")
  - `wrongGuesses`, `wrongLetters`, `out: boolean`
- `GameEndMode`: `{ kind: 'rounds'; rounds }`, `{ kind: 'points'; target }` or `{ kind: 'endless' }`.
- `ScreenMode`: `single` or `split`.
- `Settings`:
  - `gameEnd`, `turnSeconds`, `screenMode`
  - `maxWrongGuesses`
  - `maxWrongLetters: number | null` (`null` means no limit)
  - `hints: boolean`, `shop: boolean`
  - `streakLength`, `shopPrices: Record<ShopOption, number>`
  - `hiddenLimit: number`, a fraction of the letters that must stay hidden
- `RoundEnd`: `{ kind: 'guessed'; by: PlayerId }`, `{ kind: 'completed' }` or `{ kind: 'nobody' }`.
- `RevealSource`: `letter`, `x-ray` or `guess`.
- `Reveal`: `{ player: PlayerId; positions: number[]; source: RevealSource }`. This is what getting receives, and `getting-prize` tests a sample with source `x-ray`.
- `BannedLetter`: `{ letter: Letter; by: PlayerId }`.
- `RoundState`:
  - `number`, `word`, `category`
  - `prizePosition: number | null`, `prizeLost: boolean`
  - `revealed: number[]`, `called: Letter[]`, `removed: Letter[]`, `banned: BannedLetter[]`
  - `startingPlayer: PlayerId`
- `TurnState`: `{ player: PlayerId; lettersCalled: number; guesses: number; cardsPlayed: number }`.
- `LetterState`: `unused`, `correct`, `wrong`, `banned`, `removed`.

### Timers and pauses

- `TimerKind`: `turn`, `reaction`, `afterMiss`, `shop`.
- `Timer`:
  - `{ id: string; kind: TimerKind; owner: PlayerId | null; durationMs: number; endsAt: number | null; remainingMs: number; onExpire?: ActionInput }`
  - `endsAt` is `null` while paused, and `remainingMs` keeps the time left.
  - `owner` is the room technical.md asks for: "remaining time can be stored per player".
  - `onExpire` is an `ActionInput`, so `timerExpired` adds fresh `now` and `seed`. The turn timer has none.
- `PauseReason`: `manual`, `menu`, `peek`, `cardDetails`, `reaction`, `afterMiss`.

### Phases and events

`Phase` is one of these, by `kind`:

| Kind                     | Fields                                                         |
| ------------------------ | -------------------------------------------------------------- |
| `lobby`                  | none                                                           |
| `turn`                   | none                                                           |
| `choosingTarget`         | `play: CardPlay`                                               |
| `choosingPosition`       | `play: CardPlay`                                               |
| `choosingLetter`         | `play: CardPlay`                                               |
| `choosingSteal`          | `play: CardPlay`                                               |
| `reaction`               | `attack: Attack`                                               |
| `choosingRedirectTarget` | `attack: Attack`                                               |
| `afterMiss`              | `player: PlayerId; cards: CardId[]`                            |
| `cutInGuess`             | `player: PlayerId`                                             |
| `roundEnd`               | `end: RoundEnd`                                                |
| `shop`                   | `order: PlayerId[]; index: number; option: ShopOption or null` |
| `podium`                 | `winners: PlayerId[]`                                          |

- `Attack`: `{ card: CardId; from: PlayerId; target: PlayerId; chain: ChainLink[] }`.
- `ChainLink`: `{ by: PlayerId; defense: DefenseCardId; to: PlayerId }`. With it, Reverse after Deflect can find the deflector.
- `CardDetails`: `{ owner: PlayerId; index: number }`.
- `GameEvent`: `{ id: number }` plus one of these, by `kind`:
  - `letterRevealed` (with `prize: boolean`), `letterMissed`
  - `cardEarned` (with `fullHand`)
  - `attackHit`, `attackDefended` (Shield or Capture), `attackRedirected` (Reverse or Deflect)
  - `roundEnded`, `podium`
  - `shopBought`, `shopSkipped`

  The ids increase, so an animation replays only on a new event.

### Game state

`GameState`:

- `phase`, `settings`, `players: Player[]` (in turn order)
- `round: RoundState | null`, `roundNumber`, `turn: TurnState | null`
- `effects: ActiveEffect[]`, `pendingCards: PendingCard[]`, `cardDetails: CardDetails | null`
- `turnTimer: Timer | null`, `countdown: Timer | null`, `pauseReasons: PauseReason[]`
- `lastEvent: GameEvent | null`
- `lastAction: ActionInput | null`, which `reduce` (scaffold-engine) sets on every action except `undo`
- `nextId` (deterministic ids for timers, events and effects)

When no game record exists, the app shows the startup screen. That is why `Phase` has no startup kind.

### Actions

`ActionInput` is what screens dispatch. Each line below is one member of the union, as its `type` and payload:

- **Lobby:** `openLobby`, `addPlayer { name, avatar }`, `removePlayer { player }`, `movePlayer { player, toIndex }`, `renamePlayer { player, name }`, `setAvatar { player, avatar }`, `updateSettings { settings: Partial<Settings> }`, `createGame`
- **Rounds:** `startRound`, `nextRound`, `endGame`, `playAgain`, `backToLobby`
- **Turn:** `callLetter { letter }`, `guessWord { guess, by? }` (typed, single mode), `judgeGuess { correct, by? }` (host-marked, split mode), `passTurn`, `setPause { reason, paused }`, `timerExpired { timerId }`
- **Cards:** `playCard { player, card }`, `chooseTarget { target }`, `choosePosition { position }`, `chooseLetter { letter }`, `chooseSteal { from, card }`, `playDefense { card }`, `letAttackThrough`, `chooseRedirectTarget { target }`, `declineAfterMiss`, `resolveIncomingCard { pending, discard: CardId or 'new' }`, `openCardDetails { owner, index }`, `closeCardDetails`
- **Shop:** `shopChoose { option }`, `shopBuy { discard? }`, `shopSkip`
- **Corrections:** `playerLeaves { player }`, `playerReturns { player }`, `playerJoins { name, avatar }`, `setScreenMode { mode }`, `undo`

`ActionMeta` is `{ now: number; seed: number }`. `Action = ActionInput & ActionMeta`, so time and randomness arrive as arguments in every action. The storage dispatch adds them, and the engine never calls `Date.now()` or `Math.random()`. `undo` is in the union so `useGame` can catch it, and `reduce` returns the state unchanged for it.

`ActionHandlers` gives each `Action['type']` an optional `(state: GameState, action: Extract<Action, { type: K }>) => GameState`. Each `src/engine/actions/*.ts` default-exports one partial map.

### Views

- `PublicView`, for the TV:
  - players with `hand: PublicCard[]`, where a face-down card is `{ faceDown: true }` with no id
  - `tiles` (a hidden letter is `null`; spaces and hyphens are shown)
  - `category`, which is `null` when hints are off
  - `prizePosition`, `letters: Record<Letter, LetterState>` and `streak` (`null` with the shop on)
  - the phase, pending cards, card details and `lastEvent`, with face-down defenses masked
  - timers, `pauseReasons`, and `lastActionType`: the type only, never the payload, so a typed wrong guess can't leak
- `HostView = PublicView & { word: string }`, for the admin and single screen. The single screen shows the word only in the peek moment. Face-down defenses stay masked here too, because the host must not know them either.

### Translations

- `Messages`: an interface with one property per translation file, named after its task id. Its value is that file's object of strings. Each `src/i18n/pt-BR/<task-id>.ts` adds its property with `declare module` and exports an object that `satisfies Messages['<task-id>']`.
  - The base interface is empty, so it gets one `eslint-disable-next-line @typescript-eslint/no-empty-object-type` comment with the reason.
- `MessageKey`: `'<file>.<key>'` for every file and key in `Messages`. `t()` (scaffold-app) takes it. Keys stay typed even though the files load with `import.meta.glob`, because the types come from the merged interface, not from the glob.

### Config values

| Key                                   | Value                                                                                                                                                                                                                   | Label                                                                    |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `handSize`                            | 3                                                                                                                                                                                                                       | Scope (cards.md)                                                         |
| `rarity`                              | Common: Remove 1 Letter, Second Chance, Shield, Deflect, Pressure, Banned Letter. Uncommon: Block, Double, X-Ray, Extra Life, Reverse, Capture, Curse, Card Steal. Rare: Cut In, All or Nothing, Toll, Remove 3 Letters | Proposed (cards.md)                                                      |
| `rareExpiryRounds`                    | 3                                                                                                                                                                                                                       | Scope (cards.md)                                                         |
| `startingHand`                        | 2, or 1 with the shop                                                                                                                                                                                                   | Scope (getting-cards.md)                                                 |
| `streakLength`                        | default 3, max 5                                                                                                                                                                                                        | Scope (getting-cards.md)                                                 |
| `streakRareChance`                    | 1/3                                                                                                                                                                                                                     | Proposed                                                                 |
| `prizeOdds`                           | common 0.6, uncommon 0.3, rare 0.1                                                                                                                                                                                      | Proposed                                                                 |
| `lastPlaceRareChance`                 | 1/10                                                                                                                                                                                                                    | Proposed                                                                 |
| `lastPlaceFromRound`, `shopFromRound` | 2                                                                                                                                                                                                                       | Scope                                                                    |
| `shopSeconds`                         | 15                                                                                                                                                                                                                      | Scope                                                                    |
| `shopPrices`                          | defense 2, common 2, uncommon 4, rare 7                                                                                                                                                                                 | Scope                                                                    |
| `hiddenLimit`                         | 0.5                                                                                                                                                                                                                     | Scope (v1 uses half; Q3 is playtesting, G17 decides the choices offered) |
| `timerWarningSeconds`                 | 15                                                                                                                                                                                                                      | Scope (technical.md)                                                     |
| `pressureSeconds`                     | 5                                                                                                                                                                                                                       | Scope (cards.md)                                                         |
| `defenseCountdownSeconds`             | range 3 to 5                                                                                                                                                                                                            | Pending G1                                                               |
| `afterMissSeconds`                    | range 3 to 5                                                                                                                                                                                                            | Pending G1                                                               |
| `minPlayers`                          | 2                                                                                                                                                                                                                       | Pending G4                                                               |
| `maxPlayers`                          | 8                                                                                                                                                                                                                       | Pending G4 (only the design shows it)                                    |

## Gaps and how the types stay neutral

| Gap      | How the types stay neutral                                                                                                                                                               |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G1       | `config` holds the scope's range, not a value. `Timer.onExpire` is optional, so the after-miss timer can decline at zero or not.                                                         |
| G2       | `Player.status` and `joinedRound` carry no rule about when a player may return or what they get.                                                                                         |
| G4       | `minPlayers` and `maxPlayers` are marked pending. `AvatarId` lists the design's 8 animals and says nothing about uniqueness.                                                             |
| G6, G15  | Pressure, Block and Double are `ActiveEffect`s with `on` and `sinceRound` and no expiry rule. Redirecting an attack changes its target, and each card decides what happens at round end. |
| G7       | `TurnState` counts letters, guesses and cards played, so either answer fits without a type change.                                                                                       |
| G8       | `Player.out` and the optional `canTarget` hook. The out-player rule lives in `engine-choose-target`.                                                                                     |
| G9       | `HeldCard.roundsLeft` is a plain counter. When it starts counting down is `engine-expiry`'s rule.                                                                                        |
| G11, G12 | The `afterMiss` phase holds a list of offered cards, so one card or both fit.                                                                                                            |
| G13      | No type assumes anything about a player leaving mid-step.                                                                                                                                |
| G14      | The scoring hooks are optional. Whether X-Ray goes through them is `card-x-ray`'s rule.                                                                                                  |
| G16      | `CardSource` includes `capture` and `steal`, so either can go through the full-hand choice.                                                                                              |
| G17, Q3  | `Settings.hiddenLimit` is any fraction. Which values the lobby offers is `ui-lobby-more-options`'s question.                                                                             |
| D1       | `LetterState` includes `removed`. Its look is a design question.                                                                                                                         |
| Q1       | `undo` and `lastAction` are enough for either undo behavior. Only the button waits.                                                                                                      |

## Tests

These cover config and types. There are no rules yet.

- `config.test.ts`: the rarity split puts every `CardId` in exactly one level, with 6 common, 8 uncommon and 4 rare.
- `config.test.ts`: the defense cards are Shield and Deflect (common) and Reverse and Capture (uncommon), so the shop's defense option "follows rarity".
- `config.test.ts`: the prize odds add up to 1.
- `config.test.ts`: the default streak length (3) is within the maximum (5).
- `types.test.ts`: `ActionHandlers['callLetter']` receives an action with `letter: Letter`, `now` and `seed`, checked with `expectTypeOf`.
- `types.test.ts`: `Extract<Action, { type: 'undo' }>` has no payload besides `now` and `seed`.
- `types.test.ts`: `PublicView` has no `word` key, and `HostView` has `word: string`.
- `types.test.ts`: a face-down `PublicCard` has no `card` id.

## Stories

None. This task has no component.

## Risks and questions

- **Size.** `types.ts` has several hundred lines, longer than a 15-minute review. It is the shape every task waits on, so it should be reviewed slowly rather than split. Steps 2 and 3 can go to review as separate commits.
- **Hooks list.** `CardDefinition`'s hooks come from the cards the scope lists. A card task that needs another hook gets a small type-change task in order, as the roadmap says.
- **Views must mask events too.** `GameEvent` and `PendingCard` carry real card ids in the engine state. `engine-public-view` has to mask face-down defenses in them as well, not only in hands. The `PublicView` types make that visible because they use `PublicCard`.
- **Avatar set.** The 8 animals come from design `lobby` (gato, urso, coelho, raposa, coruja, peixe, rato, sapo). If the design adds more, `AvatarId` needs a type change.
- **Open questions referenced, not answered:** Q1, Q3, G1, G2, G4, G6 to G17 and D1, as in the table above. None blocks this plan: each gap stays out of the types or is marked pending in `config`.
