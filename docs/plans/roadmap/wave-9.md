# Wave 9

Abbreviations and rules: [roadmap](../roadmap.md).

Gameplay polish: three small fixes the scope already answers, three gaps the owner settled (decisions 230 to 232), and the owner's request to let the host mark a player away ("Ausente") and back, keeping them in the match (2026-12-23). The owner accepted the sit-out rules (decision 229); they are in [screens.md, Player away](../../scope/screens.md#corrections-during-a-game), which wins over the task text here.

A task that needs a design writes to the design inbox while planning; building waits for the answer.

## To do

### sit-out-getting

- **Goal:** Away players and getting cards. The rules ([screens.md, Player away](../../scope/screens.md#corrections-during-a-game)): no last-place card and no shop turn while away, and they are left out of the "who is last" comparison, the joiner's starting score included; a player back again can get the last-place card at once; no new starting hand on return. It fills in `awayInShop`: going away on your own shop turn skips it and pays nothing, with the "nobody can buy" check as `leaveShop` does; coming back mid-shop gives a shop turn if their seat hasn't passed. Coming back during the "nobody can buy" notice reopens the shop for a player who can pay (owner decision 238). It also lifts the menu's shop grey from sit-out-menu.
- **Covers:** getting-cards.md (last place, card shop), screens.md (Player joins), [screens.md, Player away](../../scope/screens.md#corrections-during-a-game)
- **Files owned:** `G/last-place.ts`, `G/shop.ts` (`awayInShop` and the shop order) and their tests, `A/playerJoins.ts` (the last-place score) and its test, `S/gameMenu.ts` (lifting the shop grey only)
- **Depends on:** sit-out-types, sit-out-engine (the shop order uses its `nextStarter`), sit-out-menu (same file: `S/gameMenu.ts`)
- **Done when:** Tests, each named after its rule, show: an away player in last place gets no card and the next present one does; a player back again in last place gets it; a joiner's score ignores away players; the shop order skips away players; a player back before their seat gets a shop turn and one back after it doesn't; away on the current shop turn moves on, or shows the notice when only broke players are left; the last shopper going away starts the round, which never refuses with two present players; the same actions replay to the same game. The menu's away and back work in the shop. rules-tester joins.

### skip-word-menu

- **Goal:** "Pular palavra" in the game menu, on the admin and the single screen, greyed when no word is in play, and while a full-hand choice or a card shown until Continuar waits.
- **Covers:** screens.md (Skipping the word), owner decisions 230 and 236
- **Files owned:** `C/GameMenu/GameMenu.tsx`, its `variants.ts` and stories, `S/gameMenu.ts` (its props), `src/i18n/pt-BR/skip-word-menu.ts`
- **Depends on:** skip-word-engine, sit-out-menu and sit-out-getting (same files). The plan writes to the design inbox (`inbox/design/skip-word-menu.md`); building waits for the answer
- **Done when:** Stories show it enabled and greyed, and clicking it as designed sends `skipWord`. `pnpm test:stories` on `C/GameMenu`. design-reviewer joins.

### card-refusal-reason

- **Goal:** When the turn player's Block, Toll, Pressure or Card Steal can't be played, its card details say why in one line, with the look and place of All or Nothing's reason (`ClosedReason`). The plan writes the texts in Portuguese for the owner to approve. Only the card details: the admin's card row stays as it is.
- **Covers:** screens.md (Other cards that can't be played), owner decision 232
- **Files owned:** `E/types.ts` (one `HostView` field), `E/view.ts` (filling it) and its test, `S/cardPlay.ts`, `C/AdminTurn/ClosedReason.tsx` and its part of `C/AdminTurn/variants.ts`, `S/admin/moments/cardDetails.tsx`, `S/single/moments/cardDetails.tsx` and their stories, `src/i18n/pt-BR/card-refusal-reason.ts`
- **Depends on:** sit-out-targets (same file: `E/view.ts`, and away players change who can be picked), skip-word-engine (same file: `E/types.ts`)
- **Done when:** Tests, each named after its rule, show the reason for each of the four cards, none when the card can be played, and the right one when only away players are left to pick; stories on both screens show the longest text; All or Nothing's reasons are unchanged. `pnpm test:stories` on the two card details files. design-reviewer joins.

## Done

### sit-out-menu

- **Goal:** In the game menu, on both the admin and the single screen, each player row gets the control to mark them away or back. It is greyed with its reason when the engine refuses: two present players left, the podium, a Cut In guess, their own card choice waiting, and the shop until sit-out-getting lifts it. Remove is greyed with two present players left, not two players.
- **Covers:** [screens.md, Player away](../../scope/screens.md#corrections-during-a-game), owner decision 229
- **Files owned:** `C/GameMenu/GameMenu.tsx`, its `variants.ts` and stories, `S/gameMenu.ts` (the away and back props and `canRemove`), `src/i18n/pt-BR/sit-out-menu.ts`
- **Depends on:** sit-out-types; merges after sit-out-engine. The plan writes to the design inbox (`inbox/design/sit-out-menu.md`); building waits for the answer
- **Done when:** Stories show a present and an away player, the control greyed with each reason, Remove greyed with two present players among more, eight players with some away, and a long name; clicking sends the right action. `pnpm test:stories` on `C/GameMenu`. design-reviewer joins.

### sit-out-engine

- **Goal:** The host marks a player away and back. The rules ([screens.md, Player away](../../scope/screens.md#corrections-during-a-game)):
  - Away and back work any time removing a player works, never at the podium, and are refused during a Cut In guess. If it is their turn, the turn passes and their streak resets. During the shop, `awayInShop` answers (sit-out-getting).
  - Away is refused while their own full-hand choice, a shown card or their last-place card choice waits, until they choose.
  - Their score, hand and hidden defenses stay; while away they play nothing (Cut In and Pressure included). A Block, Pressure or Curse on them waits; a Pressure on a turn already running is spent, as today. Their banned letter lifts when their seat comes round (owner decision 46). A Toll they cast still pays out. Rare cards keep counting down.
  - Turns skip them; the round ends with no winner when every present player is out. They stay on the scoreboard and podium and can still win.
  - Open picks and countdowns where they are the caster, the target or the redirector end, and the card goes back to whoever played it. The cancel window closes, as for leaving (owner decision 205). A player who is only one of the choices can no longer be picked but stays listed, greyed, and the pick goes on unless nobody is left.
  - Coming back is immediate: they play when the turn reaches their seat; out already this round stays out.
  - At least 2 players stay present: away is refused when it would leave fewer, and so is removing a player (`A/playerLeaves.ts` counts present players, not all of them). Away players count toward the 8.
  - "Jogar de novo" starts everyone present.
- **Covers:** [screens.md, Player away](../../scope/screens.md#corrections-during-a-game), owner decision 229
- **Files owned:** a new `A/playerAway.ts` and its tests, `E/turn.ts` (`findTurn` only), `E/round.ts` (`roundOver` only), `A/playCard.ts` (the owner check only), `A/playerLeaves.ts` (exporting its step-ending helpers, and the present-players guard) and its guard test, `A/startRound.ts` (`nextStarter` only) and its test, `A/playAgain.test.ts` (one test), `E/reduce.test.ts` (deleting sit-out-types' "for now" test only)
- **Depends on:** sit-out-types. Runs in parallel with sit-out-targets
- **Done when:** Tests, each named after its rule, cover every bullet above, also: away on the turn passes it with the streak reset; away during their attack's countdown, their Deflect pick and a pick aimed at them gives the card back and closes the cancel window; a Block on an away player is still there when they come back; away is refused while their full-hand choice waits; two present players refuse a third away and refuse a removal; the podium and a Cut In guess refuse both actions; the same actions replay to the same game. Whichever of sit-out-engine and sit-out-targets merges second merges main in first and adds the dead-end tests to `A/playerAway.test.ts`: a Block pick and a Deflect pick whose only valid target goes away. rules-tester joins.

### skip-word-engine

- **Goal:** A `skipWord` host action that ends the round as if every player were out: the word is revealed, nobody wins, letter points stay, and streaks, the next starter, the last-place card, the shop and the game's end follow as they do after such a round. It works with the menu open and has its undo label. The plan says what happens to a pick, a countdown, a word guess or a card choice open at that moment, and asks the owner where the scope has no answer.
- **Covers:** rules.md (Round end: word skipped), owner decisions 230 and 235 to 237
- **Files owned:** a new `A/skipWord.ts` and its tests, `E/types.ts` (the action only), `E/reduce.ts` (its `refusedWhileHeld` entry only), `src/screens/undo.ts` (its entry), `src/i18n/pt-BR/skip-word-engine.ts` (the undo label and the round end's text), `K/cut-in.ts`, `C/RoundEnd/lines.ts` and its stories, `src/storage/history.test.ts` (one test), `E/lastPlaceHold.edge.test.ts` (its action list)
- **Depends on:** sit-out-types (same files: `E/types.ts`, `E/reduce.ts`, `src/screens/undo.ts`). It reuses `closeRound` without editing `E/round.ts`, which sit-out-engine owns
- **Done when:** Tests, each named after its rule, show: a skip gives the same round end as every player being out, with letter points kept; it counts toward a Rounds game; it is refused with no word in play; each step the plan names ends as planned; undo brings the turn back; the same actions replay to the same game. rules-tester joins.

### sit-out-look

- **Goal:** An away player looks away wherever their seat is drawn: the TV and single-screen stage panels, the admin's player panel, and the target and steal pickers' rows. The TV still never shows which defense a face-down card is.
- **Covers:** [screens.md, Player away](../../scope/screens.md#corrections-during-a-game), design README (seats)
- **Files owned:** `C/PlayerPanel/` (component, `variants.ts`, `icons.tsx`, stories), `C/TargetPicker/` and `C/StealPicker/` (the away row only, if the design gives them one), `src/i18n/pt-BR/sit-out-look.ts`
- **Depends on:** sit-out-types. The plan writes to the design inbox (`inbox/design/sit-out-look.md`); building waits for the answer. Runs in parallel with sit-out-engine and sit-out-menu
- **Done when:** Stories show an away player beside out, blocked and current players, eight players with two away, and an away player with a full hand of face-down cards; `pnpm test:stories` on the touched component folders. design-reviewer joins.

### sit-out-targets

- **Goal:** While away, a player can't be targeted, stolen from or deflected to, and no card that needs a target can be played when only away players would be left to pick. They show in pickers as not pickable (greyed, never hidden, through `HostView.targets`).
- **Covers:** cards.md (the cards that pick a player), [screens.md, Player away](../../scope/screens.md#corrections-during-a-game)
- **Files owned:** `A/chooseTarget.ts`, `E/redirect.ts` (`canRedirectTo`), `E/view.ts` (`targets` only), `K/deflect.ts` (`deflectFallback`), `K/card-steal.ts` and the other card files whose `canPlay` or `canTarget` counts who can be picked (Toll's `inRound`, for one), and their tests
- **Depends on:** sit-out-types, fix-jogar-after-reload (same file: `E/view.ts`). Runs in parallel with sit-out-engine
- **Done when:** Tests, each named after its rule, show: an away player is never in `targets`, is refused by `chooseTarget` and `chooseRedirectTarget`, and is never a Card Steal victim; a Deflect with only the attacker and away players left falls back as decision 99 says; Toll can't be played when every other present player is out; a player back again can be picked at once. If this merges second, it adds the dead-end tests named in sit-out-engine. rules-tester joins.

### hide-cursed-worth

- **Goal:** The admin's "Letra vale" badge is hidden while the turn player is cursed, because the next correct letter earns nothing. The points on closed tiles already do this through `letterWorth`.
- **Covers:** screens.md (Points on closed tiles), owner decision 231
- **Files owned:** `C/AdminTurn/AdminTurn.tsx` and its stories
- **Depends on:** nothing
- **Done when:** A story with a cursed player and an active Double shows no "Letra vale" badge; the played Double's own marks stay. `pnpm test:stories` on `C/AdminTurn`.

### sit-out-types

- **Goal:** The type change for sit-out, with no behavior yet: an `away` flag on `Player`, kept apart from `out` (a save without it reads as present), and the two host actions to mark a player away and back (the plan names them). `PublicPlayer` carries the flag to every view. Both actions work with the menu open, so they are not refused while held. Each gets its undo label. `G/shop.ts` gets a stub `awayInShop` that refuses both actions during the shop, for sit-out-engine to call and sit-out-getting to fill in.
- **Covers:** [screens.md, Player away](../../scope/screens.md#corrections-during-a-game), owner decision 229
- **Files owned:** `E/types.ts` (the flag and the two actions only), `E/reduce.ts` (the two `refusedWhileHeld` entries only), `src/screens/undo.ts` (the two entries), `src/i18n/pt-BR/sit-out-types.ts` (the undo labels), `G/shop.ts` (the `awayInShop` stub only), `src/fixtures/index.ts` only if a sample player needs the flag to compile
- **Depends on:** fix-jogar-after-reload (same file)
- **Done when:** `pnpm typecheck` passes, the full engine run is unchanged, and a test shows both actions return the state unchanged for now.

### fix-letter-limit-look

- **Goal:** Uncalled letters stop looking clickable when the turn player can't call letters: at the wrong-letter limit, and under the host's pause, which also blocks calls. Today the admin's `AdminTurn` passes no `onLetter` and `Alphabet` keeps the normal `unused` look (admin `CutIn` story `AtLetterLimit`); the single screen draws read-only wells. The owner's rule is to grey out what can't be used, never hide it. No design frame draws it, so the plan's design request covers both screens and both states.
- **Covers:** rules.md (Turns: the wrong-letter limit, pauses), owner decision 133
- **Files owned:** `C/Alphabet/Alphabet.tsx`, its `variants.ts` and stories, `C/AdminTurn/AdminTurn.tsx` (the `Alphabet` call only) and its stories, `S/admin/moments/cutIn.stories.tsx` (the `AtLetterLimit` story only), and, only if the design answer changes the single screen, `S/single/moments/turn.tsx`, `C/StageFooter/StageFooter.tsx` (passing the look through) and their stories
- **Depends on:** nothing. The plan writes to the design inbox (`inbox/design/fix-letter-limit-look.md`); building waits for the answer
- **Done when:** At the limit and under the pause, on each screen the design answer covers, the uncalled letters have the disabled look, aren't buttons and keep their called, wrong and banned looks; letters that can be called look as today; the Alphabet stories show each state. `pnpm test:stories` on `C/Alphabet`, `C/AdminTurn`, the admin cut-in stories and any single stories touched. design-reviewer joins.

### fix-jogar-after-reload

- **Goal:** After a reload with a card's details open, Jogar is enabled when the card can be played, instead of staying grey until the card is reopened. Today `useCardPlay` (`S/cardPlay.ts`) remembers `view.playable` from before the details opened, and a reload loses that memory. A `HostView` field gives the screens whether the open card could be played with its details closed; the plan names it. The host's pause stays checked in `useCardPlay`, as today, not in the field.
- **Covers:** screens.md (Card details), owner decision 133 (Jogar greyed only while the card can't be played)
- **Files owned:** `E/types.ts` (the one `HostView` field), `E/view.ts` (filling it) and its test, `S/cardPlay.ts`, `S/single/moments/cardDetails.stories.tsx` and `S/admin/moments/cardDetails.stories.tsx` (one story each)
- **Depends on:** nothing
- **Done when:** A test, named after its rule, shows the field says the open card can be played when it could be with its details closed, and can't when the card is refused (a played Double, a closed All or Nothing, another player's card); `useCardPlay` keeps no state of its own; one story on each screen mounts with a playable card already open and finds Jogar enabled. `pnpm test:stories` on the two card details story files. rules-tester joins.

### fix-admin-countdown-resume

- **Goal:** On the admin, the defense countdown under the host's own pause shows Continuar, as the Deflect pick, the shop and the discard already do. Today `AdminCountdown` has no `onResume`, so after closing the menu paused the host has to reopen it to resume. Only the defense countdown: the after-miss pause and Cut In keep resuming from the menu (screens.md).
- **Covers:** screens.md (Views and host: pausing), the pattern of `AdminShop` and `AdminDiscard` in `C/AdminChoice/AdminChoice.tsx`
- **Files owned:** `C/AdminChoice/AdminChoice.tsx` (`AdminCountdown` only) and its stories (the countdown's), `S/admin/moments/reaction.tsx` (the `Countdown` function only) and `S/admin/moments/reaction.stories.tsx`
- **Depends on:** nothing
- **Done when:** A story with the countdown under the manual pause shows Continuar, which sends `setPause` with `manual` and `paused: false`; under the menu or card details alone there is no Continuar; the answers stay disabled while paused. `pnpm test:stories` on `C/AdminChoice` and the admin reaction stories. design-reviewer checks it against the existing `ResumeButton` look.
