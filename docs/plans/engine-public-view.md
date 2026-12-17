# Plan: engine-public-view

## Goal

The TV shows the game without ever giving it away: hidden letters stay blank, a face-down card shows only its back, and a typed wrong guess never reaches the screen. The admin gets the word, which cards can be played now and who can be targeted, and the single screen gets the word only while the host holds "see the word". No component has to run a rule to draw itself.

## Scope

- [AGENTS.md, Rules](../../AGENTS.md#rules): "The TV never leaks. It must not show the hidden word or which defense a face-down card is, and neither may the admin panel for the defense."
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): dealt face down, "nobody knows which one a player has, including the player"; "Host: the admin panel also shows it face down"; "If not used: the card … remains face up from then on".
- [technical.md](../scope/technical.md): Footer on the TV (A to Z, green if in the word, red if not, a banned letter dark, rare cards show rounds left).
- [getting-cards.md, Card shop](../scope/getting-cards.md#card-shop): "Streaks: they are off, and the streak counter is hidden on the TV."
- [screens.md](../scope/screens.md): single screen "Current word: Hidden, with a button to show it"; split "Visible in the admin view only". [rules.md, Words and hints](../scope/rules.md#words-and-hints): the hints option; [Round end](../scope/rules.md#round-end): "the word is revealed".

## Files owned

From the roadmap: `src/engine/view.ts`. Under the "Tests and stories" rule, also `src/engine/view.test.ts`.

Merge note: three wave-3 tasks merge first. `engine-card-play-meta` adds `PublicView.wordValue` (step 1 fills it; this task never edits `types.ts`). `engine-play-card` exports `canPlayCard` (step 2). `engine-turn-order` exports `peekNextPlayer` (step 3). Rebase on each before the step that needs it.

## Not included

- No screen calls these yet. `screen-single`, `screen-admin` and `screen-tv` (wave 5) build their view from the `state` `App.tsx` gives them.
- No time left. `PublicTimer` keeps `endsAt` and `remainingMs`; components read the seconds with `timeLeft` from `timer.ts`.
- No Cut In offer for players other than the acting one (see Risks).
- No out-player rule for targets (G8): out players stay in `targets` unless a card's `canTarget` says no.
- No card details text: `cardDetails` is passed as is, and the component reads the masked card at that index.

## Steps

One commit per step.

### 1. The TV view

In `src/engine/view.ts`, `export function publicView(state: GameState): PublicView`:

- `phase`, `settings`, `roundNumber`, `turn`, `effects`, `cardDetails`, `pauseReasons`: as they are.
- `players`: each `Player` without `hand` and `streak`, plus:
  - `hand`: each `HeldCard` through `publicCard`: face down → `{ faceDown: true }`, with no id; face up → `{ faceDown: false, card, roundsLeft }`.
  - `streak`: `null` with `settings.shop` on, the number otherwise.
  - `maxWrongGuesses`: `maxWrongGuessesOf(state, player.id)`, exported: `settings.maxWrongGuesses` passed through every card's `maxWrongGuesses(state, player, base)` hook (Extra Life). `engine-guess-word` can import it so the view and the rule agree.
- `tiles`: `[]` with no round. In the `roundEnd` phase, the whole word (`mask(word, every position)`): "the word is revealed". Otherwise `mask(round.word, round.revealed)` from `word.ts`, where a hidden letter is `null` and spaces and hyphens show.
- `category`: `round.category` with `settings.hints` on, `null` with hints off or no round.
- `prizePosition`: `round.prizePosition`, or `null` with no round.
- `wordValue`: `2 * hiddenCount(round.word, round.revealed)` (`word.ts`), what a correct guess scores now before any card; `0` with no round.
- `letters`: for each of A to Z, in this order: called and in the word (`positionsOf(word, letter).length > 0`, which folds accents) → `correct`; called and not in it → `wrong`; in `round.removed` → `removed`; in `round.banned` → `banned`; otherwise `unused`. All `unused` with no round.
- `pendingCards`: each with `card` as `publicCard(toHeldCard(card))` (from `hand.ts`), so a waiting defense shows its back, the same way it will enter the hand.
- `events`: a `cardEarned` event's `card` goes through the same `publicCard(toHeldCard(card))`; every other event as it is (an `attackDefended` or `attackRedirected` defense has already been revealed).
- `turnTimer`, `countdown`: without `onExpire`.
- `lastActionType`: `state.lastAction?.type ?? null`. The payload, such as a typed guess, is never copied.
- `nextPlayer`: `null` until step 3.

Tests for the TV view. Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 2. The host views

- `export function hostView(state: GameState): HostView` (admin): `publicView(state)` plus:
  - `word`: `round.word`, or `''` with no round. Hands stay masked: the host can't know a face-down defense either.
  - `playable`, in hand order, so the screens and the actions never disagree:
    - `turn` phase: `turn.player`'s face-up cards for which `canPlayCard(state, turn.player, card)` (from `actions/playCard.ts`) is true.
    - `afterMiss` phase: the same for `phase.player`.
    - `reaction` phase: `phase.attack.target`'s face-up defenses (in `defenses` from `deck.ts`) whose definition exists (`getCard`) and whose `canPlay(state, target)` is true. `canPlayCard` refuses defenses, so this is the one place the view checks a card itself.
    - Any other phase: empty.
    - A face-down card is never listed, so the list can't name a defense.
  - `targets`: in `choosingTarget`, every player except `phase.play.player` that the played card's `canTarget(state, from, target)` allows (all of them when the card has no hook). In `choosingRedirectTarget`, every player except the attack's `target` (who is redirecting) and its `from` (cards.md: "other than the attacker"). Empty in every other phase.
- `export function singleView(state: GameState): HostView`: `hostView(state)` with `word: ''` unless `pauseReasons` includes `peek`. The single screen's typed guess is checked by the engine, so it never needs the word otherwise.

Tests for the host views. Check: the four commands.

### 3. The next player

After rebasing on `engine-turn-order`:

- `nextPlayer`: `peekNextPlayer(state)` from `turn.ts`, which applies the same rules as passing the turn (out players passed over, `turnStart` skips such as Block) without keeping any change. `null` when there is no turn, as in the `roundEnd` phase.

Tests for it. Check: the four commands.

## State

No type changes here (`wordValue` is added by `engine-card-play-meta`). Filled as they are in `src/engine/types.ts`: `PublicView` (with `wordValue`), `HostView`, `PublicPlayer`, `PublicCard`, `PublicPendingCard`, `PublicGameEvent`, `PublicTimer`, `LetterState`. Used: `mask`, `positionsOf` and `hiddenCount` from `word.ts`, `toHeldCard` from `hand.ts`, `defenses` from `deck.ts`, `allCards` and `getCard` from `cards/index.ts`, `canPlayCard` from `actions/playCard.ts`, `peekNextPlayer` from `turn.ts`.

New exports from `src/engine/view.ts`: `publicView`, `hostView`, `singleView`, `maxWrongGuessesOf`.

## Tests

In `src/engine/view.test.ts`, built on `makeState`, `makeRound` and `makePlayer` from `src/fixtures` (word "pão de queijo"). `./cards` is mocked with `vi.mock` and a `vi.hoisted` list of fake `CardDefinition`s for the hook cases. "Serialized" means `JSON.stringify` of the view.

The word:

- The TV view has no hidden letter: P (0) and E (5, 9) revealed → `tiles` `['p', null, null, ' ', null, 'e', ' ', null, null, 'e', null, null, null]`, and the serialized view doesn't contain "queijo" or "pão".
- Revealed letters keep their accent: Ã revealed (1) → `tiles[1]` is `'ã'`.
- A phrase shows its spaces from the start: nothing revealed → positions 3 and 6 are `' '`, every other tile `null`.
- The word shows whole at the round end: phase `roundEnd`, nothing revealed → every tile is the word's character.
- The word stays hidden on the podium: phase `podium` after an early end → hidden tiles still `null`.
- No round, no tiles: `round: null` → `tiles` `[]`, `category` and `prizePosition` `null`.
- The category follows the hints option: hints on → `'food'`; off → `null`.
- The word is worth double its hidden letters: nothing revealed → `wordValue` 22; P and both E's revealed → 16; no round → 0.
- The admin view has the word: `hostView` → `word` `'pão de queijo'`.
- The single screen's view has no word unless the host is peeking: `singleView` → `word` `''` and the serialized view doesn't contain "queijo"; with `pauseReasons: ['peek']` → the word.
- `lastAction` shows only its type: `lastAction: { type: 'guessWord', guess: 'pao de queixo' }` → `lastActionType` `'guessWord'`, and neither view serialized contains "queixo".

Letters:

- Called letters in the word are correct, others wrong: called `['A', 'Z']` → A `correct` (it reveals Ã), Z `wrong`.
- C reveals Ç: word "açaí", called `['C']` → C `correct`.
- Removed letters are marked: `removed: ['K', 'W', 'Y']` → each `removed`.
- Banned letters are marked: `banned: [{ letter: 'R', by: 'ana' }]` → R `banned`.
- Every other letter is unused: B → `unused`; with no round, all 26 `unused`.

Hidden defenses:

- No view names a face-down defense: ana holds `shield` face down and `double` face up → her `hand` is `[{ faceDown: true }, { faceDown: false, card: 'double', roundsLeft: null }]`, and neither `publicView` nor `hostView` serialized contains "shield".
- A revealed defense that wasn't used shows face up: `deflect` face up → `{ faceDown: false, card: 'deflect', … }`.
- A waiting defense shows only its back: `pendingCards` with `reverse` → `card: { faceDown: true }`, and "reverse" isn't in the serialized view.
- An earned defense's event shows only its back: a `cardEarned` event for `capture` → `card: { faceDown: true }`; one for `toll` → `{ faceDown: false, card: 'toll', roundsLeft: 3 }`.
- A rare card shows its rounds left: `toll` with `roundsLeft: 2` → `roundsLeft: 2`.
- The defense countdown names revealed cards only: phase `reaction` with a chain link `deflect` → the phase is passed as is.

Players and timers:

- The streak is hidden with the shop on: shop on, ana streak 2 → `streak: null`; shop off → 2.
- The wrong-guess limit comes from the setting: `maxWrongGuesses` 2 → every player 2.
- A card can raise one player's limit: fake `maxWrongGuesses` hook adding 1 for ana → ana 3, bruno 2.
- A timer's follow-up stays out of the view: a shop countdown with `onExpire: { type: 'shopSkip' }` → the view's countdown has no `onExpire` key, other fields equal.

Playable cards:

Fake cards are given timings (`double`, `x-ray`: `turn`; `second-chance`: `afterMiss`; `shield`: `defense`), since `canPlayCard` checks them.

- Only cards the acting player can play now: ana's turn, hand `double` (fake `canPlay` true), `x-ray` (fake `canPlay` false) → `['double']`.
- Cards stay playable between correct letters: `lettersCalled: 2` → `['double']`.
- The view agrees with the action: for each `turn` and `afterMiss` state here, `playable` equals the hand filtered by `canPlayCard`.
- Nothing is playable while card details are open or a full-hand card waits: `cardDetails` set, or one `pendingCards` entry → `[]`.
- A face-down card is never playable: ana holds `shield` face down and its fake `canPlay` is true → not listed.
- A card with no definition isn't playable: `curse` with no fake → not listed.
- After a miss, the player who missed acts: phase `afterMiss { player: 'bruno', cards: ['second-chance'] }`, bruno holds `second-chance` (fake `canPlay` true) → `['second-chance']`.
- During the defense countdown, the target's defenses are playable: phase `reaction` targeting carla, carla holds `shield` face up (fake `canPlay` true) and `double` → `['shield']`.
- A defense whose rules say no isn't playable: the same, `shield`'s fake `canPlay` false → `[]`.
- Nothing is playable between rounds: phase `roundEnd` → `[]`.

Targets:

- An attack can't target its own player: phase `choosingTarget` with ana playing `block`, no hook → `['bruno', 'carla']`.
- A card's own target rule is followed: fake `block.canTarget` refusing carla → `['bruno']`.
- A redirected attack skips the attacker and the player redirecting: phase `choosingRedirectTarget`, attack from ana on bruno, 4 players → `['carla', 'dani']`.
- No targets outside a choosing step: phase `turn` → `[]`.

Next player (step 3):

- The next player follows the turn order: ana's turn → `bruno`.
- An out player isn't next: bruno out → `carla`.
- A card that skips a turn is respected: fake `turnStart` skipping bruno → `carla`.
- No next player between rounds: phase `roundEnd`, `turn: null` → `null`.
- Building a view never changes the game: a deep-frozen state with a recording `turnStart` hook → no throw, and the hook's change isn't in the view.

## Risks and questions

- **Merge order inside wave 3.** `engine-card-play-meta`, `engine-play-card` and `engine-turn-order` merge first, the same pattern as `engine-timer` in wave 2. The roadmap lists all three edges.
- **Cut In.** `playable` lists only the acting player's cards, because the type has no owner per card. Cut In is played by someone else during another player's turn, so `wire-cut-in` will need either its own check or a type change (`playable` per player). Raised here, not solved.
- **Deflect's targets after a chain.** "Other than the attacker" is read as `attack.from`. If `engine-attack-redirect` rewrites `from` on each link, this stays right; if it keeps the original attacker there and the owner means "whoever sent it last", `card-deflect` should add a `canTarget` hook and this list follows it.
- **Out players as targets (G8).** They are listed unless a card refuses them. When G8 is answered, the rule goes where `engine-choose-target` checks it, and this list must use the same check.
- **Events in the TV tab.** The TV only reads; masking here covers what it can see. Storage still holds the real ids, which is fine because nothing on screen reads them.

## Decisions for the owner

- The word is shown whole on the round-end screen for all three endings, but not on the podium. Why: rules.md says the round end "shows the revealed word" and that the word is revealed when everyone is out; the podium shows only scores, and after an early end the word was never finished. (confirmed by product-manager)
- The single screen's view carries the word only while the "see the word" pause is on. Why: screens.md keeps the word hidden on the single screen except behind that button, and the engine checks typed guesses itself. (confirmed by product-manager)
