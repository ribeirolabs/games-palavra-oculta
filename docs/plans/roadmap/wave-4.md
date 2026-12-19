# Wave 4

Abbreviations and rules: [roadmap](../roadmap.md).

## Done

### engine-player-status

- **Goal:** Type change: drop `Player.status` and the `playerReturns` action, since a player who leaves is removed from `players`; `E/round.ts` stops filtering on it. Merges first in wave 4, and the other wave-4 engine tasks rebase on it. Runs alone: no other task that owns `E/types.ts` runs with it.
- **Covers:** screens.md (player leaves)
- **Files owned:** `E/types.ts`, `E/round.ts` (the `status` filter), the `status` field in `A/lobby.ts`, `A/playerJoins.ts`, `A/createGame.ts` and `src/fixtures/index.ts`, the `Player` literals in existing tests
- **Depends on:** foundation
- **Done when:** `pnpm typecheck` passes, nothing in `src/` mentions `status: "playing"` or `playerReturns`, and the round-state tests still pass.

### engine-choice-types

- **Goal:** Type change: an `incomingCard` pause reason for the full-hand choice; `CardDetails` and `openCardDetails` that can point at a hand card, a card waiting for a full-hand choice or the countdown's attack card; and a marker for a step held back by a full-hand choice (the prize draw, the rest of the next-round sequence). `A/cardDetails.ts` opens all three kinds. Also the optional shared fields: `roundsLeft` on `CardPlay` and `Attack` (filled by `playCard`, shown in the attack card's details), `missed` on the `afterMiss` phase, `by` on a `completed` round end, `shopChoose` with a `null` option, `PublicView.afterRound`, and a `CardDefinition.mark` hook that the view turns into `cursed` and `blocked` on each `PublicPlayer`. Runs after engine-player-status, never alongside it.
- **Covers:** cards.md (hand rules), screens.md (card details), getting-cards.md (both cards)
- **Files owned:** `E/types.ts`, `A/cardDetails.ts`, `A/playCard.ts` (the `const play` line), `E/view.ts` (the `cardDetails` field and the players' `cursed` and `blocked`)
- **Depends on:** engine-player-status, engine-card-details, engine-public-view
- **Done when:** Type tests show the new reason, the three detail kinds, the held-back marker and the new optional fields. Tests show details open on a waiting card and on the attack card (a Toll with its rounds left), a face-down waiting defense opens as "a defense" in every view, a played card keeps its rounds left, and a card's `mark` hook marks a player cursed or blocked.

### engine-pause-gate

- **Goal:** One check in `reduce`: while the `manual`, `menu` or `peek` reason is on, refuse player actions (`callLetter`, `guessWord`, `judgeGuess`, `playCard`, `chooseTarget`, `choosePosition`, `chooseLetter`, `chooseSteal`, `chooseRedirectTarget`, `playDefense`, `letAttackThrough`, `declineAfterMiss`, `resolveIncomingCard`, `shopChoose`, `shopBuy`, `shopSkip`). Host actions, `setPause`, card details, `timerExpired` and `undo` still pass. Merges before engine-call-letter, engine-guess-word and shop-buy.
- **Covers:** rules.md (turns)
- **Files owned:** `E/reduce.ts`, `A/shopSkip.test.ts` and `E/reaction.edge.test.ts` (the tests that act during the host's pause)
- **Depends on:** scaffold-engine, engine-host-pause
- **Done when:** Tests show each player action refused under each of the three reasons and accepted under `cardDetails`, `reaction` and `afterMiss`, and `setPause`, `passTurn`, `endGame` and `timerExpired` pass while paused. `reduce.ts` exports the locking reasons (`heldByHost`) for the screens.

### engine-lobby-names

- **Goal:** One name rule (`E/names.ts`) for the lobby and for joining: names clash ignoring case, accents and all spaces, and are saved with the ends trimmed and repeated spaces squeezed to one. Reuses the accent folding in `E/word.ts`. `canStartGame` also refuses more than 8 players.
- **Covers:** screens.md (lobby, player joins)
- **Files owned:** `E/names.ts`, `A/lobby.ts` (`nameIsFree`, `canStartGame`, adding and renaming), `A/playerJoins.ts`
- **Depends on:** engine-player-status (same files), engine-word
- **Done when:** Tests show "Ana Lu", "analu" and "Aná Lu" clash in the lobby and on joining, " Ana Lu " is saved as "Ana Lu", and a lobby of 9 can't start.

### engine-call-letter

- **Goal:** Call a letter: score its positions, keep or pass the turn, add to the streak, hand reveals to getting, apply the wrong-letter limit and end the round when the word is complete.
- **Covers:** rules.md (turns, scoring, streaks)
- **Files owned:** `A/callLetter.ts`
- **Depends on:** engine-word, engine-turn-order, engine-round-state, scaffold-engine, engine-pause-gate, engine-choice-types
- **Done when:** Tests cover accents, a repeated letter, a removed or banned letter refused, the limit reached, the streak, a letter refused while card details are open, and the completing letter, whose `completed` round end names its player (`by`).

### engine-guess-word

- **Goal:** Guess the word, marked right or wrong by the host in split mode or typed and checked in single mode, scoring double the hidden letters.
- **Covers:** rules.md (turns, scoring, round end, streaks), screens.md (setups)
- **Files owned:** `A/guessWord.ts`
- **Depends on:** engine-word, engine-turn-order, engine-round-state, scaffold-engine, engine-pause-gate
- **Done when:** Tests cover the 10-letter example, accent-free typing, a host-marked guess, the limit putting a player out, the last player out, a guess refused while card details are open, a correct guess adding 1 to the streak and carrying it into the next round, and the Cut In guess (a hit wins the round for the guesser, a miss counts for them and the turn goes on).

### engine-pass-turn

- **Goal:** Let the host pass the turn (timer at zero, or a letter-limited player) without counting a wrong letter.
- **Covers:** rules.md (turns)
- **Files owned:** `A/passTurn.ts`
- **Depends on:** engine-turn-order
- **Done when:** Tests show the streak resets and the wrong-letter count doesn't change.

### engine-next-round

- **Goal:** After a round, end the game by its mode, or count down rare cards → last-place card → shop → round start (which raises `roundNumber`; the getting rules read the upcoming round as `roundNumber + 1`). While a full-hand choice waits, it stops before the shop or round start and leaves the `shopOrRoundStart` held-back entry (engine-resume-after-choice carries on), and removes only that entry when it carries on. Also fills the TV's round-end info in the view (`afterRound`: who gets the last-place card, through `lastPlaceRecipients()` pulled out of `G/last-place.ts`, and whether the podium comes next). `beforeRound` in `G/index.ts` is left unused, for a later clean-up.
- **Covers:** rules.md (game end), getting-cards.md (last place, shop: when), cards.md (hand rules)
- **Files owned:** `A/nextRound.ts`, `E/view.ts` (the `afterRound` field only), `G/last-place.ts` (`lastPlaceRecipients`)
- **Depends on:** engine-start-round, engine-end-game, engine-round-state, shop-round, getting-last-place, engine-expiry, scaffold-engine, engine-choice-types
- **Done when:** Tests cover rounds, points (the round is finished first), endless, the order with the shop on, a rare card from last place or the shop keeping all 3 rounds, a last-place card to a full hand stopping before the shop, a stray `prizeDraw` entry neither holding the round back nor being removed, and the round-end view naming the last-place players and the podium.

### engine-after-miss-window

- **Goal:** Pause after a miss when the player holds an after-miss card, with its own pause reason, and let them decline.
- **Covers:** cards.md (hand rules, Second Chance)
- **Files owned:** `E/afterMiss.ts`, `A/declineAfterMiss.ts`
- **Depends on:** engine-turn-order, scaffold-engine, engine-pause-gate, engine-choice-types
- **Done when:** Tests show no pause without such a card or after a miss that puts the player out, Second Chance and Banned Letter offered in one pause (playing one closes it), the pause naming the missed letter (`missed`, from the `letterMissed` event), declining passes the turn, and declining waits for the host's pause to end. At zero the pause waits for the host, who plays the card or moves on (cards.md).

### engine-choose-target

- **Goal:** Choose an attack's target, then open the defense window or resolve the attack. Players who are out of the round can be picked unless the card's own limit refuses them (Toll).
- **Covers:** cards.md (hidden defenses: choosing a target, hand rules)
- **Files owned:** `A/chooseTarget.ts`
- **Depends on:** engine-play-card, engine-reaction-window, engine-choice-types
- **Done when:** Tests show the window opens only for a target with a defense (an out player can still defend), an out player can be picked, a card's own target rule can refuse a player, and the attack keeps the played card's `roundsLeft`.

### engine-card-choice

- **Goal:** Resolve the choosing steps a played card opens: `choosePosition`, `chooseLetter` and `chooseSteal` put the phase back to `turn` and call the card's `play(state, play, meta, choice)`, then run `roundOver`/`closeRound` (X-Ray can finish the word).
- **Covers:** cards.md (hand rules, X-Ray, Banned Letter, Card Steal)
- **Files owned:** `A/chooseCard.ts`
- **Depends on:** engine-play-card, engine-round-state, engine-card-play-meta
- **Done when:** Tests with fake cards show each choice reaches `play` with its choice and the action's meta, a choice outside its own choosing phase is refused, and a reveal of the last hidden letters closes the round as `completed`.

### engine-attack-redirect

- **Goal:** Treat a reversed or deflected attack as a new attack with its own countdown, until the chain ends.
- **Covers:** cards.md (chaining)
- **Files owned:** `E/redirect.ts`, `A/chooseRedirectTarget.ts`
- **Depends on:** engine-reaction-window
- **Done when:** Tests show a chain of three ends, and every link reveals the new target's defenses.

### engine-player-leaves

- **Goal:** Remove a player from the game entirely (turn order, scoreboard, podium), discard their cards, and pass the turn if it was theirs. If they hold `round.startingPlayer`, move it back one seat, so the next round starts with the player who sat after them. They can only come back by joining. What pointed at them ends as screens.md says: they drop off a target list, an attack aimed at them ends and its card goes back to its player with its rounds left, an attack they played, sent on or deflected earlier (`attack.from` or a chain link) ends and is discarded, their waiting card goes with their hand, their shop turn is skipped for free, and effects they cast or carry end. The round ends as usual if everyone left is out. Refused when only two players are left.
- **Covers:** screens.md (player leaves)
- **Files owned:** `A/playerLeaves.ts`
- **Depends on:** engine-turn-order, engine-player-status, engine-round-state, engine-reaction-window, shop-round, engine-choice-types
- **Done when:** Tests cover leaving on their own turn and on someone else's, while picked as a target, as the target (a returned Toll keeps its rounds left), as the attacker and as a deflector of a countdown, with a card waiting, on their shop turn, with a Curse or banned letter in play, the round ending when everyone left is out, and the refusal with two players.

### engine-play-again

- **Goal:** Leave the podium with play again (same players and settings) or back to lobby.
- **Covers:** screens.md (round end and podium)
- **Files owned:** `A/playAgain.ts`, `A/backToLobby.ts`
- **Depends on:** engine-create-game, engine-start-round, engine-choice-types
- **Done when:** Tests show play again resets scores and hands, keeps the used words (owner decision 30), clears `heldBack` and starts a round, and back to lobby keeps the players and settings and resets the used words.

### getting-prize

- **Goal:** Give an Advantage card for revealing the prize position, unless X-Ray revealed it. With a streak card on the same letter, the streak card comes first; if it waits for a full-hand choice, the prize draw is held back as a `{ kind: "prizeDraw", player }` entry (engine-resume-after-choice draws it).
- **Covers:** getting-cards.md (prize position, both cards)
- **Files owned:** `G/prize.ts`
- **Depends on:** engine-deck, engine-incoming-card, getting-streak, scaffold-engine, engine-choice-types
- **Done when:** Tests cover the 60/30/10 weights, never an attack or defense, no card for a sample reveal marked as X-Ray, both cards when the letter also completes a streak, and the prize draw held back when the streak card waits.

### shop-buy

- **Goal:** Choose (`shopChoose`) and buy (`shopBuy`) a mystery option: pay the price, never overspend, and discard only once the purchase goes through. `shopChoose` with `null` goes back to the option step (the admin's Voltar).
- **Covers:** getting-cards.md (cost, mystery, full hand, prices)
- **Files owned:** `A/shopBuy.ts` (handles `shopChoose` and `shopBuy`)
- **Depends on:** engine-deck, engine-incoming-card, shop-round, engine-pause-gate, engine-choice-types
- **Done when:** Tests show common and uncommon never give a defense, a purchase is refused without enough points, going back clears the option, and skipping at the discard keeps the hand.

### card-shield

- **Goal:** Implement Shield: cancel an attack.
- **Covers:** cards.md
- **Files owned:** `K/shield.ts`
- **Depends on:** engine-reaction-window
- **Done when:** Tests with a sample attack card show the attack is cancelled and the Shield is used up.

### card-capture

- **Goal:** Implement Capture: cancel an attack and keep the attack card, with its rounds left if rare. The Capture played leaves room, so there is never a full-hand choice. A card already held is discarded and the attack is still cancelled.
- **Covers:** cards.md
- **Files owned:** `K/capture.ts`
- **Depends on:** engine-reaction-window, engine-incoming-card, engine-choice-types
- **Done when:** Tests show the attack is cancelled and the card goes into the hand, a rare card keeps its count, a card already held is discarded, and no full-hand choice opens.

### storage-undo

- **Goal:** Keep a history of states in Dexie, and make `useGame` catch `dispatch({ type: 'undo' })` and restore the state before the last action, with `events: []` so no animation replays. When `reduce` returns the same object, add no history entry, and pausing, the menu, the peek and card details add none either. Countdowns come back with the time they had left. The history is cleared when a new game is created.
- **Covers:** screens.md (undo), technical.md (engine)
- **Files owned:** `src/storage/history.ts`, `src/storage/useGame.ts`, `src/storage/db.ts`
- **Depends on:** storage-game-record
- **Done when:** A story dispatches twice, then `undo`, and both tabs show the state from before the last dispatch, with the restored state's `lastAction` naming what came before. Undo after a pause skips it, a restored countdown has the time it had left, undo goes back across a round end, and starting a new game empties the history.

### screen-startup

- **Goal:** Wire the startup screen: render `StartupIntro` (anim-startup), and any key or Jogar opens the lobby.
- **Covers:** screens.md (startup)
- **Files owned:** `S/startup/StartupScreen.tsx`
- **Depends on:** ui-startup, storage-game-record, engine-lobby, anim-startup
- **Done when:** Opening the app shows the startup screen, and a key press opens the lobby.

### ui-player-panel

- **Goal:** Show the player panel: score (largest), points this time, mini hand, counters, timer, a slot for the streak tray, and the current, next, out, blocked and cursed states, in TV and admin layout.
- **Covers:** technical.md (timer on the TV), design `tv-round`, `host-panel`
- **Files owned:** `C/PlayerPanel/`
- **Depends on:** ui-turn-timer, ui-card, engine-choice-types
- **Done when:** Stories cover each state and eight players.

### ui-stage-footer

- **Goal:** Show the footer with the alphabet and the current player's three card slots on either side of a diagonal.
- **Covers:** technical.md (footer on the TV)
- **Files owned:** `C/StageFooter/`
- **Depends on:** ui-alphabet, ui-card
- **Done when:** Stories cover a full hand, an empty hand, a face-down defense and a banned letter.

### ui-card-details

- **Goal:** Show the card details band: the big card, owner, rules and expiry, over a dark backdrop.
- **Covers:** screens.md (card details), design `tv-card-details`
- **Files owned:** `C/CardDetails/`
- **Depends on:** ui-card
- **Done when:** Stories cover an attack, a rare card with rounds left and a face-down defense.

### ui-target-picker

- **Goal:** Show the target choice: the attack card on the left, the players with cards and score on the right, out players dimmed, and players the caller marks unavailable not clickable.
- **Covers:** cards.md (choosing a target)
- **Files owned:** `C/TargetPicker/`
- **Depends on:** ui-card, engine-choice-types
- **Done when:** Stories cover a dimmed player who is out, a player unavailable for this attack (already blocked, for Block) and the TV view only.

### ui-attack-countdown

- **Goal:** Show the defense countdown: the attack and the defenses on either side of a diagonal, the ring and the word.
- **Covers:** cards.md (countdown screen), design `tv-attack`
- **Files owned:** `C/AttackCountdown/`
- **Depends on:** ui-card, ui-countdown-ring
- **Done when:** Stories cover one defense, two defenses, zero and a chained attack.

### ui-after-miss-prompt

- **Goal:** Show the pause after a miss, with the after-miss card and its countdown.
- **Covers:** cards.md (Second Chance), design `single-screen`, `host-panel`
- **Files owned:** `C/AfterMissPrompt/`
- **Depends on:** ui-card, ui-countdown-ring
- **Done when:** Stories cover Second Chance and Banned Letter.

### ui-incoming-card

- **Goal:** Show an earned card first, then the choice of which of the four to discard.
- **Covers:** cards.md (hand rules)
- **Files owned:** `C/IncomingCard/`
- **Depends on:** ui-card
- **Done when:** Stories cover an earned card, a full hand and a face-down defense coming in.

### ui-shop

- **Goal:** Show the shop: four mystery options with price and score after buying, the hand, Skip, the timer and the full-hand discard.
- **Covers:** getting-cards.md (card shop), design `tv-shop`
- **Files owned:** `C/Shop/`
- **Depends on:** ui-card, ui-countdown-ring
- **Done when:** Stories cover an option that costs too much, a full hand and a defense coming in face down.

### ui-round-end

- **Goal:** Show the round end: the revealed word and one pedestal per player, for a guess, a completed word and nobody.
- **Covers:** rules.md (game end), design `tv-round-end`
- **Files owned:** `C/RoundEnd/`
- **Depends on:** ui-pedestal, ui-word, engine-choice-types, engine-next-round
- **Done when:** Stories cover the three endings and eight players.

### ui-podium

- **Goal:** Show the podium with places, scores, gold, silver and bronze, play again and back to lobby.
- **Covers:** rules.md (game end), design `tv-round-end`
- **Files owned:** `C/Podium/`
- **Depends on:** ui-pedestal
- **Done when:** Stories cover one winner, a tie for first and eight players.

### ui-word-guess-input

- **Goal:** Show the guess input that fills only the missing letters on the word.
- **Covers:** screens.md (single-screen word guess)
- **Files owned:** `C/WordGuessInput/`, `C/WordBoard/WordBoard.tsx` and `C/WordBoard/variants.ts` (an optional `guess` on the stage look)
- **Depends on:** ui-word
- **Done when:** Stories cover empty, partly filled and full, with a phrase.

### ui-admin-turn-controls

- **Goal:** Show the admin's turn center: timer, pause, pass, keyboard, Acertou and Errou, and a Jogar button per playable card.
- **Covers:** screens.md (admin layout, keyboard), design `host-panel`
- **Files owned:** `C/AdminTurn/`
- **Depends on:** ui-alphabet, ui-card, ui-countdown-ring, engine-pause-gate
- **Done when:** Stories cover the turn, the timer at zero, a banned letter and a face-down card with no Jogar.

### anim-startup

- **Goal:** Animate the startup screen.
- **Covers:** design `animations` (Abertura)
- **Files owned:** `AN/anim-startup.tsx`, `C/Startup/Startup.tsx`
- **Depends on:** ui-startup
- **Done when:** A story plays it with the reference timing.
