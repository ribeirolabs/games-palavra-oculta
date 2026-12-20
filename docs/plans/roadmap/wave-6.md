# Wave 6

Abbreviations and rules: [roadmap](../roadmap.md).

## Order

Nothing beyond each task's own "Depends on".

## To do

### wire-podium

- **Goal:** Show the podium in all views, with play again and back to lobby, replacing the single-screen fallback. On the single screen an open word peek covers it (`isCovered(view)`), so one Esc doesn't close both.
- **Covers:** rules.md (game end), screens.md (round end and podium)
- **Files owned:** `{3}/podium.tsx`. If ui-admin-moments-smaller merged first, the admin moment uses `C/AdminMoment/`, since `AdminCenter` is gone
- **Depends on:** screens, ui-podium, engine-end-game, engine-play-again
- **Done when:** From a sample state at the last round end, each end mode reaches the podium, and both buttons work. Its keys and `inert` use `isCovered(view)` (`S/single/covered.ts`), so a menu or word peek on top stops them (from wire-peek-word). Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds.

### banned-letter-cleanup

- **Goal:** Remove what still teaches Banned Letter as an after-miss card (owner decision 117): its card text in the translations ("No fim da sua vez, depois de um erro."), its handling and stories in `AfterMissPrompt`, its single-screen fallback stories, and the stale engine comment about the after-miss pause. "Ninguém mais" reads as "nobody else", but nobody can call the letter (owner decision 128), so the owner reworded it: the admin's line becomes "Ninguém pede a letra por uma volta", with no name, and the card text "Escolha uma letra que ninguém pediu ainda. Ninguém pede a letra por uma volta.". It also fixes Card Steal's limits text, which still says a card you already have can't be taken: a revealed defense can (owner decision 119). And it drops the limit shown on Eliminar 1 letra and Eliminar 3 letras ("Só enquanto mais da metade da palavra está escondida."): cards.md gives them none, and the engine applies none.
- **Covers:** cards.md (Banned Letter), owner decisions 117, 119 and 128
- **Files owned:** `src/i18n/pt-BR/i18n-cards.ts` (`banned-letter.short`, `banned-letter.when`, `banned-letter.effect`, `card-steal.limits`, `remove-1-letter.limits` and `remove-3-letters.limits` only), `src/i18n/pt-BR/wire-card-letter.ts` (`until` only), `S/admin/moments/bannedLetter.tsx` (the dropped `name` argument only) and its stories, `C/XRayPick/XRayPick.stories.tsx` (the same line only), `C/AfterMissPrompt/` and its stories, `S/single/moments/fallbacks.stories.tsx`, `E/types.ts` (the comment only)
- **Depends on:** fix-fallback-stories, fix-story-timing (same files), card-banned-letter-on-turn, engine-duplicate-defenses
- **Done when:** Banned Letter's card text says it is played on your turn before a guess, the card and the admin use the owner's sentence, `AfterMissPrompt` and its stories offer only Second Chance, no story or comment shows Banned Letter after a miss, Card Steal's limits allow a revealed defense you already have, and neither Eliminar card shows a limit.

### ui-admin-moments-smaller

- **Goal:** Give the other admin moments the new sizes and layout. While the game is paused, the options after a miss are real disabled buttons with design's locked look, instead of `inert` (owner decision 130). `roundEnd` moves from `AdminCenter` to `AdminMoment`, with the responsive sizes of design `host-panel-round-end`, and cuts a long name with "…" (`NamedText`).
- **Covers:** screens.md (admin layout), technical.md (Screen sizes), design `host-panel-responsive` and `host-panel-after-miss-locked`
- **Files owned:** with their stories: the admin layouts of `C/XRayPick/`, `C/TargetPicker/`, `C/StealPicker/`, `C/AfterMissPrompt/` and `C/CardDetails/`; `C/AdminChoice/`; `C/AdminMoment/`; `C/CountdownRing/` (`xs` becomes 66 px, and the zoom goes); `C/AdminTurn/variants.ts`; `S/admin/AdminScreen.tsx`; `S/admin/moments/`: `position`, `bannedLetter`, `target`, `steal`, `afterMiss`, `incomingCard`, `cardDetails` and `cutIn` (judging), plus `roundEnd` and `podium` if they merged first; `src/fixtures/ui-admin-moments-smaller.ts`
- **Depends on:** ui-admin-smaller, banned-letter-cleanup (same files), fix-long-owner-name (same files)
- **Done when:** Each moment matches design and passes `expectPage` at 1024×768, 1440×900 and 960×600 with eight players and long names. Target and steal rings turn red at 15 seconds. Cancelar always shows, and is disabled when it can't undo the play (decision 133, screens.md). `AdminCenter` and the old head slots are gone. The TV and single screen look as before.

## Done

### fix-story-timing

- **Goal:** `Screens/Single/Fallbacks` `AfterMissUnderDetails` and `CardDetailsRare` pass in a built Storybook too, where `dispatch` is never called after Escape.
- **Covers:** found while building fix-fallback-stories
- **Files owned:** `S/single/moments/fallbacks.stories.tsx` (those two stories only)
- **Depends on:** fix-fallback-stories (same file)
- **Done when:** Both pass five times in a row in both the dev and a built Storybook, and the other single-screen stories still pass.

### card-cut-in-on-card

- **Goal:** Close the Cut In offer as soon as the turn player plays a card, not only at her first letter (owner decision 106), so a Double or any other card she plays can't be wasted by a Cut In right after it. Second Chance is the exception: it doesn't close the offer (owner decision 131).
- **Covers:** cards.md (Cut In), owner decisions 106 and 131
- **Files owned:** `K/cut-in.ts` and its tests, `A/playCard.ts` (the `outOfTurn` case of `inTime` only) and `A/playCard.test.ts`, `src/i18n/pt-BR/i18n-cards.ts` (`cut-in.when` only), `src/i18n/pt-BR/wire-cut-in.ts` (`untilFirstLetter` and `untilGuessOrPass` only), `S/admin/moments/cutIn.tsx` (one comment only), `S/admin/moments/cutIn.stories.tsx` (two expected texts, one comment and one new story), `S/single/moments/cutIn.stories.tsx` (one new story)
- **Depends on:** card-cut-in, card-cut-in-limit (same card), engine-turn-cards-first (same file)
- **Done when:** Tests show a Cut In refused after the turn player plays any turn card, still allowed before her first letter or card and after Second Chance saves her wrong word guess, and the single and admin Cut In tabs closing when she plays one, through `HostView.cutIn`.

### fix-flaky-stories

- **Goal:** Three stories whose checks depend on timing or focus pass every time: `Screens/Single` `RightLetterKeepsTheSecret` and `WrongLetterKeepsTheSecret` (fixed waits, then reading the panel) and `screens-admin-position--lift-not-clipped`.
- **Covers:** found while building engine-turn-cards-first and fix-fallback-stories
- **Files owned:** `S/single/SingleScreen.stories.tsx` and `S/admin/moments/position.stories.tsx` (those three stories only). Game code only with the owner's OK.
- **Depends on:** engine-turn-cards-first (same files)
- **Done when:** All three pass five times in a row, in both the dev and a built Storybook.

### ui-admin-smaller

- **Goal:** Make the admin panel a normal page that fills the window and obeys the browser's zoom, instead of a 1440×900 board zoomed to it, with smaller pieces: the page, header, players, word, turn and Cut In banner. The other center moments keep their old layout until ui-admin-moments-smaller. The word's cut ("COMPUTADO") is already fixed on main. Plan: `docs/plans/ui-admin-smaller.md`, on its branch until it merges.
- **Covers:** screens.md (admin panel, admin layout), technical.md (Screen sizes), design `host-panel-responsive` and `host-panel-responsive-full`, owner decision 130
- **Files owned:** with their stories: `S/admin/AdminScreen.tsx`, `C/AdminHeader/`, `C/AdminTurn/`, `C/AdminMoment/` (new), `S/admin/pageCheck.ts` (new), `C/Card/` (new sizes `row` and `panel`), the admin look only in `C/PlayerPanel/`, `C/StreakTray/`, `C/Alphabet/` and `C/WordBoard/` (`variants.ts` and the host branch of `WordBoard.tsx`); in `S/admin/moments/`: `turn.tsx`, `undo.tsx`, the banner in `cutIn.tsx`, and the `position` and `cutIn` stories. Not `src/hooks/useFit.ts`: the stage keeps it
- **Depends on:** fix-early-panel-cards (same file), wire-admin-card-play (same `turn.tsx`)
- **Done when:** `AdminScreen` no longer calls `useFit`. Stories show "computador", "liquidificador" and the longest phrase in `src/words/` whole at 1024×768, 1440×900, 2560×1080 and 960×600, and the turn passes the plan's page check with eight long names and full hands. From 50% to 150% zoom on a 1440×900 window, every control on the turn can be reached, with nothing cut or overlapping. The page stops at 1440 px, centered. "Só você vê a palavra" is `invisible` while the phase is `roundEnd`, as in design `host-panel-round-end`. The other moments still work, and the TV and the single screen look as before.

### fix-fallback-stories

- **Goal:** The 17 `Screens/Single/Fallbacks` stories load again. Today Storybook says "storyMissing": a circular import between `SingleScreen.tsx` and its moments' eager glob ("Cannot access '__vite_glob_0_…' before initialization"). Also drop the outdated comment on `AdminBannedLetter` in `XRayPick.stories.tsx`.
- **Covers:** none (tooling)
- **Files owned:** `S/single/moments/fallbacks.stories.tsx`, `S/single/SingleScreen.tsx` (its imports only, if the stories alone can't fix it), `C/XRayPick/XRayPick.stories.tsx` (the comment only)
- **Depends on:** none
- **Done when:** All 17 stories render in Storybook, and the game and the other single-screen stories still load.

### anim-deflect-fallback

- **Goal:** A two-player Deflect plays Deflect's glance, then the attack falls back on the attacker, with no target list: into the attacker's countdown, or straight into the hit. A fall-back after a leave empties the target pick (owner decision 99) reaches the TV with no glance of its own: only the fall-back plays.
- **Covers:** cards.md (Deflect), owner decision 87, design `animations` (Ataque), owner decisions 98 and 99
- **Files owned:** `AN/anim-attack-redirect.tsx` and its stories, `AN/anim-attack-redirect.timing.ts`, `AN/anim-attack-defend.tsx` (`startOf` only: where the hit's card starts after a redirect) and its stories
- **Depends on:** fix-reverse-order (same file), fix-deflect-two-players
- **Done when:** Stories with two players play the glance and the fall-back, once into the attacker's countdown and once into a hit, and the three-player Deflect and the Reverse stories play as before. Any timing it adds or changes is an exported constant (owner decision 101); timings it leaves alone may stay inline.

### wire-round-end-split

- **Goal:** Show the round end on the TV and in the admin, with its next-round button, passing the raised letters (`phase.revealed`) as the single screen does. The admin round end hides while a card waits for a discard choice (`pendingCards`), so the incoming-card moment takes the center. On the TV the results stay hidden until their scene, as on the single screen: the same `data-part="round-end"` wrapper, word as it was left and hands without the cards just earned (`S/single/moments/roundEnd.tsx`, owner decision 126).
- **Covers:** rules.md (round end), owner decisions 81 and 132, design `host-panel-round-end`
- **Files owned:** with their stories: `S/admin/moments/roundEnd.tsx`, `S/tv/moments/roundEnd.tsx`, `S/RoundResults.tsx` (new) and `S/single/moments/roundEnd.tsx` (one copy of the results for both screens), `C/RoundEnd/lines.ts` (new) and `C/RoundEnd/RoundEnd.tsx` (its texts move out, unchanged), `S/tv/TvScreen.stories.tsx` (its outdated `RoundEnd` story goes). Not `S/admin/AdminScreen.tsx`: ui-admin-smaller hides "Só você vê a palavra" there. If ui-admin-moments-smaller merged first, the admin moment uses `C/AdminMoment/`, since `AdminCenter` is gone
- **Depends on:** screen-admin, screen-tv, ui-round-end, engine-next-round, ui-round-end-raised
- **Done when:** In split mode a round ends on the TV and the admin starts the next one, and the TV shows the letters the end turned over raised as the single screen does ("+2" after a guess, none on "Ninguém acertou"). Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds.

### engine-turn-cards-first

- **Goal:** Make every turn card playable only before the turn's first letter or word guess (owner decision 120): `inTime("turn")` refuses once the turn has called any letter, even a correct one, or made a word guess. Second Chance and Cut In keep their own timing.
- **Covers:** cards.md (hand rules), owner decisions 120 and 133
- **Files owned:** `A/playCard.ts` and its tests, and the tests that play a turn card between correct letters (`E/view.test.ts`, `K/extra-life.edge.test.ts`, and any other its plan finds), and the base turn's `lettersCalled` (1 to 0) only, so their cards can still be played, in: `bannedLetter.stories.tsx`, `position.stories.tsx` and `target.stories.tsx` of `{3}`, `src/fixtures/wire-card-steal.ts`, `S/admin/AdminScreen.stories.tsx`, `S/single/SingleScreen.stories.tsx` and `S/single/moments/undo.stories.tsx`. Also `S/single/TurnControls.tsx` (the Cartas action only) and a story for it
- **Depends on:** card-banned-letter-on-turn (same test file)
- **Done when:** Tests show a turn card, Banned Letter included, played before the first guess and refused after a correct letter or a word guess, and `view.playable` empty of turn cards after one. The stories that play a turn card still open its pick. The single screen's Cartas is greyed out, not hidden, while the player holds cards but can't play any.

### picker-space-resume-only

- **Goal:** On the single screen, Space during a card pick resumes a manual pause but never starts one (owner decision 127). The X-Ray pick stops starting a pause. The target pick gets the paused state it lacks: Continuar, Space to resume, and no picks or Cancelar until then, as `steal.tsx` does. Banned Letter already follows the rule. The X-Ray pick also dims its word under the menu, not only under a manual pause: on any `heldByHost` reason, as `bannedLetter.tsx` does.
- **Covers:** screens.md (Space during a card pick), owner decision 127
- **Files owned:** `S/single/moments/position.tsx`, `S/single/moments/target.tsx`, and their stories
- **Depends on:** wire-card-steal (the pattern to copy)
- **Done when:** In both picks' stories, Space with no pause on does nothing, and under a manual pause it resumes; while paused, the target pick sends no target and no undo. The X-Ray pick is dimmed behind the open menu.

### ui-decline-button

- **Goal:** Draw "Não usar" on the single screen as the design does. In the pause after a miss, `single-screen` ("Pausa depois de um erro") draws it as a framed grey button with its Esc chip beside the label; today it is plain text with the chip under it, because `HostControls` has no grey framed tone.
- **Covers:** design `single-screen` ("Pausa depois de um erro")
- **Files owned:** `C/HostControls/` (one new framed tone in `variants.ts` and `HostAction`, with a story), `S/single/moments/afterMiss.tsx` (that one action's tone only)
- **Depends on:** wire-after-miss. It comes before wave 7's ui-single-paused and single-guess-line (same `C/HostControls/`) and single-undo-everywhere (same `afterMiss.tsx`)
- **Done when:** The story and the single screen's pause match the design frame, and the existing HostControls stories look as before.

### fix-peek-focus-ring

- **Goal:** The word peek's buttons show the game's gold focus ring instead of the browser's blue one. The lobby's split warning already overrides it.
- **Covers:** found while building ui-lobby-responsive
- **Files owned:** `C/PeekWord/` and its stories, `S/lobby/LobbyScreen.tsx` (dropping its override only)
- **Depends on:** ui-lobby-responsive
- **Done when:** Tabbing through the in-game peek and the lobby's split warning shows the gold ring on every button, with no override left in the lobby.

### engine-word-value

- **Goal:** Make `wordValue` ("Vale N" on the TV, the admin and the Cut In screen) show what a word guess would really score: twice the hidden letters, then ×2 for each waiting Double and ×3 for All or Nothing (owner decision 109). The Cut In screen uses the cutter's multipliers, and Toll doesn't count.
- **Covers:** owner decision 109, cards.md (Double, All or Nothing)
- **Files owned:** `E/view.ts` (`wordValue` only) and its tests, `A/guessWord.ts` (the points loop), `E/types.ts` (the `wordValue` comment)
- **Depends on:** engine-display-details, card-double, card-all-or-nothing
- **Done when:** Tests show the value with no card, one and two waiting Doubles, All or Nothing, both together, and on a Cut In, and the TV, admin and Cut In screens show it through the existing prop.

### card-cut-in-limit

- **Goal:** Prove with tests that Cut In stays playable for the whole turn of a player who reached the wrong-letter limit on an earlier turn, until her turn ends (a pass, or a wrong guess that Second Chance doesn't save). Test only: `playCard`'s `outOfTurn` timing already allows it, since she never calls a letter.
- **Covers:** cards.md (Cut In), rules.md (Turns: the wrong-letter limit), owner decisions 64 and 71, wire-cut-in Q12 (`docs/plans/wire-cut-in.md`)
- **Files owned:** `K/cut-in.limit.test.ts` (new)
- **Depends on:** card-cut-in, engine-call-letter, engine-pass-turn, card-second-chance
- **Done when:** With the turn player at the limit from an earlier turn, tests show Cut In accepted at her turn's start, after her turn timer reaches zero, after another holder's missed Cut In resumes her turn, and after her own wrong guess saved by Second Chance (she keeps the turn with `lettersCalled` 0), with `hostView(state).cutIn` listing the holders each time. After the host passes or her unsaved wrong guess, `hostView(state).cutIn` is computed for the new turn player and never lists them. New variant: when a wrong letter on this turn is what reaches the limit and Second Chance saves it, `lettersCalled` is 1, so Cut In is refused. Under owner decision 106, playing a card other than Second Chance also closes it; card-cut-in-on-card owns that rule.

### fix-long-owner-name

- **Goal:** In the admin, a long name under the played card ("Carta de Maria Eduarda Albuquerque") stays inside its 186 px column instead of being cut off on the left, in both the target picker and the Card Steal picker.
- **Covers:** screens.md (admin panel)
- **Files owned:** `C/TargetPicker/` (the `owner` slot of `admin()` in `variants.ts`, and its stories), `C/StealPicker/StealPicker.stories.tsx`
- **Depends on:** wire-card-steal
- **Done when:** Both pickers have an admin story with a long chooser name, and the whole line reads inside its column.

### engine-ban-everyone

- **Goal:** Nobody can call a banned letter, the player who banned it included (owner decision 128). Today `callable` lets the banner through. No screen changes: `view.letters` already marks it banned for everyone.
- **Covers:** cards.md (Banned Letter), owner decision 128
- **Files owned:** `A/callLetter.ts` (`callable` and its comment), and the tests that assert the old rule in `A/callLetter.test.ts`, `A/callLetter.edge.test.ts` and `K/banned-letter.test.ts`
- **Depends on:** none
- **Done when:** A test shows the banner's own call refused while the ban lasts and accepted once it lifts, and the other players' calls behave as before.

### wire-admin-card-play

- **Goal:** Give every card the acting player can play its Jogar on the admin turn screen, not only the ones that need no choice, so Block, Curse, Toll, X-Ray, Card Steal and Banned Letter open their pick live in split mode. Banned Letter is a turn card now (owner decision 117); only Second Chance is played from the pause after a miss (wire-after-miss). Jogar stays click-only: admin moments bind no new keys (admin-space-pause).
- **Covers:** cards.md (choosing a target, X-Ray), screens.md (admin layout)
- **Files owned:** `S/admin/moments/turn.tsx` (the `playable` filter only)
- **Depends on:** screen-admin, engine-play-card, wire-card-target, wire-card-position, wire-card-steal, wire-card-details (same file), admin-space-pause (same file), wire-card-letter, card-banned-letter-on-turn
- **Done when:** In split mode, Jogar on the turn screen plays Block, Curse and Toll (each on a player with no defense: a defended target waits for wire-reaction), X-Ray and Card Steal, and each opens its pick on the admin and the TV. Cards that need no choice play as before. Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds.

### ui-lobby-responsive

- **Goal:** Make the lobby a normal responsive page instead of a 1440×900 board zoomed to the window (`useFit`), with columns that flex instead of fixed widths, heights and positions. Write to `inbox/design/ui-lobby-responsive.md` asking how it rearranges in narrow and short windows and what it does with the extra room in wide ones.
- **Covers:** technical.md (Screen sizes), screens.md (lobby layout), design `lobby`, owner request of 2026-12-19
- **Files owned:** `S/lobby/LobbyScreen.tsx` and its stories, `C/LobbyPlayers/`, `C/LobbySettings/`, `C/LobbyMoreOptions/`
- **Depends on:** screen-lobby, responsive-fit
- **Done when:** `LobbyScreen` no longer calls `useFit`, and browser zoom changes the size of everything in it. Stories at 1024×768, 1440×900 and 2560×1080, with eight players, long names and More options open, reach every control, by scrolling if needed, with nothing cut or overlapping.

### fix-early-controls

- **Goal:** On the single screen, the control line doesn't tell a called letter's result before the letter shows it. Today a wrong letter swaps it at once: to the after-miss card's buttons, or to the next player's, whose "Cartas" button may come or go.
- **Covers:** the same playtest as fix-early-letter-result
- **Files owned:** `S/single/SingleScreen.tsx` and its stories, `S/single/TurnControls.tsx`, `S/single/turnState.ts`, `S/single/moments/turn.tsx`, `src/hooks/useBeforeLetter.ts`
- **Depends on:** fix-early-letter-result
- **Done when:** A story calls a wrong letter with an after-miss card in hand, and the line stays as it was until the letter shows as wrong.

### fix-early-letter-result

- **Goal:** The panels, the line under the word and the hand wait for a called letter to show its result: the 10 seconds back for a right one, the next player's turn for a wrong one. The after-miss prompt and the Cut In tabs wait too.
- **Covers:** the owner's playtest
- **Files owned:** `AN/index.tsx`, `AN/anim-letter.tsx` and its timing, `C/StageView/`, `C/StageFooter/StageFooter.tsx`, `S/single/SingleScreen.tsx`, `S/tv/TvScreen.tsx`
- **Depends on:** engine-letter-time
- **Done when:** Stories call a right and a wrong letter, and the panels change only once the letter shows its result.

### fix-early-panel-cards

- **Goal:** An earned card stays out of every player's small hand in the top panels until its own reveal plays. Seen in the playtest: with three players tied for last, the first reveal played while the other two already held their cards.
- **Covers:** getting-cards.md (last place), the same playtest as fix-early-card
- **Files owned:** `AN/index.tsx` and its stories, `C/PlayerPanel/PlayerPanel.tsx` (markers to find a player's hand), `S/single/moments/roundEnd.tsx` (its own workaround goes away)
- **Depends on:** fix-early-card, fix-early-round-end
- **Done when:** A story gives three players a last-place card, and each card shows in its panel only after its own reveal, on the single screen and the TV.

### guess-by-click

- **Goal:** Let the host fill in a word guess on the single screen by clicking the alphabet's letters, besides typing them, in the turn's guess and the Cut In guess (owner decision 124). Letters that can still be in the word are buttons, a banned one included; a click puts the focus back on the input, so Enter still checks the guess.
- **Covers:** screens.md (single-screen word guess), owner decision 124, design `single-screen` (word guess)
- **Files owned:** `S/single/moments/turn.tsx` (the guess branch only), `S/single/moments/cutIn.tsx` (the `Guess` part only), `S/single/SingleScreen.tsx` (a label prop to the footer only), `C/StageFooter/StageFooter.tsx`, `C/Alphabet/`, and their stories
- **Depends on:** wire-cut-in, wire-card-letter (same files: it changes `C/Alphabet/`)
- **Done when:** Stories fill in and check a guess by clicks only, mix clicks and keys, click a banned letter, and do the same in a Cut In guess. Each button's label says it adds the letter to the guess, not that it calls it.

### wire-after-miss

- **Goal:** Wire the pause after a miss to play or decline the card, replacing the single-screen fallback. On the single screen an open word peek covers it (`isCovered(view)`), so one Esc doesn't close both.
- **Covers:** cards.md (Second Chance)
- **Files owned:** `{3}/afterMiss.tsx`
- **Depends on:** screens, ui-after-miss-prompt, engine-after-miss-window, card-second-chance, card-banned-letter-on-turn
- **Done when:** After a real miss, the host can use Second Chance or decline in both modes. Only Second Chance is offered there (owner decision 117). Its keys and `inert` use `isCovered(view)` (`S/single/covered.ts`), so a menu or word peek on top stops them (from wire-peek-word). Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds.

### wire-card-letter

- **Goal:** Wire choosing the letter for Banned Letter, played on the turn (owner decision 117): after the choice the turn goes on instead of passing.
- **Covers:** cards.md (Banned Letter), design `tv-banned-letter`, `single-screen-banned-letter`, `single-screen-banned-letter-paused`, `host-panel-banned-letter`
- **Files owned:** `{3}/bannedLetter.tsx` and their stories, `C/Alphabet/` (`Alphabet.tsx`, `variants.ts`, stories; the pick look only), `C/StageFooter/variants.ts` (the new `place` slot only), `src/i18n/pt-BR/wire-card-letter.ts`
- **Depends on:** screens, ui-alphabet, card-banned-letter, engine-card-choice, ui-stage-footer, ui-x-ray-pick, card-banned-letter-on-turn
- **Done when:** From a sample state at the banned-letter step, the chosen letter shows dark with the prohibition sign and can't be called. Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds. Each view matches its frame: `tv-banned-letter`, `single-screen-banned-letter`, `single-screen-banned-letter-paused` and `host-panel-banned-letter`.

### fix-early-round-end

- **Goal:** The round's results stay hidden until the animations before them have played. Today the round-end screen draws as soon as the phase is `roundEnd`, so the whole word, the points and the ranking show under the card reveals, before the word's own reveal. Seen in the playtest after a correct guess that earned cards; a letter that ends the round takes the same path.
- **Covers:** screens.md (round end), getting-cards.md (streak and prize cards)
- **Files owned:** `E/actions/guessWord.ts`, `S/single/moments/roundEnd.tsx`, `AN/index.tsx`, and their tests and stories
- **Depends on:** wire-incoming-card (its wait adds up the same scenes), fix-early-streak (same file)
- **Order (owner decision 126):** after a correct guess, the word and points play first, then the cards, then the full-hand choice. A letter that ends the round plays the letter, its cards, then the results.
- **Done when:** A story ends a round with a guess that earns a card, and another with a letter, and neither shows the results before their reveal.

### fix-early-streak

- **Goal:** A completed streak's diamonds stay full until its card is revealed. Today the engine sets the streak back to 0 in the same action as the letter, so the player's panel empties while the letter still plays, and gives the card away.
- **Covers:** getting-cards.md (streak cards), the same playtest as fix-early-card
- **Files owned:** `AN/anim-letter.tsx`, `AN/anim-earn-card.tsx` and their stories
- **Depends on:** wire-incoming-card
- **Done when:** A story completes a streak with a letter, and the panel shows it full until the card's reveal, with room in the hand and with a full one, on the single screen and the TV.

### wire-card-steal

- **Goal:** Wire choosing which card to steal, with a Cancelar that works like undo (owner decision 110).
- **Covers:** cards.md (Card Steal, choosing a target), owner decisions 110 and 119
- **Files owned:** `{3}/steal.tsx`, `src/screens/steal.ts` (new shared helper), `C/StealPicker/` (an optional turn clock only)
- **Depends on:** screens, ui-target-picker, card-steal, engine-card-choice, ui-steal-picker, engine-duplicate-defenses
- **Done when:** From sample states in both modes (the admin in split mode, the single screen otherwise), face-down cards and non-defense cards already held can't be chosen; a revealed defense always can. Live split-mode play waits for wire-admin-card-play. Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds.

### wire-incoming-card

- **Goal:** Wire showing an earned card and choosing the discard with a full hand, replacing the single-screen fallback. The game waits and every countdown pauses until the choice is made, and the waiting card can open its details. On the single screen card details, the menu and an open word peek cover it, so one Esc doesn't close both.
- **Covers:** cards.md (hand rules)
- **Files owned:** `{3}/incomingCard.tsx`, `AN/anim-letter.timing.ts`, `AN/anim-earn-card.timing.ts` and `src/hooks/useRevealing.ts` (new), `AN/anim-round-end.timing.ts` (new), `AN/anim-letter.tsx`, `AN/anim-earn-card.tsx` and `AN/anim-round-end.tsx` (only the numbers that set their length)
- **Depends on:** screens, ui-incoming-card, engine-incoming-card, getting-streak, engine-resume-after-choice, ui-admin-choice, wire-card-details
- **Done when:** A fourth card from a streak asks for a discard in both modes. Its keys and `inert` check only the layers above it (card details, the menu and the peek), not `isCovered(view)`, which is also true while a card waits and would lock this choice for good. Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds. Its Continuar under a carried pause is click-only, with no Space chip.

### star-letter-only

- **Goal:** Only calling the star's letter earns its card; a correct word guess, on the turn or with Cut In, no longer does (owner decision 125).
- **Covers:** getting-cards.md (Prize position), owner decision 125
- **Files owned:** `E/getting/prize.ts` and the tests that cover a guess revealing the star
- **Depends on:** none
- **Done when:** A test shows a correct guess over the star earns no prize card while its streak card still comes, and calling the star's letter still earns it, also when it is the word's last letter.

### fix-early-card

- **Goal:** Keep an earned card out of the hand on screen until its own reveal plays. Today it shows in the footer during the letter animation, which gives away the streak (owner, playtesting on 2026-12-19). Full hands are wire-incoming-card's.
- **Covers:** cards.md (hand rules), getting-cards.md
- **Files owned:** `AN/index.tsx`, `AN/index.stories.tsx`
- **Depends on:** app-animations, anim-earn-card
- **Done when:** After a letter that completes a streak, the new card's slot looks empty until `anim-earn-card` drops the card in it, on the single screen and the TV. A story checks it.

### engine-letter-time

- **Goal:** Give 10 seconds back to the turn timer for each correct letter, never past the time the turn started with (owner decision 123).
- **Covers:** rules.md (turns), owner decision 123
- **Files owned:** `A/callLetter.ts`, `E/timer.ts`, `E/config.ts` and their tests
- **Depends on:** engine-call-letter, engine-timer
- **Done when:** Tests show a correct letter adding 10 seconds, stopping at the turn's starting time, Pressure staying at 5 seconds, a paused timer getting the time too, and a wrong letter adding nothing.

### card-banned-letter-on-turn

- **Goal:** Make Banned Letter a turn card like the others (owner decision 117): playable on the player's turn before any letter or word guess, with the turn going on after the letter is chosen, and no longer offered in the pause after a miss, which keeps only Second Chance.
- **Covers:** cards.md (Banned Letter, hand rules), owner decision 117 (replaces the Banned Letter part of decision 23)
- **Files owned:** `K/banned-letter.ts` and its tests, `E/afterMiss.ts` and its tests (the Banned Letter offer only), and any other engine test that plays Banned Letter after a miss; also `A/playerLeaves.ts` and its test (a fix the owner approved: an out banner's ban no longer lifts early when the player after them leaves on their turn)
- **Depends on:** card-banned-letter, engine-after-miss-window
- **Done when:** Tests show Banned Letter played on the turn (refusing it after a guess is engine-turn-cards-first), the turn going on after the choice, the pause after a miss offering only Second Chance, and the ban still lasting until the player's next turn would start or the round ends.

### card-double

- **Goal:** Implement Double: the next letter or word guess scores double. A wrong one uses it up too, and it lasts only for the turn it is played in (owner decision 107). Two waiting Doubles stack (decision 105).
- **Covers:** cards.md
- **Files owned:** `K/double.ts`, `src/i18n/pt-BR/i18n-cards.ts` (Double's entry only), `A/callLetter.edge.test.ts` (the stale "no files yet" comment only), `K/x-ray.ts` and `K/x-ray.test.ts` (one doubling per waiting Double only)
- **Depends on:** engine-call-letter, engine-guess-word, card-curse
- **Done when:** Tests cover a letter, a guess, a wrong letter using it up, a cursed letter staying at 0, being lost when the turn ends first, and an X-Ray scoring 0 leaving it.

### admin-space-pause

- **Goal:** The admin binds only Space, to pause and resume during the turn (not while the menu, the peek, card details or a waiting card covers it, and not in the shop). Key hints and `aria-keyshortcuts` show only for a key the caller binds, so the admin turn draws only the Space chip and the other admin moments draw none. The single screen's Cartas digit chips go until wire-card-play binds them. Owner decisions 2026-12-19: admin v1 keys are Space, card-details Esc, Ctrl/Cmd Z and the Cut In judging Shift keys; wave 6 admin moments bind no new keys.
- **Covers:** screens.md (admin keyboard), later.md (Admin shortcuts)
- **Files owned:** `docs/scope/screens.md` (the admin keyboard line only), `docs/scope/later.md` (the new "Admin shortcuts" entry only), `S/admin/shortcuts.ts`, `S/admin/AdminScreen.stories.tsx` (new Space stories only), `S/admin/moments/turn.tsx` (the `shortcuts` prop only), `C/AdminTurn/AdminTurn.tsx` and its stories, `C/AdminChoice/` (`AdminChoice.tsx`, `ChoiceOption.tsx`, `variants.ts`, `AdminChoice.stories.tsx`), `C/AfterMissPrompt/AfterMissPrompt.tsx` and its stories, `C/TargetPicker/` (`TargetPicker.tsx`, `variants.ts`, stories), `C/StealPicker/` (`StealPicker.tsx`, `variants.ts`, stories), `src/i18n/pt-BR/ui-admin-turn-controls.ts` (delete the unused `keyPass` only), `src/i18n/pt-BR/ui-after-miss-prompt.ts` (delete the unused `keyEsc` only), `S/single/moments/turn.tsx` (the Cartas action's `keys` only)
- **Depends on:** screen-admin, app-shortcuts, wire-card-details, wire-cut-in (same files)
- **Done when:** Space pauses and resumes the admin turn. No other key is bound by `useAdminShortcuts`; the already-shipped Esc (card details), Ctrl/Cmd Z and Cut In Shift keys stay. No component draws a key hint or `aria-keyshortcuts` for a key its caller doesn't bind. The single screen's Cartas action shows no digit chips, and `screens.md` and `later.md` say what the admin binds.

### wire-peek-word

- **Goal:** Show the word behind the warning, only while the button is held, in single-screen mode.
- **Covers:** screens.md (seeing the word)
- **Files owned:** `S/single/moments/peek.tsx`
- **Depends on:** screen-single, ui-peek-word, engine-host-pause
- **Done when:** With the see-the-word reason set, the word shows only while held and the timer stays paused.

### wire-card-target

- **Goal:** Wire choosing the target of an attack in all views. Clicking the attack card in the target picker opens its details.
- **Covers:** cards.md (choosing a target)
- **Files owned:** `{3}/target.tsx`, `C/TargetPicker/` (an optional click on the attack card only, after admin-space-pause)
- **Depends on:** screens, ui-target-picker, engine-choose-target, card-block, card-curse, card-toll, wire-card-details, admin-space-pause (same files)
- **Done when:** From sample states in both modes (the admin in split mode, the single screen otherwise), Block, Curse and Toll each pick a target, and the TV only shows the list. Live split-mode play waits for wire-admin-card-play. Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds.

### ui-x-ray-pick

- **Goal:** Build the X-Ray pick's look, split out of wire-card-position: a new `XRayPick` component, the pick state on `WordBoard` tiles (gold tabs, dimmed open tiles, hover, `dimmed`, `onPickHover`), a `detailTone: "prize"` on `HostControls`, and the label "Posição {n}". It also builds, for any card, the stage pick block (veil with no `z-index`, the card with its ring, "{name} usa {card}", the question and the timer, the word lifted above the veil) and the admin pick head (ring, title, hint, Cancelar and Continuar, with the card and "Carta de {name}" beside a body passed as children). The card, the question, the admin title and the hint come in as props, so wire-card-letter reuses them; the names may become neutral, not `XRay*`.
- **Covers:** design `*-x-ray-position*`, cards.md (X-Ray)
- **Files owned:** new `C/XRayPick/` (component, variants, stories) and `src/i18n/pt-BR/ui-x-ray-pick.ts`, `C/WordBoard/WordBoard.tsx`, `variants.ts` and `WordBoard.stories.tsx` (the pick state only), `C/HostControls/HostControls.tsx` and `variants.ts` (`detailTone: "prize"` only), `src/i18n/pt-BR/ui-position-picker.ts` (the label only), `src/theme/colors.css` (`--color-prize-160: #d9c6ea`), `C/HostControls/HostControls.stories.tsx` (the `PrizeDetail` story only)
- **Depends on:** ui-position-picker, ui-word, ui-host-controls, ui-round-end-raised (same files)
- **Done when:** Stories show the pick on one-row and two-row words, hover, paused (dimmed) and the prize position, matching the `*-x-ray-position*` frames, and the existing WordBoard and HostControls stories look as before. A story shows the stage block and the admin head with Banned Letter through props.

### wire-card-position

- **Goal:** Wire choosing a position for X-Ray, with the pick look from ui-x-ray-pick. In the admin, clicking a card in a player row also opens its details, except during the pick: no card details open then (owner decision 111). Cancelar is undo, card back and time back (decision 110).
- **Covers:** cards.md (X-Ray), owner decisions 110 and 111, design `*-x-ray-position*` (not `host-panel-x-ray-position-details`, which decision 111 rules out)
- **Files owned:** `{3}/position.tsx`, `S/admin/AdminScreen.tsx` (`onPick` on the top word, `dimmed` while paused, and the player rows' card click only), `A/cardDetails.ts` and `A/cardDetails.test.ts` (refusing card details during the X-Ray pick only)
- **Depends on:** screens, ui-word, card-x-ray, engine-card-choice, ui-position-picker, wire-card-details, ui-x-ray-pick
- **Done when:** From a sample state at the X-Ray pick, clicking a hidden position reveals its letter, in the admin in split mode and on the single screen. Cancelar right after the play puts X-Ray back with its time. No card details open during the pick. Each view matches its `*-x-ray-position*` frame, active and paused. Live split-mode play waits for wire-admin-card-play. Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds.

### wire-cut-in

- **Goal:** Wire Cut In at the start of another player's turn.
- **Covers:** cards.md (Cut In)
- **Files owned:** `{3}/cutIn.tsx`, `src/components/CutInTab/`, `S/single/moments/turn.tsx` (hiding the Cut In tabs while the turn player types a word guess only), `C/AdminTurn/AdminTurn.tsx` and `src/i18n/pt-BR/ui-admin-turn-controls.ts` (removing the "não pode mais pedir letras" line only: the disabled alphabet and the HUD already say it)
- **Depends on:** screens, ui-word-guess-input, card-cut-in, wire-undo
- **Done when:** The Cut In offer shows until the first letter, closes on the single screen while the turn player types a word guess, and its guess works in both modes.

### wire-card-details

- **Goal:** Wire the card details modal: open from any card (hand, waiting or the countdown's attack card), mirrored on the TV, closed with Esc, the admin's "Fechar na TV" in the details header or the single screen's X at the top right of the stage, replacing the single-screen fallback. The admin and the single screen have the X; the read-only TV doesn't. `CardDetails` gets the X, and its admin "Fechar na TV" button moves into the header. The admin turn's hand opens details too, replacing the `onOpenCard={noop}` in `S/admin/moments/turn.tsx`. On the single screen an open word peek covers it (`isCovered(view)`), so one Esc doesn't close both.
- **Covers:** screens.md (card details)
- **Files owned:** `{3}/cardDetails.tsx`, `C/CardDetails/` (the X at the top right), `S/admin/moments/turn.tsx` (the `onOpenCard` line only)
- **Depends on:** screens, ui-card-details, engine-card-details, engine-choice-types
- **Done when:** Clicking a card in the admin opens it on the TV, and the X or Esc closes both. The same works on the single screen. The TV never shows the X.

### wire-undo

- **Goal:** Wire the Undo button that names what it would undo from `lastAction`. Each press goes one action further back, across round ends, up to the start of the game; it is disabled with nothing to undo. On the single screen, "Desfazer" sits in the control line (the design puts it there): wire-undo adds it to the `actions` list that `S/single/moments/turn.tsx` passes to `HostControls`. In the admin it is its own moment.
- **Covers:** screens.md (admin keyboard, undo)
- **Files owned:** `S/single/moments/turn.tsx` (the Desfazer entry only), `S/admin/moments/undo.tsx`, `src/screens/undo.ts` (new shared helper), `src/storage/history.ts`, `src/storage/useGame.ts` and `useGame.stories.tsx` (a card play and its follow-up choice as one undo step; a screen switch never undone), `src/screens/single/moments/undo.tsx` (new), `src/screens/moment.ts` (the `"guess"` panel only)
- **Depends on:** screen-single, screen-admin, storage-undo
- **Done when:** Undo after a wrong letter names it and brings back the previous state in both tabs, and a second press goes one more action back.

### shop-skip-broke

- **Goal:** Give no shop turn to a player who can't afford the cheapest option: at their place in the order they get `shopSkipped` with `reason: "broke"` (an optional field, so a chosen skip is unchanged) and no timer. When nobody can pay, skip the whole shopping round with one `shopSkipped` event with `player: null` and `reason: "nobodyCanBuy"` (a variant, not a new kind, so `AN/index.tsx` keeps working) that the TV can show as a short notice (owner decision 88), then straight to the round start. Chained after engine-display-details, which also owns `E/types.ts`. The next timer is delayed by `BROKE_SCENE_MS` per broke skip and by `NOBODY_CAN_BUY_MS` after the notice, both exported from `G/shop.ts` as placeholders (owner decision 100).
- **Covers:** getting-cards.md (card shop: when), owner decisions 82 and 86, owner decision 100
- **Files owned:** `G/shop.ts` and its tests, `E/types.ts` (the `shopSkipped` reason and its `nobodyCanBuy` variant only), `A/nextRound.ts` (the `continueNextRound` lines only: start the round from the state `openShop` returns, so the notice isn't lost), and setup-only `score` bumps (plus one new test in `A/nextRound.test.ts`) in `A/shopSkip.test.ts`, `A/shopBuy.test.ts`, `A/shopBuy.edge.test.ts`, `A/nextRound.test.ts`, `A/nextRound.edge.test.ts`, `A/playerLeaves*.test.ts`, `A/timerExpired.test.ts`, `E/pauseGate.edge.test.ts` and `A/resume*.test.ts` (fixtures start at score 0, below the cheapest price 2), and type-only `player ?? ""` fixes in the test helpers of `G/index.test.ts` and `E/turn.test.ts`
- **Depends on:** shop-round, shop-buy, engine-next-round, engine-display-details (same file)
- **Done when:** Tests show a player below the cheapest price gets a `broke` skip, no turn and no timer, a player with exactly the cheapest price gets a turn, prices changed in the lobby set the cheapest, a chosen skip has no reason, and with nobody able to pay the last-place card is still given out first, then `nextRound` starts the round with no `shop` phase.

### engine-star-word

- **Goal:** Before each round starts, roll the seeded random generator: the word gets a prize star 1 time in 3, and otherwise none (`prizePosition: null`). The 1 in 3 is a Proposed value in `E/config.ts`.
- **Covers:** getting-cards.md (prize position), owner decisions 34 and 84
- **Files owned:** `A/startRound.ts` (`pickPrizePosition` and its caller), `E/config.ts` (the star chance only), and their tests
- **Depends on:** engine-start-round, getting-prize
- **Done when:** Tests show one seed gives a star and another gives none, the roll comes from the action's seed so a replay gets the same stars, a word without a star has `prizePosition: null` and its letters earn no prize card, a star is still never on a vowel, and the chance is read from `config.ts`.

### fix-deflect-two-players

- **Goal:** When no other player can legally take the attack (two players, or any count, owner decision 98), Deflect works like Reverse: the attack goes straight back to the attacker, with no target pick. Its chain link (`defense: "deflect"`, `to` the attacker) is what `anim-deflect-fallback` reads to play the fall-back. Chained after engine-display-details, which also changes `K/deflect.test.ts`. A leave that empties an open Deflect target pick also falls back on the attacker instead of decision 37's discard (owner decision 99).
- **Covers:** cards.md (Deflect), owner decision 87, owner decisions 98 and 99
- **Files owned:** `K/deflect.ts` and its tests, `A/playerLeaves.ts`, `A/playerLeaves.test.ts` and `A/playerLeaves.edge.test.ts` (the Deflect pick fall-back only), `A/playDefense.ts` (a doc comment only), `E/redirect.ts`, `K/reverse.ts` and `K/reverse.edge.test.ts` (canPlay without the played defense, owner-approved)
- **Depends on:** card-deflect, card-reverse, engine-display-details (same test file)
- **Done when:** Tests show with two players Deflect can be played, sends the attack back to the attacker (who gets a countdown if they hold a defense), reports `attackRedirected` with `defense: "deflect"` and a chain link to the attacker, and is refused where Reverse would be (a Toll sent back to an attacker who is out). With three players it still opens the target pick.

### engine-display-details

- **Goal:** Type change: two details the screens and animations need. An optional `revealed` on the `roundEnd` phase (the positions the round's end turned over, as in the `roundEnded` event), set by `closeRound` after a guess and on "nobody", and left out (not `[]`) on a completed word so the `callLetter`, `chooseCard` and X-Ray tests don't change; and the used defense's hand `index` on `attackDefended` and `attackRedirected`, set by `playDefense`. Merges before the other wave-6 task that owns `E/types.ts` (shop-skip-broke).
- **Covers:** owner decisions 81 and 85, design `animations` (Ataque, Rodada)
- **Files owned:** `E/types.ts`, `E/round.ts`, `A/playDefense.ts` and their tests, and the tests that compare those events or phases as a whole: `K/shield.test.ts`, `K/shield.edge.test.ts`, `K/capture.test.ts`, `K/deflect.test.ts`, `A/guessWord*.test.ts`, `K/all-or-nothing*.test.ts`, `K/extra-life.edge.test.ts` and `A/playerLeaves.test.ts`
- **Depends on:** engine-round-state, engine-reaction-window, engine-guess-word, engine-event-details
- **Done when:** Tests show a guessed round's phase names the positions the guess turned over, a "nobody" round names the positions the end turned over, a completed word's leaves `revealed` out, the public view passes it through unchanged, and each defense event names where the card sat in the hand.

### fix-reverse-order

- **Goal:** Put the used defense back where it sat in the hand in the duel copy, so with two face-up defenses the Reverse scene (and Deflect, Shield and Capture, which build the copy the same way) keeps the countdown's order instead of swapping them.
- **Covers:** design `animations` (Ataque)
- **Files owned:** `AN/anim-attack-redirect.tsx`, `AN/anim-attack-defend.tsx` and their stories, new `AN/anim-attack-redirect.timing.ts` and `AN/anim-attack-defend.timing.ts` (their existing timings, same values, owner choice)
- **Depends on:** engine-display-details, anim-attack-redirect, anim-attack-defend
- **Done when:** Stories with two face-up defenses play Reverse, Deflect, Shield and Capture with the cards in the order the countdown drew them, and the one-defense stories play as before. Any timing it adds or changes is an exported constant (owner decision 101); timings it leaves alone may stay inline.

### ui-word-wrap

- **Goal:** On the stage, a phrase too long for one row wraps between words onto a second row instead of shrinking.
- **Covers:** screens.md (stage)
- **Files owned:** `C/WordBoard/`, `C/Stage/variants.ts` (the word slot's height only, if two rows need it)
- **Depends on:** ui-word, ui-position-picker, ui-word-guess-input, responsive-fit
- **Done when:** Stories show the longest phrase in `src/words/` on two rows split between words, with larger tiles than the one-row shrink gave it, a phrase that fits staying on one row, and the guess input and clickable positions working on two rows. Tiles keep their order in the DOM, which `anim-letter` and `anim-round-end` count on.

### ui-round-end-raised

- **Goal:** Keep the letters the round's end turned over raised on the round-end screen, as the round-end animation leaves them, so the handover has no jump: with "+2" after a guess, and with no "+2" on "Ninguém acertou". On a word that wraps to two rows, the "+2" is a badge inside each raised tile (design `tv-round-end-two-rows`), and the wrapped word is drawn at the stage size (total zoom 0.548, top 200).
- **Covers:** owner decisions 81 and 85, design `tv-round-end`, `animations` (Rodada), design `tv-round-end-two-rows`
- **Files owned:** `C/RoundEnd/`, `C/WordBoard/` (a `raised` option on the stage look), `S/single/moments/roundEnd.tsx` (passes `phase.revealed`), `AN/anim-round-end.tsx` (the wrapped-word badge), new `AN/anim-round-end.timing.ts` (decision 101), `src/theme/colors.css` (the `--color-gold-890: #2a2010` token for the badge, owner-approved)
- **Depends on:** engine-display-details, ui-word-wrap (same files), ui-round-end, anim-round-end, screen-single
- **Done when:** Stories show a guessed round with its turned tiles raised and "+2" under each, "Ninguém acertou" raised with no "+2", and a completed word flat. On the screen side only, the raised tiles match the last frame of `anim-round-end`'s guessed and "nobody" stories. A wrapped guessed phrase shows the "+2" as a badge inside each raised tile, as `tv-round-end-two-rows` draws it (in tile px: left 16, top 244, 110×66, radius 16, `#2a2010` fill, inset 3 px `#9b8966` ring, "+2" in Share 700 52 px `#f0d48a`), in both `C/RoundEnd` and `anim-round-end`; one-row words keep the chip under the tile. `RoundEnd` draws a wrapped word at total zoom 0.548 (184 px tiles), starting at top 200, and `anim-round-end`'s last frame matches it in Storybook. Two-row "Ninguém acertou" and "Palavra completa" shrink to zoom 0.466 from top 246 (design's answer), clear of the pedestal names, and the two-row "+2" badge pops in place with the one-row chip's timing. The "+2" is one constant, `LETTER_POINTS = 2`, until the real points follow-up below. Any timing it adds or changes is an exported constant (owner decision 101); timings it leaves alone may stay inline.

### anim-cleanup

- **Goal:** Move the `track` helper, duplicated in `anim-earn-card` and `anim-shop`, into `AN/motion.ts`, and give `IncomingCard` and `StreakTray` `data-part` names for the parts `anim-earn-card` moves, so it finds them by name instead of by position in the DOM.
- **Covers:** design `animations`, the shared helpers from anim-kit
- **Files owned:** `AN/motion.ts`, `AN/anim-earn-card.tsx`, `AN/anim-shop.tsx`, `C/IncomingCard/IncomingCard.tsx`, `C/StreakTray/StreakTray.tsx`
- **Depends on:** anim-kit, anim-earn-card, anim-shop, ui-incoming-card, ui-streak-tray
- **Done when:** One `track` exists, in `motion.ts`, used by both animations; `anim-earn-card` finds the incoming card's and the tray's parts by `data-part`; every `anim-earn-card` and `anim-shop` story plays as before. Any timing it adds or changes is an exported constant (owner decision 101); timings it leaves alone may stay inline.

### ui-control-line-fit

- **Goal:** Make the single screen's bottom control line fit at about 1200 px wide: quiet commands (no button frame, such as "Continuar", a plain "Passar a vez", "Desfazer letra", "Não usar") put a smaller shortcut keycap under their label; framed buttons ("Chutar a palavra", the gold main button) keep it beside the label. The first step writes a design-change request to `inbox/design/ui-control-line-fit.md` for the keycap placement and size, and building waits for the answer.
- **Covers:** screens.md (single screen)
- **Files owned:** `C/HostControls/`, `src/i18n/pt-BR/ui-host-controls.ts` (the letter-limit status: "Sem mais letras", no hint), `S/single/moments/turn.tsx` and `S/single/moments/cutIn.tsx` (a short "Desfazer" undo label only)
- **Depends on:** ui-host-controls, screen-single, wire-undo
- **Done when:** At about 1200 px wide, no action covers the status text ("Cartas 2", the turn status) and the time-up status isn't cut short, in the single-screen stories, matching the design's answer.

### engine-duplicate-defenses

- **Goal:** Let a player hold more than one copy of a defense card (owner decision 119): draws and earns no longer skip a defense the player holds, and Card Steal can take any revealed defense whatever the thief holds hidden. Every other card keeps the one-copy rule. Check every place that finds a hand card by its id (a Reverse or Deflect played with two copies held) and every list keyed by card id.
- **Covers:** cards.md (hand rules, Card Steal), owner decision 119
- **Files owned:** `E/deck.ts`, `E/hand.ts`, `K/card-steal.ts` (`takeable`, `canTarget`, the steal ending), `E/redirect.ts`, `E/actions/resolveIncomingCard.ts` (it refused a second copy, leaking the face-down match) and their tests; `E/getting/starting-hand.test.ts`, `E/actions/createGame.replay.test.ts`, `E/actions/shopBuy.edge.test.ts`, `E/actions/playAgain.edge.test.ts`, `E/getting/streak.test.ts`; new `E/duplicate-defenses.test.ts`
- **Depends on:** card-steal, fix-deflect-two-players
- **Done when:** Tests named after the rule show two copies of a defense drawn, earned and stolen, a non-defense still left out, a steal never refused because of a hidden defense, and Reverse or Deflect played correctly with two copies held.
