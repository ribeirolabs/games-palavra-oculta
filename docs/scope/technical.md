# Technical approach

The admin and TV views are two tabs of one React app that share state through IndexedDB.

- **Stack:** React, TypeScript, Vite, Tailwind, Tailwind Variants and Dexie.
- **TypeScript:** `tsc` is TypeScript 7, which is faster. TypeScript 6 is installed under the name `typescript`, for tools that still need its API, such as typescript-eslint.
- **Styling:** shared pieces such as cards, player panels and letter tiles are components with their variants defined in [Tailwind Variants](https://www.tailwind-variants.org/). For example, a card has a type, a rarity, a size and a face-down state.
- **Storage and sync:** Dexie stores the whole game as one record in IndexedDB. Its `useLiveQuery` hook updates each tab when the record changes, with no server.
- **Hosting:** the game is a static site on GitHub Pages, at https://ribeirolabs.github.io/games-palavra-oculta/. It still runs entirely in the browser, with no server.
- **Fonts:** the four design fonts load from Google Fonts, so the game needs internet the first time it opens.
- **Same browser:** both tabs must run in the same browser profile on the notebook, with the TV connected as an external display.
- **Game engine:** rules are pure functions that take the current state and return the next one, separate from storage and screens. This matters because card effects interact and need tests. It also makes undo simple: the previous states are stored and the last one restored. That history starts empty with each new game.
- **Automated tests:** at first, only the game engine has them, with Vitest. There are no React component tests.
- **Storybook:** components are checked by hand there, each one on its own and in all its states, without starting a game.
- **Cards:** each card is a definition with its type, timing, expiry, conditions and effect, so cards can be added or rebalanced without changing the turn logic. The rules for getting cards live in one module with two versions, earning and shop, and the lobby option picks which one runs.
- **Reaction window:** a turn step that pauses the turn timer, shows the countdown and waits for the host to play a reaction or let it pass.
- **Timers:** countdowns are stored as an end time, so both tabs show the same remaining time. One timer module handles start, pause, resume and expiry, and the rules decide how much time a player gets and what happens at zero. Remaining time can be stored per player, so the chess clock can be added later without changing the turn logic.
- **Timer on the TV:** a gold bar at the bottom of the current player's panel shrinks as time runs out. For the last 15 seconds it turns red and a round countdown appears below it. While paused, both turn grey with a pause sign.
- **Footer on the TV:** a straight diagonal line separates the alphabet on the left from the current player's three card slots on the right. All 26 letters are always visible, from A to Z, and a called letter turns green if it is in the word and red if not. A banned letter is dark with a prohibition sign, and rare cards show the rounds they have left. A letter removed by a card looks like a wrong letter and can't be called or banned.
- **TV presence:** the TV tab writes a heartbeat, so the admin can show whether it is connected.
- **Rendering:** React for both views, because the admin is mostly inputs and buttons. Three.js is a possible later addition for the TV view.
- **Screen sizes:** the game can open on anything from a small notebook to a big TV. The admin panel and the lobby are normal responsive pages: they fill the window, rearrange to fit it, keep text and controls at a comfortable size and obey the browser's zoom. The admin panel stops growing at 1440 px wide and stays centered. The startup screen stays a picture scaled to the window. The stage is drawn on a 1920×1080 board and zoomed to fit the window, never past it. Up to 2.4:1 (21:9 ultrawides) it grows wider, and in any taller window it grows taller, instead of leaving bands: the players stay at the top and the footer at the bottom. Content keeps its design size and place; the extra room goes to the edges and the space above the stage's footer. Past 2.4:1 the rest shows as stone bands left and right. Phones are not supported in version 1.
- **Sound:** when the TV and the admin are both open, only the admin window on the notebook plays sound, following the timings of the TV's animations. The game has no mute button: the host mutes the notebook. The sounds are listed in [sounds.md](../design/sounds.md).
- **Languages:** all interface text and card names live in translation files, with Brazilian Portuguese as the default. Word lists are kept per language.
- **Visual design:** the approved screens and animations are in [docs/design](../design/README.md). When a task needs one that isn't there, ask for it instead of inventing a look.
