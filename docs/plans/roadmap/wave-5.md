# Wave 5

Abbreviations and rules: [roadmap](../roadmap.md).

## Done

### card-pressure

- **Goal:** Implement Pressure: the next player has 5 seconds on their next turn, going through the defense window like any single-target attack. Reversed or deflected, the new target gets the 5 seconds on their next turn. It carries into the next round if the round ends first.
- **Covers:** cards.md
- **Files owned:** `K/pressure.ts`
- **Depends on:** engine-turn-order, engine-choose-target, card-block
- **Done when:** Tests show the next turn lasts 5 s and the following one is normal, a next player with a defense gets the countdown, a deflected Pressure gives the new target 5 s on their next turn, and a round ending first carries it over.

### card-block

- **Goal:** Implement Block: the target loses their next turn, never twice in a row on the same player. It carries into the next round if the round ends first, so a Block on an out player waits for their next real turn. Implements the `mark` hook (`"blocked"` while the turn is still to be lost).
- **Covers:** cards.md
- **Files owned:** `K/block.ts`
- **Depends on:** engine-choose-target, engine-turn-order
- **Done when:** Tests cover the skipped turn, the block mark until then, a Block on an out player or at round end carrying into the next round, and both "twice in a row" cases refused: a player still waiting to lose a turn, and a player who has just lost one. The view marks the player blocked until the lost turn, and not after.

### card-steal

- **Goal:** Implement Card Steal: take a face-up card you don't already hold, keeping its rounds left. The Card Steal played leaves room, so there is never a full-hand choice.
- **Covers:** cards.md
- **Files owned:** `K/card-steal.ts`, `A/playerLeaves.ts` (the steal branch) and its tests
- **Depends on:** engine-choose-target, engine-incoming-card, engine-card-choice
- **Done when:** Tests show a face-down defense and a card already held can't be taken, a stolen rare card keeps its count, and a thief with three cards takes one with no full-hand choice.

### card-curse

- **Goal:** Implement Curse: the next correct letter scores nothing, lasting into the next round. Implements the `mark` hook (`"cursed"` while the curse is on).
- **Covers:** cards.md
- **Files owned:** `K/curse.ts`
- **Depends on:** engine-call-letter, engine-guess-word, engine-choose-target, getting-prize
- **Done when:** Tests show wrong letters keep the curse, the cursed letter still counts for the streak and the prize card, a word guess scores as normal, the curse carries into the next round, and the view marks the player cursed until it is used.

### card-cut-in

- **Goal:** Implement Cut In: guess during another player's turn, before their first letter.
- **Covers:** cards.md
- **Files owned:** `K/cut-in.ts`, `E/types.ts` (`HostView.cutIn`), `E/view.ts` (one line in `hostView`), `A/guessWord.ts` (one line on the Cut In miss path)
- **Depends on:** engine-guess-word, engine-play-card, card-deflect, engine-event-details
- **Done when:** Tests show a miss counts for the guesser and the turn continues, and Cut In is refused after a letter.

### card-deflect

- **Goal:** Implement Deflect: send the attack to a player you choose, other than the attacker. The host view's redirect targets apply `canRedirectTo`, so the admin never offers a player the handler refuses.
- **Covers:** cards.md
- **Files owned:** `K/deflect.ts`, `E/view.ts` (the `choosingRedirectTarget` branch of `targets`)
- **Depends on:** engine-attack-redirect, engine-event-details
- **Done when:** Tests show the attacker can't be chosen, the new target can defend, and `hostView` leaves out a redirect target the attack card refuses (a deflected Toll never lists an out player).

### card-reverse

- **Goal:** Implement Reverse: send the attack back to whoever sent it last.
- **Covers:** cards.md (Reverse after Deflect)
- **Files owned:** `K/reverse.ts`
- **Depends on:** engine-attack-redirect
- **Done when:** Tests from a sample chain show Reverse after Deflect goes to the deflector, and that player can defend.

### card-second-chance

- **Goal:** Implement Second Chance: keep the turn after a miss, but not after a miss that puts the player out.
- **Covers:** cards.md
- **Files owned:** `K/second-chance.ts`
- **Depends on:** engine-after-miss-window, engine-call-letter, engine-guess-word
- **Done when:** Tests show it keeps the turn after a wrong letter and after a wrong guess, the wrong guess still counts toward the limit, it is refused after a miss that puts the player out, and it is never played automatically.

### card-banned-letter

- **Goal:** Implement Banned Letter: after a miss, in the same pause as Second Chance, ban an uncalled letter until your next turn would start or the round ends. Not after a miss that puts the player out.
- **Covers:** cards.md
- **Files owned:** `K/banned-letter.ts`
- **Depends on:** engine-call-letter, engine-after-miss-window, engine-card-choice
- **Done when:** Tests show it can't be defended, the ban ends at your next turn, an already-called or removed letter is refused, and it is refused after a miss that puts the player out.

### card-extra-life

- **Goal:** Implement Extra Life: one more wrong word guess this round, only while still in.
- **Covers:** cards.md
- **Files owned:** `K/extra-life.ts`
- **Depends on:** engine-guess-word
- **Done when:** Tests show the limit goes up for this round only and the card is refused when out.

### card-all-or-nothing

- **Goal:** Implement All or Nothing: triple for a correct guess, and a miss wipes the round's points.
- **Covers:** cards.md
- **Files owned:** `K/all-or-nothing.ts`
- **Depends on:** engine-guess-word, engine-word
- **Done when:** Tests cover the triple, staying in after a miss with guesses left, and refusal with 0 points or once half or less is hidden.

### card-toll

- **Goal:** Implement Toll: take half of the target's word points this round, after any multiplier. The target must still be in the round.
- **Covers:** cards.md
- **Files owned:** `K/toll.ts`, `src/i18n/pt-BR/i18n-cards.ts` (`toll.short` and `toll.effect` only)
- **Depends on:** engine-choose-target, engine-guess-word
- **Done when:** Tests cover a guess by the target paying half, letters not affected, no payment when someone else guesses, and an out player refused as the target. The Double and All or Nothing cases are in card-toll-combos.

### engine-resume-after-choice

- **Goal:** While a full-hand choice waits, every countdown pauses (the `incomingCard` reason). When the last choice is made and nothing else waits, carry on with what was held back: a held-back prize draw, then the rest of the next-round sequence (shop or round start).
- **Covers:** cards.md (hand rules), getting-cards.md (both cards)
- **Files owned:** `E/resume.ts` (new), `A/resolveIncomingCard.ts`, `E/timer.ts` (the `incomingCard` entry), `src/engine/reduce.ts` (one call), `src/engine/choiceTypes.edge.test.ts` (the `it.todo` line), the `callLetter*`, `guessWord*` and `nextRound*` tests whose expectations change
- **Depends on:** engine-choice-types, engine-next-round, getting-prize, shop-round, engine-player-leaves
- **Done when:** Tests show a waiting card pauses the turn timer and the shop timer; a last-place card to a full hand holds back the shop and the round start until the choice, then they run; a prize earned with a waiting streak card is drawn after the choice, leaving out the hand as it is then; two waiting cards resume only after both; `resolveIncomingCard` is refused while card details are open; and the game carries on when the player whose card waits leaves, with that player's leftover `prizeDraw` entry cleared.

### screen-lobby

- **Goal:** Wire the lobby screen to the lobby actions, with default player names, and start the game.
- **Covers:** screens.md (lobby, more options)
- **Files owned:** `S/lobby/LobbyScreen.tsx`
- **Depends on:** ui-lobby-players, ui-lobby-settings, ui-lobby-more-options, engine-lobby, engine-lobby-names, engine-create-game, engine-start-round, storage-game-record, tv-connection
- **Done when:** In `pnpm dev` the host adds players, changes settings and starts the game.

### screen-single

- **Goal:** Build the single-screen game: Stage, control line (Cartas sets the `cardPlay` panel), clicked or typed letters, typed word guess, pass, pause, round end, next round and the ticker.
- **Covers:** screens.md (setups, single-screen layout, word guess), rules.md
- **Files owned:** `S/single/SingleScreen.tsx`, `S/single/moments/{turn,roundEnd}.tsx`
- **Depends on:** ui-stage, ui-player-panel, ui-streak-tray, ui-stage-footer, ui-round-info, ui-word, ui-word-guess-input, ui-host-controls, ui-round-end, engine-call-letter, engine-guess-word, engine-pass-turn, engine-next-round, engine-host-pause, engine-card-details, engine-public-view, storage-game-record, app-ticker, app-shortcuts, app-animations, anim-kit
- **Done when:** From a sample game in a story, a group plays full rounds with letters, guesses and scores. With screen-lobby and single-fallbacks merged, the same works from the lobby in `pnpm dev`.

### single-fallbacks

- **Goal:** Give the single screen minimal after-miss, incoming card, card details, menu and podium moments that can always be closed.
- **Covers:** screens.md (card details, round end and podium), cards.md (hand rules)
- **Files owned:** `S/single/moments/{afterMiss,incomingCard,cardDetails,menu,podium}.tsx`, `S/single/moments/shop.tsx`, `src/components/GameMenu/GameMenu.tsx` and its stories (an optional `switchBlocked` prop), `src/i18n/pt-BR/ui-game-menu.ts`
- **Depends on:** engine-end-game, engine-play-again, engine-after-miss-window, engine-incoming-card, engine-card-details, engine-host-pause
- **Done when:** Stories from sample states show after-miss declines, incoming card keeps the hand, details and menu close, and the podium lists the winners and goes back to the lobby.

### screen-tv

- **Goal:** Build the read-only TV tab: Stage, the turn moment, "Já vai começar" during the lobby and the heartbeat. It never writes the game record.
- **Covers:** screens.md (setups, startup), technical.md (TV presence)
- **Files owned:** `S/tv/TvScreen.tsx`
- **Depends on:** ui-stage, ui-player-panel, ui-streak-tray, ui-stage-footer, ui-word, ui-round-info, ui-startup, anim-startup, engine-public-view, storage-game-record, tv-connection, app-animations, app-ticker (`useNow` only), anim-kit
- **Done when:** A tab with `?view=tv` follows a sample game and never shows a hidden letter, and tv-connection's reader in another tab shows connected.

### screen-admin

- **Goal:** Build the admin panel with the turn moment: word, players, keyboard, Acertou and Errou, pass, pause, Jogar, Abrir TV, TV status, the ticker and the `useAdminShortcuts` call.
- **Covers:** screens.md (admin panel, admin layout, setups)
- **Files owned:** `S/admin/AdminScreen.tsx`, `S/admin/moments/turn.tsx`, `S/admin/rowNote.ts`
- **Depends on:** ui-admin-header, ui-admin-turn-controls, ui-player-panel, ui-streak-tray, ui-word, engine-public-view, storage-game-record, tv-connection, app-ticker, engine-call-letter, engine-guess-word, engine-pass-turn, engine-host-pause, engine-play-card, engine-card-details, app-animations
- **Done when:** From a sample split-mode game, the host takes turns until the word is complete.

### anim-letter

- **Goal:** Animate a correct letter, a wrong letter and a letter with a star.
- **Covers:** design `animations` (Na vez)
- **Files owned:** `AN/anim-letter.tsx`
- **Depends on:** ui-word, ui-alphabet, ui-player-panel, app-animations, anim-kit, engine-event-details
- **Done when:** Stories play the three scenes with the reference timing.

### anim-earn-card

- **Goal:** Animate earning a card and earning one with a full hand.
- **Covers:** design `animations` (Na vez)
- **Files owned:** `AN/anim-earn-card.tsx`
- **Depends on:** ui-player-panel, ui-incoming-card, app-animations, anim-kit
- **Done when:** Stories play both scenes.

### anim-attack-defend

- **Goal:** Animate an attack that hits, a Shield and a Capture.
- **Covers:** design `animations` (Ataque)
- **Files owned:** `AN/anim-attack-defend.tsx`
- **Depends on:** ui-attack-countdown, app-animations, anim-kit
- **Done when:** Stories play the three scenes.

### anim-attack-redirect

- **Goal:** Animate a Reverse and a Deflect.
- **Covers:** design `animations` (Ataque)
- **Files owned:** `AN/anim-attack-redirect.tsx`
- **Depends on:** ui-attack-countdown, app-animations, anim-kit
- **Done when:** Stories play both scenes.

### anim-round-end

- **Goal:** Animate the three round endings, with the last-place card.
- **Covers:** design `animations` (Rodada)
- **Files owned:** `AN/anim-round-end.tsx`
- **Depends on:** ui-round-end, ui-stage, app-animations, anim-kit, engine-event-details
- **Done when:** Stories play the three scenes.

### anim-podium

- **Goal:** Animate the podium and the podium with a tie.
- **Covers:** design `animations` (Rodada)
- **Files owned:** `AN/anim-podium.tsx`
- **Depends on:** ui-podium, app-animations, anim-kit
- **Done when:** Stories play both scenes.

### anim-shop

- **Goal:** Animate buying a card, a full hand, buying a defense. Skipping is anim-shop-skip.
- **Covers:** design `animations` (Loja)
- **Files owned:** `AN/anim-shop.tsx`
- **Depends on:** ui-shop, app-animations, anim-kit, engine-event-details
- **Done when:** Stories play the four scenes.

### ui-admin-choice

- **Goal:** Show the admin's center for a choice: the defense countdown, the shop (with Voltar back to the options) and the full-hand discard, built from the big option button lifted out of `C/AfterMissPrompt/`.
- **Covers:** screens.md (admin layout), cards.md (hidden defenses, hand rules), getting-cards.md (card shop), design `host-panel`
- **Files owned:** `C/AdminChoice/`, `C/AfterMissPrompt/` (the option button moves to `C/AdminChoice/`)
- **Depends on:** ui-after-miss-prompt, ui-shop, ui-incoming-card, ui-attack-countdown
- **Done when:** Stories cover the countdown with one and two defenses and at zero, the shop at the option step and after choosing (with Voltar), a full-hand discard, and the after-miss prompt looking the same with the shared button.

### ui-steal-picker

- **Goal:** Show the Card Steal choice in every view: the target's hand, with face-down cards and cards the thief already holds not clickable.
- **Covers:** cards.md (Card Steal)
- **Files owned:** `C/StealPicker/`
- **Depends on:** ui-card
- **Done when:** Stories cover a hand with a face-down defense, a card the thief already holds, an empty choice and the TV view only.

### ui-position-picker

- **Goal:** Make the WordBoard's hidden tiles clickable for X-Ray and any other card that picks a position.
- **Covers:** cards.md (X-Ray)
- **Files owned:** `C/WordBoard/WordBoard.tsx`, `C/WordBoard/variants.ts` (an optional tile click)
- **Depends on:** ui-word-guess-input
- **Done when:** Stories cover clickable hidden tiles, revealed tiles and spaces not clickable, and a long phrase.

### engine-event-details

- **Goal:** Add the details the animations need to engine events: `points` on `letterRevealed`, `discardedIndex` on `shopBought`, and `revealed` (positions still hidden) on `roundEnded`.
- **Covers:** Animations show the real points under Curse and Double
- **Files owned:** `E/types.ts`, `A/callLetter.ts`, `K/x-ray.ts`, `E/round.ts`, `A/shopBuy.ts` and their tests, `E/view.test.ts` (one hand-built event)
- **Depends on:** engine-call-letter, shop-buy
- **Done when:** The three fields exist, are filled by every path that fires the event, pass through the public view unchanged, and have tests.

### anim-kit

- **Goal:** Give the animations one shared layer and helpers: `Animations` draws a click-through box holding a centred, zoomed 1920×1080 canvas; shared timing and placement helpers in `AN/motion.ts`.
- **Covers:** Animations line up with the stage on every screen
- **Files owned:** `AN/index.tsx`, `AN/motion.ts` (new), `AN/anim-startup.tsx`
- **Depends on:** app-animations, anim-startup, engine-event-details
- **Done when:** `Animations({ view })` keeps its signature, anim-startup uses the shared helpers, stories show the layer over a stage.

### responsive-fit

- **Goal:** Fit every board to the window's shape: one shared fit hook; the stage widens on screens wider than 16:9, and the admin panel and lobby grow on both axes, so edges reach the window instead of leaving bands. No mobile.
- **Covers:** technical.md (Screen sizes, new), design README (Screens), owner request of 2026-12-17
- **Files owned:** `src/hooks/useFit.ts` (new), `src/hooks/fitCheck.ts` (new, story helper), `C/Stage/`, `C/StageFooter/variants.ts`, `C/CardDetails/variants.ts`, `C/IncomingCard/variants.ts`, `C/Shop/variants.ts`, `C/Podium/variants.ts`, `C/Podium/Podium.tsx` (the rays' `left`), `C/RoundEnd/variants.ts`, `C/Startup/Startup.tsx` (the fit only), `AN/index.tsx` (the fit only), `AN/index.stories.tsx`, `AN/anim-{podium,round-end,shop,earn-card,attack-redirect}.tsx` (the full-stage copies' wrapper only) and their `.stories.tsx`, `S/admin/AdminScreen.tsx`, `S/admin/AdminScreen.stories.tsx`, `S/lobby/LobbyScreen.tsx`, `S/lobby/LobbyScreen.stories.tsx`, `.storybook/preview.ts`, `docs/scope/technical.md`, `docs/design/README.md`
- **Depends on:** anim-kit, anim-podium, anim-round-end, anim-shop, anim-earn-card, anim-attack-redirect, screen-single, screen-tv, screen-admin, screen-lobby, single-fallbacks
- **Done when:** No file copies the fit any more. Viewport stories for the stage, admin and lobby at 1024×768, 1280×800, 1366×768, 1440×900 and 2560×1080 pass a play that finds no bands inside the range and nothing outside the board. The five animation scenes with full-stage copies play at 2560×1080 with no seam. At 1920×1080 (stage) and 1440×900 (admin, lobby) every existing story looks the same as before.
