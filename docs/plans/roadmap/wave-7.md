# Wave 7

Abbreviations and rules: [roadmap](../roadmap.md).

## Order

These share files, so they run one after another:

- `S/single/moments/turn.tsx`: `wire-card-play`, then `ui-single-paused`, then `single-typing-paused`, then `single-guess-line`. The last two also share `C/HostControls/`.
- `S/admin/AdminScreen.tsx`: `ui-cut-in-judging`, then `wire-game-menu`.

- `S/single/moments/incomingCard.tsx`, `position.tsx` and `bannedLetter.tsx`: `single-undo-everywhere`, then `ui-single-paused`.

- `S/single/moments/fallbacks.stories.tsx` and `src/i18n/pt-BR/single-fallbacks.ts`: `wire-game-menu` and `wire-podium` are merged, so `wire-shop` rebases on them. The Podium stories left the first, and `playAgain` and `backToLobby` moved from the second to `wire-podium.ts`.
- `S/single/moments/cardPlay.stories.tsx`: `ui-single-paused` and `ui-double-waiting` edit different stories.
- `AN/index.tsx`: `engine-double-waiting`, `ui-double-waiting` and `anim-shop-skip` (wave 8) edit different lines.

`wire-card-play` doesn't wait for `ui-control-line-fit`'s design answer.

## To do

### engine-bet-events

- **Goal:** The engine says when a bet is played and how it ended (`allOrNothingPlayed`, `allOrNothingEnded`), and the next clock waits for the wiped scene. Its own task because it changes `E/types.ts`: no other open task changes that file until it merges.
- **Covers:** cards.md (All or Nothing), owner decisions 100, 177 and the wiped-scene wait of 2026-12-20
- **Files owned:** As in its plan, `docs/plans/engine-bet-events.md`: `E/types.ts`, `K/all-or-nothing.ts`, `K/double.ts`, `K/all-or-nothing.events.test.ts` (new), `A/guessWord.ts` and `E/afterMiss.ts` (the clock's start only), `AN/index.tsx` (two `fileFor` entries), `AN/anim-double.timing.ts` (`DROP` only)
- **Depends on:** ui-bet-waiting (merged). Approved and being built
- **Done when:** As its plan says.

### ui-value-icons

- **Goal:** A played Tudo ou nada or Dobro shows its icon beside "Palavra vale" and the host's "Vale", and the bet gets the "×3" badge. Still states only.
- **Covers:** screens.md (Word value), cards.md (All or Nothing, Double), design of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/ui-value-icons.md` (branch anim-all-or-nothing)
- **Depends on:** nothing open. Built on the anim-all-or-nothing branch
- **Done when:** As its plan says.

### anim-word-value

- **Goal:** A played bet or Double lifts and its icon flies to "Palavra vale", which counts up; undoing sends the icon back; the value counts down whenever it falls, except at a round end or a new round's word.
- **Covers:** screens.md (Word value, Undo), cards.md (All or Nothing, Double), design of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/anim-word-value.md` (branch anim-all-or-nothing)
- **Depends on:** ui-value-icons. Built on the same branch, one after the other
- **Done when:** As its plan says.

### anim-all-or-nothing

- **Goal:** How a played Tudo ou nada or Dobro ends, with its icon: tossed to the score when it pays, knocking the round's points off when a miss wipes them, or dropping with the card when unused. On the TV and the single screen. Deletes `AN/anim-double.tsx`.
- **Covers:** cards.md (All or Nothing, Double, Second Chance), screens.md (Word value), design of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/anim-all-or-nothing.md` (branch anim-all-or-nothing)
- **Depends on:** engine-bet-events (built, not merged), ui-value-icons, anim-word-value. New plan approved by the owner on 2026-12-21
- **Done when:** As its plan says.

## Done

### card-toll-combos

- **Goal:** Test Toll counted after Double and after All or Nothing.
- **Covers:** cards.md (Toll)
- **Files owned:** `K/toll.combos.test.ts`
- **Depends on:** card-toll, card-double, card-all-or-nothing
- **Done when:** Tests cover Toll with Double and Toll with All or Nothing.

### ui-cut-in-judging

- **Goal:** Make the admin's Cut In judging screen match `host-panel-cut-in-judging`. The guesser's player row gets the steel-blue left edge (`steel-375`) and a blue (`#a9c8dd`, a new theme color) "Chuta agora" note; wire-cut-in set only the note's text (`S/admin/rowNote.ts`). The stopped turn ring (37 px with a 16 px number, owner, 2026-12-20; sized by ui-admin-moments-smaller) gets a grey (`iron-480`) arc and a brass (`brass-305`) number.
- **Covers:** cards.md (Cut In), design `host-panel-cut-in-judging`
- **Files owned:** `C/PlayerPanel/` (a guessing look for the admin row), `S/admin/AdminScreen.tsx` (the rows' look during `cutInGuess` only), `C/CountdownRing/` (the grey and brass look), `S/admin/moments/cutIn.tsx` (the ring only), `src/theme/colors.css` (the `#a9c8dd` token only)
- **Depends on:** wire-cut-in, wire-card-position (same file), ui-player-panel, ui-countdown-ring, ui-admin-smaller (same files), ui-admin-moments-smaller (same files)
- **Done when:** The `Screens/Admin/CutIn` `Guess` story matches `host-panel-cut-in-judging`: Davi's row has the steel-blue edge and the blue "Chuta agora", Nina's keeps the gold edge and "Em pausa", and the ring is 37 px with a grey arc and a brass 16 px number. New `PlayerPanel` and `CountdownRing` stories show the guessing row and the new ring look; the other rows and the `xs` ring look as before.

### single-undo-everywhere

- **Goal:** Give every single-screen choice moment the Desfazer action and Ctrl/Cmd Z, as wire-undo did for the turn: the pause after a miss first (`turn.tsx` returns null there today), then the incoming card and the target, position, steal and letter picks. Not the round end or the podium, which show no button (Ctrl/Cmd Z still undoes there, owner decision 94). Owner decision 116. In the pause after a miss, the control bar also gets the gold top line the design draws (`tone="gold"`, which `HostControls` already has).
- **Covers:** screens.md (Undo), owner decision 116, design `single-screen` ("Pausa depois de um erro")
- **Files owned:** `S/single/moments/afterMiss.tsx`, `incomingCard.tsx`, `target.tsx`, `position.tsx`, `steal.tsx` and `bannedLetter.tsx` (the Desfazer entry and its key only, plus the bar's tone in `afterMiss.tsx`), using `src/screens/undo.ts`, and `S/single/undoAction.tsx` (new, the shared Desfazer action)
- **Depends on:** wire-undo, wire-after-miss, wire-incoming-card, wire-card-target, wire-card-position, wire-card-steal, wire-card-letter (same files)
- **Done when:** Stories show Desfazer in each of those moments' control lines, and Ctrl/Cmd Z undoes from each; the round end and the podium still show none. The pause after a miss has the gold top line.

### wire-card-play

- **Goal:** Cartas opens the first playable card in the existing card details, which get a "Jogar" button that dispatches `playCard`; then let the target, position and steal moments take over. There is no Cartas panel. While a card is open, the Cut In offer hides, so a digit key 4 to 9 can't start a Cut In by accident. No new keys or key chips (owner decision 136).
- **Covers:** cards.md (hand rules, card list, Cut In), screens.md (single-screen layout), design `single-screen`, wire-cut-in's follow-ups (Cut In offer hidden under Cartas; owner asked for them as roadmap tasks, 2026-12-18)
- **Files owned:** `S/single/moments/turn.tsx` (what shows and which keys work while a card is open, and the Cartas action, only), `S/single/moments/cardDetails.tsx`, `S/single/TurnControls.tsx`, `src/screens/moment.ts`, `S/single/moments/cardPlay.stories.tsx`
- **Depends on:** screen-single, engine-play-card, ui-card-details, ui-alphabet, wire-card-target, wire-card-position, wire-card-steal, card-remove-letters, card-double, card-extra-life, card-all-or-nothing, card-pressure, card-x-ray, card-block, card-steal, wire-cut-in, admin-space-pause (same file)
- **Done when:** In single mode, Double, Extra Life, All or Nothing, Pressure and Block (each on a player with no defense), Remove 1 and 3 Letters, X-Ray and Card Steal all play from Cartas, and removed letters show on the alphabet. With a card open at a turn's start, the Cut In tabs are gone and 4 to 9 send nothing; closing the card brings the offer back.

### wire-reaction

- **Goal:** Wire the defense countdown, including the Deflect target and chains. Clicking the countdown's attack card opens its details.
- **Covers:** cards.md (hidden defenses, chaining)
- **Files owned:** `{3}/reaction.tsx`, `C/TargetPicker/` (the number chip of a redirect row, a disabled Cancelar on the stage, and "Atacou" on the attacker's tile in a Deflect pick), `src/i18n/pt-BR/ui-target-picker.ts` (if needed)
- **Depends on:** screens, ui-attack-countdown, ui-target-picker, engine-attack-redirect, card-block, card-deflect, card-reverse, wire-card-target, ui-admin-choice, wire-card-details, ui-admin-moments-smaller, single-undo-everywhere (single-screen steps only)
- **Done when:** A Block, then Deflect, then Reverse chain plays out from the admin in split mode, and from a sample state in single mode. Its admin moment uses `C/AdminMoment/`. Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds.

### wire-game-menu

- **Goal:** Wire the Partida menu: remove a player (not when only two are left), add one, switch mode (to split behind a warning like the peek's), see the word, pause or continue (one button, both screens, decision 145) and end the game, replacing the single-screen fallback. Closing the word peek goes back to the menu with the clock still stopped, and "Ver a palavra" is enabled only while a word is in play (decisions 143 and 144). On the single screen an open word peek covers it (`isCovered(view)`), so one Esc doesn't close both.
- **Covers:** screens.md (corrections, mode switch, seeing the word)
- **Files owned:** `S/single/moments/menu.tsx`, `S/admin/moments/menu.tsx`, `S/admin/AdminScreen.tsx` (the `onOpenMenu` line, `relative` on the `columns` slot and removing `noop`), `C/GameMenu/` (the Esc chip, initial focus, scrolling, disabled states and the pause button), `src/screens/gameMenu.ts` (new), `C/CardDetails/CardDetails.tsx` (one prop on `CardDetailsClose`, which draws the chip), `S/lobby/LobbyScreen.tsx` (exporting `SplitWarning`, with two optional props), `S/single/moments/fallbacks.stories.tsx`, `src/i18n/pt-BR/single-fallbacks.ts`, `S/admin/moments/cardDetails.tsx` (hiding the close button's Esc chip under the menu only)
- **Depends on:** screen-single, screen-admin, ui-game-menu, wire-peek-word, engine-player-leaves, engine-player-joins, engine-mode-switch, engine-end-game, engine-host-pause, ui-cut-in-judging (same file), ui-admin-smaller (same file), ui-admin-moments-smaller (same files)
- **Done when:** Each item works mid-game in both modes, the timer pauses while the menu is open, "see the word" opens the peek, switching to split shows the warning first, and Tirar is disabled with two players. Its keys and `inert` check only for the word peek, not `isCovered(view)`, which also counts the menu itself. The admin menu binds no Esc (admin-space-pause), so `GameMenu` hides its Esc chip there. The admin `CardDetailsClose` hides its Esc chip under the menu too, where Esc is unbound. Under the host's pause, the after-a-miss choice, Cut In judging and the defense countdown have no Continuar, so the menu's button is how the host resumes there.

### wire-podium

- **Goal:** Show the podium in all views, with play again and back to lobby, replacing the single-screen fallback. On the single screen an open word peek covers it (`isCovered(view)`), so one Esc doesn't close both.
- **Covers:** rules.md (game end), screens.md (round end and podium)
- **Files owned:** `{3}/podium.tsx`. The admin moment uses `C/AdminMoment/` (`AdminCenter` is gone). The admin podium has no design yet: ask design for a frame first
- **Depends on:** screens, ui-podium, engine-end-game, engine-play-again
- **Done when:** From a sample state at the last round end, each end mode reaches the podium, and both buttons work. Its keys and `inert` use `isCovered(view)` (`S/single/covered.ts`), so a menu or word peek on top stops them (from wire-peek-word). Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds.

### ui-single-paused

- **Goal:** Under every manual pause (owner decision 97), the single screen's control line follows `single-screen-cut-in-paused`: "Jogo pausado" in the 32 px serif, then the gold "Continuar" with its Espaço keycap beside it, and on the right only Desfazer and the menu (no second Continuar, and no Cartas, Chutar a palavra or Passar a vez). `HostControls` gets a button after the status text. "O tempo está parado" stays where it belongs: the word peek and the card-details status.
- **Covers:** screens.md (single-screen layout), design `single-screen-cut-in-paused`, `single-screen-x-ray-position-paused`, `single-screen-banned-letter-paused`
- **Files owned:** `S/single/moments/turn.tsx` (the paused branch only), `S/single/moments/incomingCard.tsx` (its control line under a manual pause only), `S/single/moments/position.tsx` and `bannedLetter.tsx` (the paused control line only), `S/single/moments/reaction.tsx` (the paused lines only), `S/single/TurnControls.tsx` (the paused branch only), `S/single/moments/target.tsx` and `steal.tsx` (the paused control line only), `S/single/PausedLine.tsx` (new, the shared paused line), `src/fixtures/ui-single-paused.ts` (new), `C/HostControls/` (a button after the status text)
- **Depends on:** picker-space-resume-only (same file), ui-control-line-fit (same files), wire-cut-in, wire-incoming-card (same file), wire-card-position (same file), wire-card-letter (same file), wire-card-play (same file), single-undo-everywhere (same files), wire-reaction (same file)
- **Done when:** The `Screens/Single` `TurnPaused` and `Screens/Single/CutIn` `Paused` stories match the control line of `single-screen-cut-in-paused`, with or without a Cut In offer, and so does the incoming-card choice under a manual pause; the paused X-Ray and Banned Letter picks match their paused frames, with Continuar right after "Jogo pausado"; Continuar and Space resume; the single screen's card details while paused still read "O tempo está parado". The story `components-hostcontrols--no-letters-1200`, which already fails on main (it expects "Desfazer entrada de jogador" at 1200 px and gets "Desfazer"; seen only in headless Chromium, cause unknown), passes, and the `cardOpen` sample in `HostControls.stories.tsx` drops Jogar's Enter chip and its outdated comment about `cardDetails.tsx` (from wire-card-play).

### engine-double-waiting

- **Goal:** The views say which slot a waiting Double came from and how much it multiplies, and events say when one is played or ends outside a letter.
- **Covers:** cards.md (Double, X-Ray, Hand rules), screens.md (card details), owner decisions 105 to 108
- **Files owned:** `E/types.ts`, `E/view.ts`, `K/double.ts`, `A/playCard.ts`, `A/cardDetails.ts`, `AN/index.tsx` (the two new `fileFor` entries only), `A/passTurn.ts`, `E/winners.ts`, `E/choiceTypes.edge.test.ts` (one expected value)
- **Depends on:** card-double, wire-card-play, engine-word-value
- **Done when:** The plan's engine tests pass, the existing Double, X-Ray and Second Chance tests pass unchanged, and no story needs a change to typecheck.

### ui-double-waiting

- **Goal:** A played Double stays in the turn player's hand, lifted, with a gold "×2" or "×4", on the TV, the single screen and the host panel.
- **Covers:** cards.md (Double), screens.md (card details), owner decisions 105 to 108, 133 and 136, design `tv-double-waiting`, `tv-double-waiting-two`, `host-panel-responsive-double` (answers in `inbox/dev/ui-double-waiting.md`)
- **Files owned:** `C/DoubleBadge/` (new), `C/StageFooter/`, `C/AdminTurn/`, `C/PlayerPanel/`, `S/moment.ts`, `S/undo.ts`, `S/single/SingleScreen.tsx` (not its stories), `S/single/moments/cardDetails.tsx` (Jogar only), `S/single/moments/cardPlay.stories.tsx` (`PlaysDouble` only), `S/single/moments/doubleWaiting.stories.tsx` (new), `S/tv/TvScreen.tsx`, `S/admin/moments/turn.tsx`, `S/admin/AdminScreen.tsx` (`onCardClick` only), `AN/anim-letter.tsx` (its `Before` copy only), `AN/anim-earn-card.tsx` (the landing well only), `AN/index.tsx` (`useHiddenCards` only), `src/i18n/pt-BR/ui-double-waiting.ts` (new), `C/StageView/StageView.tsx` (one prop type)
- **Depends on:** engine-double-waiting, wire-card-play, ui-admin-smaller, wire-game-menu
- **Done when:** Stories show one and two waiting Doubles matching both TV frames and `host-panel-responsive-double`, the waiting card's details show Jogar disabled, and undo reads "Desfazer · Dobro".

### anim-double

- **Goal:** A Double lifts when played, flies to the score on a hit, and drops on a miss or an unused turn end, on the TV and the single screen.
- **Covers:** cards.md (Double), owner decisions 105 to 108, the motion notes in `inbox/dev/ui-double-waiting.md`
- **Files owned:** `AN/anim-double.tsx` and `AN/anim-double.timing.ts` (new), `AN/Before.tsx` (new, moved out of `anim-letter`), `AN/anim-letter.tsx`, `AN/anim-round-end.tsx` (its count-up loop only), `AN/motion.ts`, `src/hooks/useRevealing.ts`, `src/hooks/useBeforeLetter.ts`, `src/fixtures/anim-double.ts` and `src/fixtures/DoubleGame.tsx` (new), `S/single/moments/cardPlay.stories.tsx` (one assertion in `PlaysDouble`)
- **Depends on:** engine-double-waiting, ui-double-waiting
- **Done when:** The `Animations/Double` and `Animations/Letter` stories play the hit, miss, cursed letter, X-Ray and unused turn end as design described, with the score counted once and the next hand or choice shown only after the card has gone.

### single-typing-paused

- **Goal:** Pausing from the Partida menu while a word guess is typed (the turn's or a Cut In) shows "Jogo pausado" with Continuar and keeps the typed letters. Today the guess line has no Continuar, and in the turn Conferir loses the letters because the engine refuses the guess. Owner decision 149.
- **Covers:** screens.md (single-screen word guess), owner decisions 148 and 149
- **Files owned:** `S/single/moments/turn.tsx` (the guess branch only), `S/single/moments/cutIn.tsx` (the `Guess` line only), and their stories
- **Depends on:** ui-single-paused (same files), wire-game-menu
- **Done when:** Stories pause while a guess is typed, in the turn and in a Cut In: the line reads "Jogo pausado" with Continuar, and after continuing the typed letters are still there.

### single-guess-line

- **Goal:** Remove the copy of the typed-guess controls in `S/single/moments/cutIn.tsx`: the turn's word guess and the Cut In guess build their control line (letters left, Conferir, Apagar and the letter keys) from one shared helper, which keeps the paused guess line of both, and the Desfazer icon, now in five files, lives in one place. Nothing on screen changes. Runs last on `turn.tsx` and `C/HostControls/`, once nothing else changes them.
- **Covers:** design `single-screen` (word guess), `single-screen-cut-in-typing`
- **Files owned:** `S/single/guessLine.tsx` (new), `S/single/undoAction.tsx` and `S/single/TurnControls.tsx` (switching the Desfazer copies to it), `S/single/moments/turn.tsx` (the guess branch and the Desfazer action only), `S/single/moments/cutIn.tsx` (the `Guess` line only), `C/HostControls/UndoIcon.tsx` (new) and `C/HostControls/HostControls.stories.tsx` (using it), `S/admin/moments/undo.tsx` (the icon only)
- **Depends on:** guess-by-click (same files), wire-cut-in, wire-undo, ui-single-paused (same files), single-typing-paused (same files), wire-card-play (same file), ui-admin-smaller (same `undo.tsx`)
- **Done when:** One copy of the guess controls and one Desfazer icon remain, the `ponytail:` note in `cutIn.tsx` is gone, so is its outdated comment that keys "1 to 3 are the hand cards" and the one in `TurnControls.tsx` that says "while no word guess is open" (it also draws the paused line over an open guess), and these stories play as before: `Screens/Single` (`Guessing`, `GuessReady`, `EraseThenCheck`, `GuessPaused`, `GuessPausedUndo`), `Screens/Single/CutIn` (`Guess`, `GuessUndo`, `TurnPlayerTyping`, `GuessPaused`, `GuessPausedKeys`), `Screens/Admin/Undo` and `Components/HostControls`.

### fix-ring-smooth

- **Goal:** The countdown circle (attack defense, card actions, after a miss, shop) drains smoothly. It jumps today, because screens redraw with `useNow` every 250 ms and the arc only moves then.
- **Covers:** owner report, 2026-12-20
- **Files owned:** `C/CountdownRing/`
- **Depends on:** nothing
- **Done when:** The arc moves continuously on the TV, single screen and admin, stands still while paused, and its stories show it running. A small fix: no plan, code review only.

### fix-round-end-behind

- **Goal:** Once a round ends, the round end screen stays behind whatever shows over it: the full-hand card choice, card details, the menu, the word peek. Today the game screen shows behind the card choice and the round end comes back only after it. Owner decision 154.
- **Covers:** screens.md, owner decision 154
- **Files owned:** `S/single/SingleScreen.tsx`, `S/RoundResults.tsx`, `src/fixtures/round-end-behind.ts`, `S/single/moments/` (the layers over the round end) and their stories; the TV too if it has the same problem
- **Depends on:** nothing
- **Done when:** Stories show each of those layers over the round end.

### fix-word-points-inside

- **Goal:** At the round end, the +2 of each hidden letter is always inside its tile. Today it sits below the tile on a one-row word and inside only when the word wraps. Owner decision 155.
- **Covers:** owner decision 155, design `animations` (round end)
- **Files owned:** `C/WordBoard/`, `C/RoundEnd/`, `AN/anim-round-end.tsx` and their stories
- **Depends on:** nothing
- **Done when:** One-row and two-row stories, and the round end animation, show the +2 inside the tile, and Design has been told its frames change.

### fix-block-landing

- **Goal:** A Block or Curse card sent at a player flies to where its icon will appear, before the name. Today it lands on the name and the icon then pops in beside it.
- **Covers:** owner report, 2026-12-20; design `animations`
- **Files owned:** `AN/anim-attack-defend.tsx` and its stories
- **Depends on:** nothing
- **Done when:** In the direct and the defended scenes, for Block and Curse, the card ends over the icon. A small fix: no plan, code review only.

### fix-deflect-attacker

- **Goal:** Deflect can send the attack to any other player who can take it, the attacker included. Today the attacker is left out of the pick, so with three players there is only one choice. Owner decision 171, which replaces "other than the attacker" in cards.md.
- **Covers:** cards.md (Deflect), owner decision 171
- **Files owned:** `K/deflect.ts` and its tests, `E/view.ts` (the pick's list), the Deflect texts in `src/i18n/pt-BR/i18n-cards.ts`, the Deflect pick moments and their stories, and the Deflect row and lines of `docs/scope/cards.md`
- **Depends on:** nothing
- **Done when:** A test named after the rule covers deflecting back to the attacker with three players, both pickers list them, the TV animation plays for it, and no text or scope line still says the attacker is excluded. rules-tester joins.

### fix-round-end-toll

- **Goal:** The round end screen shows where a Toll's points went: a 10-point guess reads 5 for the guesser and 5 for the Toll player. Today only the guesser's pedestal shows a gain, so the Toll player's share is invisible. The engine is already right. Owner decision 160.
- **Covers:** cards.md (Toll), owner decision 160
- **Files owned:** `C/RoundEnd/`, `C/Pedestal/`, `AN/anim-round-end.tsx` and their stories, `E/types.ts` (`RoundEnd` only), `A/guessWord.ts`, `K/toll.edge.test.ts` and `K/toll.combos.test.ts` (new tests only), `AN/anim-round-end.timing.ts`, `src/hooks/useRevealing.ts` (one call), `src/theme/colors.css` and `src/theme/shadows.css` (new tokens)
- **Depends on:** fix-word-points-inside (merged; same files)
- **Done when:** Round end stories and the animation show both shares, also with two Tolls. Design is asked how it looks (inbox).

### fix-toll-mark

- **Goal:** A player under a Toll shows its icon beside their name, like Block and Curse, on the TV, the single screen and the admin, until the Toll ends with the round. The Toll card lands on it. Owner decision 170.
- **Covers:** cards.md (Toll), owner decision 170
- **Files owned:** `E/types.ts` and `E/view.ts` (a `tolled` mark), `K/toll.ts` and its tests, `C/PlayerPanel/` and their stories, and `AN/anim-attack-defend.stories.tsx` (`HitWithoutMark` uses Toll as the card with no icon; the landing itself finds the icon by the card's name), `C/marks.ts` (new), `C/TargetPicker/` (component, variants, stories), `S/admin/moments/target.stories.tsx` and `S/single/moments/target.stories.tsx` (the target lists show the mark too), `E/winners.ts` (the podium drops Tolls) and `K/double.ts` (an unused export removed)
- **Depends on:** fix-block-landing (merged); fix-deflect-attacker is merged (same `TargetPicker` label chains)
- **Done when:** A test named after the rule covers the mark, stories show it alone and beside Block and Curse, and the Toll card lands on it.

### cards-mid-turn

- **Goal:** Advantages and attacks can be played at any point of the player's turn, and Cut In at any point of another player's turn.
- **Covers:** cards.md (Hand rules, Banned Letter, Cut In), owner decisions 156 to 159 and 172
- **Files owned:** Set by its plan. Expected: `A/playCard.ts` (`inTime`) and the tests that pin decisions 106, 120 and 131, the stories that show cards or Cut In closed after a letter, and the timing texts in `src/i18n/pt-BR/i18n-cards.ts` and `wire-cut-in.ts`
- **Depends on:** anim-ban-letter, anim-cancel-play where its plan finds shared files (fix-round-end-behind is merged)
- **Done when:** Tests named after each rule pass, both screens offer advantages, attacks and Cut In after a letter, and no text still says "antes da primeira letra ou carta". rules-tester joins.

### fix-last-place-card-wait

- **Goal:** When the last-place card is given at the start of a round, the reveal stays on screen until the host presses Continuar, so the player can read what they got. Today it shows and the round carries on by itself. Owner decision 173.
- **Covers:** getting-cards.md (Last place), owner decision 173
- **Files owned:** Set by its plan (the hold is likely engine state, so the TV, single screen and admin agree)
- **Depends on:** nothing. Needs design (inbox): the held reveal with its Continuar, several tied players, and the admin
- **Done when:** A test named after the rule shows the round doesn't start (no turn timer, no letters or cards) until Continuar, with one player and with a tie; all three screens hold the card face up as far as each may show it, and Continuar can't be pressed before the reveal's animation ends. rules-tester joins if the engine changes.

### card-pressure-anytime

- **Goal:** Pressure is played on a player you choose, at any point of any player's turn, and everyone sees who is under it. On the player whose turn it is, the timer drops to 5 seconds at once.
- **Covers:** cards.md (Hand rules, Pressure), rules.md (letter time), owner decisions 161 to 169 and 175, design `pressure-anytime`, `host-panel-pressure-anytime` and `player-marks` (answer in `inbox/dev/card-pressure-anytime.md`, approved)
- **Files owned:** Set by its plan. Expected: `K/pressure.ts` and its tests, `A/playCard.ts` (timing), `E/timer.ts`, `E/types.ts` and `E/view.ts` (a `pressured` mark and who can play it out of turn), `C/marks.ts` (the icon), `C/CutInTab/`, `{3}/cutIn.tsx` and the target picker moments, and the Pressure texts in `src/i18n/pt-BR/i18n-cards.ts`
- **Depends on:** cards-mid-turn (merged; same timing code).
- **Done when:** Tests named after each rule pass: any target, out of turn and after a letter, a running timer dropping to 5 seconds but never rising, letters refilling up to 5, Reverse and Deflect onto the turn player, no second Pressure on the same player, and the timer stopped during the pick and the defense. Both screens can play it out of turn, all three screens show the icon until the pressured turn ends, the offers match the design, Cut In's offer has no keys or key chips, and no text still says "o próximo jogador". rules-tester joins.

### engine-bet-view

- **Goal:** The engine side of showing Tudo ou nada: selectors for the bet (played, waiting, closed) and the bet's slot, so the screens can show why Jogar is greyed and the lifted bet. First of three tasks split from the all-or-nothing-closed plan (owner-approved).
- **Covers:** cards.md (All or Nothing), owner decisions 47, 59, 109, 156 and 198
- **Files owned:** `E/types.ts` (three fields, plus the `slot` comment), `E/view.ts` (two lines), `K/all-or-nothing.ts`, `K/double.ts` (`slot` only), `A/cardDetails.ts`, `K/all-or-nothing.view.test.ts` (new); also changed `E/winners.ts` and `placesOf` in `C/StageFooter/wells.ts`, with one story each on StageFooter and AdminTurn
- **Depends on:** nothing. It merges before engine-card-play-time (same files: `E/types.ts`, `E/view.ts`), which rebases on it
- **Done when:** The selectors and the slot are in, with tests.

### all-or-nothing-closed

- **Goal:** Explain why Tudo ou nada can't be used once half or less of the word is hidden: the reason under the greyed Jogar on the host panel and the single screen, plus the scope text.
- **Covers:** cards.md (All or Nothing), screens.md (Word value), owner request of 2026-12-20, decision 198, `docs/design/screens/all-or-nothing-closed.html`, design's answer in `inbox/dev/all-or-nothing-closed.md`
- **Files owned:** `C/AdminTurn/` (the reason only), `C/HostControls/` (a note under an action), `S/cardPlay.ts`, `S/single/moments/cardDetails.tsx`, `S/admin/moments/cardDetails.tsx`, `src/i18n/pt-BR/all-or-nothing-closed.ts` (new), `src/fixtures/all-or-nothing-closed.ts` (new), `docs/scope/screens.md` ("Word value" and a new bullet), `docs/scope/cards.md` (one line after the card list)
- **Also changed:** `S/admin/moments/turn.tsx` (one line) and `AdminScreen.stories.tsx`. The reason sits under Jogar on the host panel and beside it on the single screen.
- **Depends on:** engine-bet-view
- **Done when:** Both screens say why for a card in the hand, with stories.

### ui-bet-waiting

- **Goal:** Show a played bet lifted in the hand on the TV and the single screen, and in the host's card row as "Valendo"; when the limit closes it drops, goes grey, and "Vale" falls to the normal value (owner decision 198).
- **Covers:** cards.md (All or Nothing), decision 198, `docs/design/screens/all-or-nothing-closed.html`
- **Files owned:** `C/StageFooter/`, `C/AdminTurn/`, `S/moment.ts`, `S/admin/moments/turn.tsx`, `S/single/SingleScreen.tsx`, `S/tv/TvScreen.tsx`, `S/single/moments/betWaiting.stories.tsx` (new), `src/fixtures/ui-bet-waiting.ts` (new), `src/i18n/pt-BR/ui-bet-waiting.ts` (new), `AN/motion.ts`, `AN/Before.tsx`, `AN/index.tsx` (`useHiddenCards` only), `AN/anim-letter.tsx`, `AN/anim-double.tsx`, and the `waiting` line in `AN/anim-card-play.tsx`, `anim-ban-letter.tsx`, `anim-remove-letters.tsx`, `anim-earn-card.tsx` and `anim-cancel-play.tsx`
- **Also changed:** `E/actions/cardDetails.ts` (a played bet's details show no rounds left), and extended `src/fixtures/anim-double.ts` instead of adding `src/fixtures/ui-bet-waiting.ts`.
- **Depends on:** engine-bet-view, and all-or-nothing-closed (same file: `C/AdminTurn/`). Its visuals wait on three open design questions in `inbox/design/all-or-nothing-closed.md`. Shares `AN/anim-cancel-play.tsx` with card-cancel-window, on different lines: whichever merges second rebases
- **Done when:** The bet shows lifted and drops on closing on all three screens, with stories.
