# Wave 3

Abbreviations and rules: [roadmap](../roadmap.md).

## Done

### fonts

- **Goal:** Load the design's four fonts from `fonts.css`.
- **Covers:** technical.md (visual design), design/README
- **Files owned:** `src/theme/fonts.css`, `public/fonts/*`
- **Depends on:** theme-tokens
- **Done when:** The token story shows the four fonts, matching the design HTML.

### words-pt-br

- **Goal:** Replace the sample list with the Portuguese word list and its categories.
- **Covers:** rules.md (words and hints), technical.md (languages)
- **Files owned:** `src/words/`, `src/i18n/pt-BR/categories.ts`
- **Depends on:** scaffold-app
- **Done when:** Every entry has a category, phrases are included, and no word appears twice (no test: tests stay engine-only).

### engine-card-play-meta

- **Goal:** Type change: card `play(state, play, meta: ActionMeta, choice?)` gets the action's `now` and `seed`; `GameState.usedWords: string[]` so a word never repeats in a game; `PublicView.wordValue: number`. Fills `usedWords: []` wherever a whole `GameState` is built. Merges first in wave 3, with engine-turn-order.
- **Covers:** AGENTS (engine is pure), technical.md (engine, cards), rules.md (words, scoring)
- **Files owned:** `E/types.ts`, `E/types.test.ts`, `K/index.test.ts`, `newLobby` in `A/lobby.ts`, `src/fixtures/index.ts`, the `GameState` literals in existing tests
- **Depends on:** foundation
- **Done when:** `pnpm typecheck` passes, and type tests show `play`'s third parameter is `ActionMeta`, `usedWords` is `string[]` and `wordValue` is `number`.

### engine-public-view

- **Goal:** Project the state for the TV and the admin: the word hidden on the TV, face-down defenses hidden in both, each letter's state, no streak with the shop on, and the derived fields (`nextPlayer`, `maxWrongGuesses`, `playable` through `canPlayCard`, `targets`, `wordValue`) so components never run rules.
- **Covers:** AGENTS (TV never leaks), cards.md (hidden defenses), technical.md (footer), getting-cards.md (shop: streaks)
- **Files owned:** `E/view.ts`
- **Depends on:** foundation, scaffold-engine, engine-word, engine-card-play-meta, engine-play-card, engine-turn-order
- **Done when:** Tests show the TV view has no hidden letter, no view names a face-down defense, removed and banned letters are marked, the streak is hidden with the shop on, and `lastAction` shows only its type, never its payload, the derived fields match the card hooks on sample states (`playable` agrees with `canPlayCard`), `wordValue` is double the hidden letters, and the single screen's view has no word unless the host is peeking.

### engine-create-game

- **Goal:** Turn the lobby into a game: scores at 0, the turn order and starting hands through getting.
- **Covers:** rules.md, getting-cards.md (starting hand)
- **Files owned:** `A/createGame.ts`
- **Depends on:** scaffold-engine, engine-lobby, engine-card-play-meta
- **Done when:** Tests show the game is built from the lobby settings. A lobby with fewer than 2 players is refused.

### engine-play-card

- **Goal:** Play a card from the hand when its `canPlay` allows, then remove it from the hand.
- **Covers:** cards.md (hand rules)
- **Files owned:** `A/playCard.ts`
- **Depends on:** scaffold-engine, engine-card-play-meta
- **Done when:** Tests show a card is refused when `canPlay` says no and leaves the hand once played, and `play` gets the action's meta. Any number per turn, one at a time, each before a letter or word guess, so also between correct letters (cards.md). Exports `canPlayCard` for engine-public-view.

### engine-turn-order

- **Goal:** Move to the next player: skip players who are out, reset the streak, ask the cards' turn hooks and restart the timer.
- **Covers:** rules.md (turns, streaks)
- **Files owned:** `E/turn.ts`
- **Depends on:** engine-timer, scaffold-engine
- **Done when:** Tests cover skipping players who are out, the streak reset and a card hook that skips a turn.

### engine-round-state

- **Goal:** Detect when the round is over (word complete, every player out, word guessed) and close it.
- **Covers:** rules.md (round end)
- **Files owned:** `E/round.ts`
- **Depends on:** engine-word
- **Done when:** Tests show each of the three endings, with the points kept.

### engine-start-round

- **Goal:** Start a round (raising `roundNumber`): pick a word not yet used in this game, set the prize position, rotate the starting player and freeze a carried streak.
- **Covers:** rules.md (streaks), getting-cards.md (prize position)
- **Files owned:** `A/startRound.ts`
- **Depends on:** engine-word, engine-timer, engine-rng, scaffold-engine, scaffold-app, engine-turn-order, engine-card-play-meta
- **Done when:** Tests cover the rotation, the player after a starter who left, a used word never picked again, the star never on a vowel, space or hyphen, and the frozen streak.

### engine-host-pause

- **Goal:** Add the host's pause action, which sets or clears the manual, menu or see-the-word reason.
- **Covers:** rules.md (turns), screens.md (seeing the word)
- **Files owned:** `A/setPause.ts`
- **Depends on:** engine-timer
- **Done when:** Tests show each reason pauses the turn timer and any running countdown, and clearing it resumes them.

### engine-reaction-window

- **Goal:** Add the defense countdown: reveal the target's defenses, add its pause reason, wait for the host at zero, then play a defense or let the attack through.
- **Covers:** cards.md (hidden defenses), technical.md (reaction window)
- **Files owned:** `E/reaction.ts`, `A/letAttackThrough.ts`, `A/playDefense.ts`
- **Depends on:** engine-timer, scaffold-engine, engine-card-play-meta
- **Done when:** Tests show an unused defense stays face up and nothing happens on its own at zero.

### engine-card-details

- **Goal:** Open and close the card details for both tabs, with its own pause reason.
- **Covers:** screens.md (card details)
- **Files owned:** `A/cardDetails.ts`
- **Depends on:** engine-timer
- **Done when:** Tests show opening pauses, closing resumes, and a face-down card opens as "a defense".

### getting-starting-hand

- **Goal:** Deal 2 common or uncommon cards, or 1 with the shop on.
- **Covers:** getting-cards.md (starting hand)
- **Files owned:** `G/starting-hand.ts`
- **Depends on:** engine-deck, engine-incoming-card, scaffold-engine
- **Done when:** Tests show no rare card and 1 card with the shop on.

### getting-streak

- **Goal:** Give a card (never a defense) when the streak reaches its length, then reset it, with no streak cards when the shop is on.
- **Covers:** getting-cards.md (streak)
- **Files owned:** `G/streak.ts`
- **Depends on:** engine-deck, engine-incoming-card, scaffold-engine
- **Done when:** Tests cover a length of 3, a length of 5, two cards in one long run, and the shop on.

### getting-last-place

- **Goal:** Give last place a card at round start from round 2, with ties and players who just joined.
- **Covers:** getting-cards.md (last place), screens.md (player joins)
- **Files owned:** `G/last-place.ts`
- **Depends on:** engine-deck, engine-incoming-card, scaffold-engine
- **Done when:** Tests cover a tie (no rare), all scores equal (no card) and a joined player left out.

### shop-round

- **Goal:** Run the shopping round: each player in turn order with 15 seconds, where Skip or the timer running out counts as skipping.
- **Covers:** getting-cards.md (card shop: when, timer)
- **Files owned:** `G/shop.ts`, `A/shopSkip.ts`
- **Depends on:** engine-timer, scaffold-engine
- **Done when:** Tests cover the order, a skip, the timer expiring through `onExpire`, and no shop before round 2.

### card-remove-letters

- **Goal:** Implement Remove 1 Letter and Remove 3 Letters.
- **Covers:** cards.md (card list)
- **Files owned:** `K/remove-1-letter.ts`, `K/remove-3-letters.ts`
- **Depends on:** engine-word, engine-rng, engine-card-play-meta
- **Done when:** Tests show the letters are never in the word and come from the action's seed, and the cards can be played at any point (no hidden-word limit).

### card-x-ray

- **Goal:** Implement X-Ray: reveal a position's letter everywhere, scoring only when it appears more than once.
- **Covers:** cards.md (X-Ray)
- **Files owned:** `K/x-ray.ts`
- **Depends on:** engine-word, engine-card-play-meta
- **Done when:** Tests cover one occurrence (0 points), two (2 points) and the streak unchanged. The prize exception is tested in getting-prize.

### storage-game-record

- **Goal:** Store the game as one Dexie record, with `useGame()` and a `dispatch` that reads, reduces and writes in one read-write transaction, skipping the write when `reduce` returns the same object.
- **Covers:** technical.md (storage and sync)
- **Files owned:** `src/storage/db.ts`, `src/storage/useGame.ts`
- **Depends on:** scaffold-app, engine-lobby
- **Done when:** A story writes a sample state. Opened in two tabs, both show it, and a dispatch in one updates the other.

### app-ticker

- **Goal:** Add the ticker hook that dispatches `timerExpired` once when a timer reaches zero, for the single-screen and admin tabs only, and `useNow(intervalMs = 250)`, which only re-renders the clock for every tab (the TV included).
- **Covers:** technical.md (timers)
- **Files owned:** `src/hooks/useTicker.ts`
- **Depends on:** engine-timer
- **Done when:** A story shows one dispatch at zero and none while paused, and a countdown that redraws with `useNow`.

### app-animations

- **Goal:** Add the animations registry: play one `anim-*` file per event of the last action, in order, and nothing again after a reload or an undo.
- **Covers:** design `animations`, technical.md (engine)
- **Files owned:** `AN/index.tsx`
- **Depends on:** scaffold-app
- **Done when:** A story with fake animations plays two events in order, skips a kind with no file, and after an undo plays nothing until a new event.

### deploy-pages

- **Goal:** Publish the game on GitHub Pages: Vite `base` set to `/games-palavra-oculta/`, and a workflow that builds and deploys on every push to main.
- **Covers:** technical.md (hosting)
- **Files owned:** `vite.config.ts` (the `base` setting), `.github/workflows/pages.yml`
- **Depends on:** scaffold-app
- **Done when:** `pnpm build` then `pnpm preview` serves the game under `/games-palavra-oculta/` with every asset loading, and the workflow file passes `actionlint` or a careful read.

### ui-word

- **Goal:** Show the word as tiles: hidden, revealed, space, position number, prize star and long phrases.
- **Covers:** design `tv-round`, `single-screen`, rules.md (phrases)
- **Files owned:** `C/WordBoard/`
- **Depends on:** ui-card-art
- **Done when:** Stories cover a short word, a long phrase, the star and a fully revealed word.

### ui-alphabet

- **Goal:** Show the A to Z keys: unused, correct, wrong and banned, clickable or read-only. A removed letter looks wrong, read as "eliminada" (technical.md, footer).
- **Covers:** technical.md (footer on the TV)
- **Files owned:** `C/Alphabet/`
- **Done when:** Stories cover every key state.

### ui-card

- **Goal:** Show a card by type and rarity in each size, face down, with rounds left and disabled.
- **Covers:** technical.md (styling), design `cards-table`
- **Files owned:** `C/Card/`
- **Depends on:** ui-card-art, i18n-cards, engine-deck
- **Done when:** Stories show all 18 cards, the four backs and an expiring rare card.

### ui-turn-timer

- **Goal:** Show the gold bar that turns red with a countdown for the last 15 seconds, grey when paused, and zero.
- **Covers:** technical.md (timer on the TV)
- **Files owned:** `C/TurnTimer/`
- **Done when:** Stories cover full, last 15 s, paused and zero.

### ui-countdown-ring

- **Goal:** Show the round countdown used for defenses, the pause after a miss and the shop.
- **Covers:** design `tv-attack`, `tv-shop`, `host-panel`
- **Files owned:** `C/CountdownRing/`
- **Done when:** Stories cover 5, 3, 0 and paused.

### ui-round-info

- **Goal:** Show the info line (hint, round, target, what the word is worth) with the numbers largest and the labels small.
- **Covers:** rules.md (hints), design/README (look), design `tv-round`
- **Files owned:** `C/RoundInfo/`
- **Done when:** Stories cover hint on, hint off and each game end mode.

### ui-pedestal

- **Goal:** Show one player's pedestal: height from score, name above, gold, silver and bronze.
- **Covers:** rules.md (game end)
- **Files owned:** `C/Pedestal/`
- **Done when:** Stories cover places 1 to 3 and a plain pedestal.

### ui-startup

- **Goal:** Show the startup screen: the gold card, two card backs, the name, Jogar, and "Já vai começar" on the TV.
- **Covers:** screens.md (startup), design `startup`
- **Files owned:** `C/Startup/`
- **Depends on:** ui-card-art
- **Done when:** Stories cover the notebook and the TV.

### ui-lobby-settings

- **Goal:** Show the lobby setting rows: game end, turn time, screen, word guesses, wrong letters, hints and shop.
- **Covers:** screens.md (lobby), design `lobby`
- **Files owned:** `C/LobbySettings/`
- **Done when:** Stories cover the defaults, the shop on and the TV not connected.

### ui-lobby-players

- **Goal:** Show the players column in turn order, with adding, removing and reordering. No avatars: the design's avatar button is dropped (scope wins).
- **Covers:** screens.md (lobby layout), design `lobby`
- **Files owned:** `C/LobbyPlayers/`
- **Done when:** Stories cover empty and 5 players. A full list of 8 has no add button.

### ui-lobby-more-options

- **Goal:** Show More options, closed by default, with the streak length or the shop prices. No hidden-word row: All or Nothing always uses half (cards.md).
- **Covers:** screens.md (more options)
- **Files owned:** `C/LobbyMoreOptions/`
- **Done when:** Stories cover closed, open with the shop on and open with the shop off.

### ui-host-controls

- **Goal:** Show the single-screen line of controls that changes with each moment, with shortcut labels, a Cartas button and a generic `actions` list for buttons added later (Desfazer).
- **Covers:** screens.md (single-screen layout), design `single-screen`
- **Files owned:** `C/HostControls/`
- **Done when:** Stories cover the turn, the timer at zero, guessing and a letter-limited player.

### ui-peek-word

- **Goal:** Show the warning screen, then the word only while the button is held.
- **Covers:** screens.md (seeing the word)
- **Files owned:** `C/PeekWord/`
- **Done when:** Stories cover the warning and the word showing.

### ui-game-menu

- **Goal:** Show the Partida menu: players with Tirar, add a player, switch mode, see the word (`onPeek`, when given) and end the game.
- **Covers:** screens.md (admin layout, corrections, seeing the word)
- **Files owned:** `C/GameMenu/`
- **Done when:** Stories cover removing a player, adding disabled mid-round, and with and without "see the word".

### ui-admin-header

- **Goal:** Show the admin header: round, target, TV status, Abrir TV and Partida.
- **Covers:** screens.md (admin panel), design `host-panel`
- **Files owned:** `C/AdminHeader/`
- **Done when:** Stories cover the TV connected and not connected.

### ui-stage

- **Goal:** Lay out the Stage with slots for players, word, info and footer, in TV and full mode.
- **Covers:** screens.md (stage)
- **Files owned:** `C/Stage/`
- **Done when:** Stories with placeholder blocks show both modes at 1920x1080.

### ui-streak-tray

- **Goal:** Show the streak tray: one diamond per step and the card waiting at the end.
- **Covers:** getting-cards.md (streak), design `host-panel`, `single-screen`
- **Files owned:** `C/StreakTray/`
- **Done when:** Stories cover 0 of 3, 2 of 3 and 4 of 5.
