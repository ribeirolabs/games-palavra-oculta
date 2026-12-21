# Wave 2

Abbreviations and rules: [roadmap](../roadmap.md).

## Done

### scaffold-engine

- **Goal:** Add the engine registries (actions, cards, getting), the after-miss placeholder and the fixtures entry.
- **Covers:** technical.md (engine, cards)
- **Files owned:** `E/reduce.ts`, `K/index.ts`, `G/index.ts`, `G/{starting-hand,streak,prize,last-place,shop}.ts`, `E/afterMiss.ts`, `src/fixtures/index.ts`
- **Depends on:** foundation
- **Done when:** Tests show an action with no handler and `undo` return the state unchanged, `lastAction` is set only by an accepted action (a refused one, where the handler returns its input, leaves the state unchanged), and getting gives no card.

### scaffold-app

- **Goal:** Add the router, the five top-screen placeholders, `MomentProps`, the no-op admin shortcuts, translations, the sample word list and the storage placeholder.
- **Covers:** technical.md (languages, storage), screens.md (setups)
- **Files owned:** `src/App.tsx`, `src/main.tsx`, `S/{startup,lobby,single,admin,tv}/*Screen.tsx`, `S/moment.ts`, `S/admin/shortcuts.ts`, `src/i18n/index.ts`, `src/i18n/pt-BR/scaffold-app.ts`, `src/i18n/pt-BR/categories.ts`, `src/words/index.ts`, `src/storage/useGame.ts`
- **Depends on:** foundation
- **Done when:** `pnpm dev` shows the startup placeholder and `?view=tv` the TV one, each with its label translated through `t()`.

### theme-tokens

- **Goal:** Turn the design's colors, shadows, font families and stone texture into Tailwind theme tokens.
- **Covers:** design/README, technical.md (styling)
- **Files owned:** `src/index.css`, `src/theme/{colors,shadows,textures,fonts}.css`, `src/theme/Theme.stories.tsx`, `src/theme/stone.png`
- **Depends on:** foundation
- **Done when:** A story shows every token next to the design value.

### engine-rng

- **Goal:** Create a seeded random generator from an action's seed.
- **Covers:** technical.md (engine)
- **Files owned:** `E/rng.ts`
- **Depends on:** foundation
- **Done when:** Tests show the same seed gives the same sequence.

### engine-word

- **Goal:** Add the word helpers: accent folding, letter count, masking, the positions a letter reveals and "more than half hidden".
- **Covers:** rules.md (words, turns), cards.md (half-hidden limit)
- **Files owned:** `E/word.ts`
- **Depends on:** foundation
- **Done when:** Tests cover "pão de queijo" = 11 letters, A revealing Á/Â/Ã, C revealing Ç, and exactly half hidden not counting as more than half.

### engine-timer

- **Goal:** Add the timer module: end-time timers, the set of pause reasons and `timerExpired`, with room for time per player.
- **Covers:** technical.md (timers), rules.md (turns), later.md (chess clock)
- **Files owned:** `E/timer.ts`, `A/timerExpired.ts`
- **Depends on:** foundation, scaffold-engine (merged first; step 1 can run in parallel, rebase before step 2)
- **Done when:** Tests show a pause keeps the remaining time, the timer resumes only when no reason is left, a stale `timerExpired` changes nothing, a timer's `onExpire` is reduced, the turn timer at zero changes nothing, and the host's pause, the menu, the peek and card details pause every countdown.

### engine-lobby

- **Goal:** Add the lobby actions: open the lobby, add, remove, reorder and rename players and change settings.
- **Covers:** screens.md (lobby, more options)
- **Files owned:** `A/lobby.ts`
- **Depends on:** foundation
- **Done when:** Tests cover each action, the default settings and a streak length of 3 to 5. Adding a 9th player is refused, and `canStartGame` is false below 2 players.

### engine-deck

- **Goal:** Draw a card by level or type with the rarity weights, leaving out held cards, with the fallback to any allowed card when the level has none left. Export the runtime `cardType` and `defenses` lists.
- **Covers:** cards.md (rarity, hand rules)
- **Files owned:** `E/deck.ts`
- **Depends on:** foundation
- **Done when:** Tests with fixed random values cover the weights, held cards left out, the fallback when the level has none left, and no card when nothing is left.

### engine-incoming-card

- **Goal:** Put an earned card into a hand, or hold it as incoming when the hand is full until the player discards one of four or gives it up.
- **Covers:** cards.md (hand rules)
- **Files owned:** `E/hand.ts`, `A/resolveIncomingCard.ts`
- **Depends on:** foundation
- **Done when:** Tests cover keeping the hand, swapping a card, several cards waiting, and keeping a waiting card without a discard once the hand has room.

### engine-expiry

- **Goal:** Count down rare cards at the end of each round and remove them after 3 rounds.
- **Covers:** cards.md (hand rules)
- **Files owned:** `E/expiry.ts`
- **Depends on:** foundation
- **Done when:** Tests show the count drops each round and the card goes at zero, a card received mid-round counts that round as its first, and one given between rounds counts the next round.

### engine-player-joins

- **Goal:** Add a player between rounds with last place's score, no cards and a flag that leaves them out of the last-place card.
- **Covers:** screens.md (player joins)
- **Files owned:** `A/playerJoins.ts`
- **Depends on:** foundation
- **Done when:** Tests check the score and the flag, and that joining mid-round is refused.

### engine-mode-switch

- **Goal:** Switch between single-screen and split mode during a game.
- **Covers:** screens.md (mode switch)
- **Files owned:** `A/setScreenMode.ts`
- **Depends on:** foundation
- **Done when:** A test shows only the mode changes.

### engine-end-game

- **Goal:** Work out the winners, with ties sharing the win, and let the host end the game early.
- **Covers:** rules.md (game end)
- **Files owned:** `E/winners.ts`, `A/endGame.ts`
- **Depends on:** foundation
- **Done when:** Tests cover a tie for first and an early end going to the podium.

### tv-connection

- **Goal:** Make the TV tab write a heartbeat through localStorage or BroadcastChannel (not Dexie), read it as "TV connected", and open the TV window.
- **Covers:** technical.md (TV presence), screens.md (admin panel)
- **Files owned:** `src/tv/`
- **Depends on:** foundation
- **Done when:** A story writes the heartbeat. Opened in two tabs, the other shows connected, and closing it shows disconnected within a few seconds.

### i18n-cards

- **Goal:** Write each card's Portuguese name, effect, limits and type label.
- **Covers:** cards.md (card list), design `cards-detail`
- **Files owned:** `src/i18n/pt-BR/i18n-cards.ts`
- **Depends on:** foundation
- **Done when:** All 18 cards have text that matches `cards-detail`.

### brand-assets

- **Goal:** Add the app icon, favicon, link preview image and page title.
- **Covers:** design `brand`, technical.md (hosting)
- **Files owned:** `index.html`, `public/icon*`, `public/favicon*`, `public/og.png`
- **Depends on:** foundation
- **Done when:** The favicon and title show in the browser.

### app-shortcuts

- **Goal:** Add one keyboard shortcut hook that ignores typing inside inputs.
- **Covers:** screens.md (admin keyboard, single-screen layout)
- **Files owned:** `src/hooks/useShortcuts.ts`
- **Depends on:** foundation
- **Done when:** A story shows keys handled, and ignored inside an input.

### ui-card-art

- **Goal:** Draw each card's art, the defense back and the common, uncommon and rare backs as SVG components.
- **Covers:** design `cards-table`, `tv-shop`, cards.md (card back), getting-cards.md (mystery)
- **Files owned:** `C/CardArt/`
- **Depends on:** foundation
- **Done when:** A story shows the 18 pieces of art and the 4 backs, matching the design.
