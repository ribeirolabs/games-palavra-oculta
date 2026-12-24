# Later

Asked for, but in no wave yet. `wire-admin-shortcuts` was parked by the owner on 2026-12-19, with its plan on the branch `wire-admin-shortcuts`. The others are from 2026-12-19 and have no plan. `wire-admin-shortcuts` is also in [later.md](../../scope/later.md).

## To do

### wire-admin-shortcuts

- **Goal:** Fill in `useAdminShortcuts` with the turn shortcuts: typed letters, Acertou, Errou, pass and pause. Space doesn't turn the pause on while a card waits for a discard choice (`pendingCards`). It doesn't bind Ctrl/Cmd Z: wire-undo owns that.
- **Covers:** screens.md (admin keyboard)
- **Files owned:** `S/admin/shortcuts.ts`
- **Depends on:** screen-admin, app-shortcuts, admin-space-pause (same file)
- **Done when:** Each turn shortcut shown in `host-panel` works, and Shift → (pass) does nothing unless `canPass`. Other moments add their own keys. Delayed by the owner (2026-12-19): stays todo, its plan parked on branch `wire-admin-shortcuts` (3e38e5a); admin-space-pause ships Space first.

## Done

### fix-held-card-rules

- **Goal:** Apply decisions 221 to 223 on held streak and prize cards. (1) On the last round the podium waits for Continuar on a held card (today `nextRound` goes to the podium and drops it). (2) A player joining at round end waits for Continuar while a card is shown (today it is allowed). (3) Rename `cardEarned.fullHand` to `waits` everywhere it is read (engine, screens, sounds, stories, docs).
- **Covers:** rules-tester findings, 2026-12-21; decisions 221 to 223
- **Files owned:** the held-card code under `src/engine/getting/` and its edge tests, `nextRound`, the join action, and every reader of `fullHand`, plus `docs/scope/getting-cards.md` (the session lists them in its plan)
- **Depends on:** nothing
- **Done when:** Tests per rule pass, the rules-tester finds nothing new, and no `fullHand` is left.

### fix-held-card-discard

- **Goal:** A held streak or prize card (`isHeldCard`) with room in the hand accepts only Continuar. `resolveIncomingCard` must refuse any choice but `discard === hand.length` for it, so no card is thrown away or given up. Merge the tests from branch `worktree-agent-a5f58110d8f7e30ee` (commit e8d0c0e, `src/engine/getting/streak.hold.edge.test.ts`); its two failing tests must pass.
- **Covers:** rules-tester finding on held cards, 2026-12-21 (follow-ups in `roadmap.md`)
- **Files owned:** `src/engine/getting/resolveIncomingCard.ts`, `src/engine/getting/streak.hold.edge.test.ts`
- **Depends on:** nothing
- **Done when:** The two failing tests pass, the engine suite passes, and rules-tester finds nothing new.

### fix-layer-stories

- **Goal:** The five "Layer …" stories in `src/animations/index.stories.tsx` pass: their mock view lacks `phase`, and `activePlayer` reads it.
- **Covers:** failing stories found on main, 2026-12-21 (follow-ups in `roadmap.md`)
- **Files owned:** `src/animations/index.stories.tsx`
- **Depends on:** nothing
- **Done when:** The stories pass, also on the retry, and the cause is reported.

### fix-details-stories

- **Goal:** The three admin card details stories pass: `screens/admin/moments` bannedLetter "Details Open", position "Row Card Opens Details", incomingCard "Under Card Details". The details title exists but is not visible when the story checks it.
- **Covers:** failing stories found on main, 2026-12-21 (follow-ups in `roadmap.md`)
- **Files owned:** `src/screens/admin/moments/*.stories.tsx`
- **Depends on:** nothing
- **Done when:** The stories pass, also on the retry, and the cause is reported.

### fix-flaky-stories

- **Goal:** `components/XRayPick` "Stage Long Name" (measures the card while the idle turn moves it) and `Hooks/useSounds` "Rules" (the sound log has extra round-end sounds) pass every time.
- **Covers:** failing stories found on main, 2026-12-21 (follow-ups in `roadmap.md`)
- **Files owned:** `src/components/XRayPick/XRayPick.stories.tsx`, `src/hooks/useSounds.stories.tsx`
- **Depends on:** nothing
- **Done when:** The stories pass, also on the retry, and the cause is reported.

### anim-ban-letter

- **Goal:** Animate a Banned Letter ban on the TV and the single screen, from design's answer to wire-card-letter: when played, the card flies from the hand to the top (0.55 s, `out`) while the backdrop comes in, with the word and the alphabet above it; when a letter is picked, the card flies down onto it and shrinks to the tile's size (0.45 s, `io`) and is gone, the letter turns banned and the sign pops in (scale 1.4 → 1, 0.24 s, `back`), then the backdrop lifts (0.3 s) and the same player's turn goes on (decision 117). X-Ray gets the same flight up, approved by design. Until it lands, the letter just turns banned when the backdrop lifts. It needs a ban event, which card-banned-letter doesn't emit today.
- **Covers:** design `animations`, design answer to wire-card-letter (copied here and in its plan's "Not included")
- **Files owned:** The "Files owned" list in `docs/plans/anim-ban-letter.md` (branch `anim-ban-letter` until it merges)
- **Depends on:** wire-card-letter
- **Done when:** Stories play the ban with these timings, from exported constants (owner decision 101).

### anim-cancel-play

- **Goal:** Play a card's play in reverse when Cancelar undoes it (decision 110), on the TV and the single screen. From design's answer to wire-card-position: the card travels from the top of the backdrop back into its hand slot in 0.5 s, `io` (the play is 0.55 s, `out`); the slot opens as it arrives and the card doesn't fade; the caption and the backdrop fade out together in 0.3 s; the timer number jumps back with no count-up. X-Ray first, then every picker's Cancelar. Until it lands, Cancelar snaps back with no motion. Owner's choice, 2026-12-19.
- **Covers:** owner decision 110, design `animations` (the play), design answer in `inbox/dev/wire-card-position.md` (copied here, since inbox files are deleted after a merge)
- **Files owned:** Set by its plan
- **Depends on:** wire-card-position, wire-card-target, wire-card-steal, wire-card-letter, anim-ban-letter (merges first)
- **Done when:** Stories cancel each picker's card and play the reverse motion with these timings, from exported constants (owner decision 101).

### round-end-points

- **Goal:** Show where each player's points of the round came from on all three round ends (design idea 3, "Faixas empilhadas": gold for word points, rust for a Toll share, a thinner grey "Letras +N" for letter points). Keep word points and letter points apart in the engine, and show on the tiles what each letter really paid ("+4" with Double, "+6" with All or Nothing), not always "+2".
- **Covers:** owner request of 2026-12-20 (owner decisions), `docs/design/screens/round-end-points-ideas.html`, design's answer to `inbox/design/round-end-points.md`
- **Files owned:** Set by its plan. Likely `C/RoundEnd`, `C/Pedestal`, `C/WordBoard`, `AN/anim-round-end.tsx`, `E/types.ts`, `A/guessWord.ts`, `S/RoundResults.tsx` and the round-end texts
- **Depends on:** Needs design (inbox). `E/types.ts` changes go one at a time (card-pressure-anytime, anim-remove-letters)
- **Done when:** The three round ends show the bands for every player and the real points on the tiles, with tests and stories.

### anim-remove-letters

- **Goal:** Animate Eliminar 1 letra and Eliminar 3 letras on the TV and the single screen, so it's clear which letters the card removed. The host's panel also highlights them (owner decisions). Today they turn red in the same frame as the click. Needs a new engine event with the removed letters; the cards send none today.
- **Covers:** cards.md (Remove 1 Letter, Remove 3 Letters), owner request of 2026-12-20, design's answer to `inbox/design/anim-remove-letters.md`
- **Files owned:** Set by its plan
- **Depends on:** anim-ban-letter (merged), and anim-attack-open where its plan finds shared files (`AN/index.tsx`, `AN/motion.ts`)
- **Done when:** Stories play one letter and three letters, with timings from exported constants (owner decision 101).

### anim-attack-open

- **Goal:** Animate playing a target or steal card on the TV and the single screen: the card flies to the centre, then the board splits and the player list comes in. Today those cards snap in, and after anim-cancel-play they fly back on Cancelar.
- **Covers:** design `animations` (`opening`)
- **Files owned:** Set by its plan
- **Depends on:** anim-ban-letter (its `cardPlayed` event), anim-cancel-play
- **Done when:** Stories play the opening of a target card and of Card Steal, with timings from exported constants (owner decision 101).

### double-whole-turn

- **Goal:** Once played, Double doubles every point the player makes until that turn ends. Earlier points stay as they were, and the card stays lifted in the hand until the turn is over.
- **Covers:** cards.md (Double, X-Ray), screens.md (Word value), owner decisions of 2026-12-20
- **Files owned:** Listed in its plan, `docs/plans/double-whole-turn.md`
- **Depends on:** nothing. Likely conflicts: `motion.ts` with anim-attack-open and anim-remove-letters; `anim-card-play.tsx` with anim-attack-open; `anim-ban-letter.tsx`, `types.ts` and `AdminTurn/` with anim-remove-letters
- **Done when:** As the plan says.

### check-words

- **Goal:** The words page: in split mode, the host sees the game's words before round 1 and can redraw or edit any of them.
- **Covers:** screens.md (Words page), rules.md (Word list), owner decisions of 2026-12-20, `docs/design/screens/host-panel-words.html`, design's answer in `inbox/dev/next-word-swap.md`
- **Files owned:** Set by its plan
- **Depends on:** Set by its plan
- **Done when:** The page works as the scope says, with tests and stories.

### round-end-double

- **Goal:** Give Double its own band on the three round-end pedestals: the points the player had only because of Double. The other bands show their points without Double, so the bands add up to the round's points. After a doubled word, Double's band opens before any Toll takes its share.
- **Covers:** rules.md (Round end), cards.md (Double), owner request of 2026-12-20, the spec and the Toll answer in `inbox/dev/round-end-double.md`, the five Double frames of `docs/design/screens/tv-round-end-points.html` and `rd_dobro` in the animations
- **Files owned:** As in its plan, `docs/plans/round-end-double.md`
- **Depends on:** double-whole-turn (merged); the design wait is over. Approved and being built.
- **Done when:** The three round ends show Double's points, with tests and stories.

### drop-turn-counters

- **Goal:** Remove `turn.cardsPlayed`, `turn.lettersCalled` and `turn.guesses`, which no production code reads after cards-mid-turn (decision 172) but which stay in fixtures, tests and stories.
- **Covers:** cleanup, from the cards-mid-turn plan
- **Files owned:** Set by its plan
- **Depends on:** cards-mid-turn (merged), and every other open branch being merged
- **Done when:** The three fields are gone and all checks pass.

### engine-card-play-time

- **Goal:** Record in the engine the turn time left at the play and at the Card Steal pick's opening, plus a pure helper for the cancel window. Split out of card-cancel-window (owner-approved).
- **Covers:** owner decisions of card-cancel-window (195 to 197 and 199 to 201)
- **Files owned:** Set by its plan, on the card-cancel-window branch. Changes `E/types.ts`: it and engine-bet-view merge one after the other
- **Depends on:** engine-bet-view (same files `E/types.ts`, `E/view.ts`; it merges first and this rebases). card-cancel-window depends on it
- **Done when:** The time is recorded at both moments, with tests and a helper test.

### card-cancel-window

- **Goal:** Give a played card a 5-second window, on the turn timer, to be cancelled from its picker (target, X-Ray position, Card Steal, Banned Letter), so Cancelar can't be used to stall and get the time back (owner decisions 114 and the three of 2026-12-20). After the window Cancelar is disabled and the pick must be finished; the host's Desfazer isn't limited. The window shows on the admin, the single screen and the TV.
- **Covers:** Cancel window for played cards (no longer in scope/later.md), owner decisions 110 and 114 and the new ones
- **Files owned:** Set by its plan
- **Depends on:** engine-card-play-time (merges first); wire-card-target, wire-card-position, wire-card-steal, wire-card-letter (merged). Needs design (inbox): `inbox/design/card-cancel-window.md`
- **Done when:** As its plan says.

### play-sounds

- **Goal:** Play the game's sounds: one shared player that loads the files, follows the animations' timings (reduced motion included) and sets each sound's play speed (the level is already in each file). Starts with the right letter (`letter-right`, `card-turn`, `points-up`) and the wrong one (`letter-wrong`), so a later sound only needs its file and an entry in a list. With the TV and the admin both open, only the admin window plays. No mute button.
- **Covers:** scope technical.md (Sound) and `docs/design/sounds.md` ("A right letter, step by step", "Notes for wiring")
- **Files owned:** As in its plan, `docs/plans/play-sounds.md`
- **Depends on:** sound-map (merged)
- **Done when:** Calling a right letter plays its three sounds at the times in sounds.md, once per copy of the letter for the last two and with `points-up` rising a step each time; undo replays nothing; no sound gives away the word or a face-down defense; and all checks pass. Not blocking: background music and how long the clock ticks are still open.

### play-streak-sounds

- **Goal:** Play the streak's sounds: `streak-step` as each diamond lands, `streak-full` as a full streak's diamonds light up, and `card-turn` as the streak card turns over. A new diamond stays empty until it lands. The merge also brought in `click.mp3`, not wired yet, and the sound test page.
- **Covers:** `docs/design/sounds.md` ("Streak steps"), owner requests of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/play-streak-sounds.md`
- **Depends on:** play-sounds (merged)
- **Done when:** As its plan says.

### anim-idle

- **Goal:** Idle motion on the TV stage: a light crosses the current player's panel every 6 s; while their timer is in its warning the panel shakes once a second, twice as hard in the last 3, and stays still while paused; the stage hand's cards float one after the other, only rare ones also glow, and a waiting Double stays still; a card shown on its own turns slowly in 3D (card details, earned, bought and last-place card, attack and defense, target choice, X-Ray pick, after-miss offer); the word's closed tiles turn slowly in 3D, one after the other, while open letters stay still; the small cards in the other players' TV panels turn slowly in 3D, out of step with each other. 3D turns follow a smooth circle. Motion grows from rest after a card lands and goes flat as it leaves. In the timer warning the light and the other players' small cards settle, so only the panel shakes in the top row. While paused the light, hand, tiles and small cards settle and stay still; a card shown on its own keeps turning. Nothing moves with reduced motion.
- **Covers:** owner decision 206, design's answer in `inbox/dev/anim-idle.md` and `docs/design/animations/index.html` ("Em repouso", values in `IDLE` and `SHAKE`), the prototypes at commits 6a67d09, 325e287 and 7b537b7 on `refs/heads/idle-animations` (not for merge as is)
- **Files owned:** Set by its plan
- **Depends on:** anim-all-or-nothing (merged; its scenes measure the hand cards anim-idle moves). Design approved (857335a)
- **Done when:** The motions are built to the design's values, with stories.

### play-click-sound

- **Goal:** Every control that works makes a soft wooden click the moment the host uses it, by mouse, touch or keyboard. A greyed-out control stays silent.
- **Covers:** scope technical.md (Sound), `docs/design/sounds.md` (the `click` row)
- **Files owned:** As in its plan, `docs/plans/play-click-sound.md`
- **Depends on:** play-sounds, sound-map (merged)
- **Done when:** As its plan says.

### fix-last-active-player

- **Goal:** When a player completes the word, keep showing them as the active player in the player panels while the word is revealed, instead of showing no active player.
- **Covers:** owner request of 2026-12-21
- **Files owned:** Set by the session
- **Depends on:** nothing. Note overlaps with anim-word-value, anim-all-or-nothing and anim-idle
- **Done when:** From the last letter to the round end, the last player stays active on every screen with player panels, with a test or story.

### fix-right-letter-story

- **Goal:** The story `Screens/Single` `RightLetterKeepsTheSecret` passes every time. It was already fixed once in wave 6 (timing: fixed waits, then reading the panel).
- **Covers:** owner report of 2026-12-21
- **Files owned:** Set by the session; likely `src/screens/single/SingleScreen.stories.tsx`
- **Depends on:** nothing
- **Done when:** The story passes repeatedly, and the cause is reported.
- **Cause:** a stale story, no leak in the game. Since ef1cb67 the copied panel row fades on its own, but the story checked the whole copy's opacity. `WrongLetterKeepsTheSecret` was fixed too.

### anim-card-details

- **Goal:** An opened card flies from its place to the big card's place and back on closing, on the TV and the single screen. Jogar plays the big card itself. The host panel's details fade in.
- **Covers:** owner request of 2026-12-21, scope screens.md (Card details), `docs/design/animations/index.html` ("Detalhes da carta")
- **Files owned:** As in its plan, `docs/plans/anim-card-details.md`
- **Depends on:** anim-all-or-nothing, anim-idle (merged)
- **Done when:** As its plan says.

### ui-tile-points

- **Goal:** While a Double is in play, the word's closed tiles show what a called letter earns ("+2", "+4"...), with the same look as the round end's tile points. Nothing without a Double; Tudo ou nada never shows them, since it only affects the word guess. TV, single screen and host panel.
- **Covers:** owner request and answers of 2026-12-21, rules.md (Scoring), design 9d6c13e
- **Files owned:** As in its plan, `docs/plans/ui-tile-points.md` (branch ui-tile-points)
- **Depends on:** anim-idle, anim-word-value and anim-all-or-nothing (all merged). `anim-double` is now in `AN/anim-played-card`
- **Done when:** As its plan says.

### anim-mark-exit

- **Goal:** The marks beside a player's name (Curse, Block, Toll, Pressure and any other) animate out when they leave, on every screen with player panels.
- **Covers:** owner playtest of 2026-12-21
- **Files owned:** Set by its plan
- **Depends on:** Needs design (inbox)
- **Done when:** As its plan says.

### anim-turn-change

- **Goal:** When the turn passes to another player, an animation draws the eye from the old player to the new one, so the change is obvious, on every screen with player panels.
- **Covers:** owner request of 2026-12-21
- **Files owned:** Set by its plan
- **Depends on:** anim-mark-exit (merged). Design in `inbox/design/anim-turn-change.md`; plan approved by the owner
- **Done when:** As its plan says.

### play-flip-sounds

- **Goal:** Play the flip sound, `card-turn`, everywhere a tile or card really turns over, the round end's remaining letters first. Slow idle turning and face-down defenses stay silent.
- **Covers:** `docs/design/sounds.md` (the `card-turn` row), owner request of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/play-flip-sounds.md`
- **Depends on:** play-sounds, play-streak-sounds (merged)
- **Done when:** As its plan says.

### sound-turn-change

- **Goal:** Make the turn change sound, `turn-change`, with the owner and play it each time the turn passes to another player.
- **Covers:** `docs/design/sounds.md` (the `turn-change` row), owner request of 2026-12-21, the follow-up from anim-turn-change
- **Files owned:** As in its plan, `docs/plans/sound-turn-change.md`
- **Depends on:** play-sounds, anim-turn-change (merged)
- **Done when:** As its plan says.

### sound-timer

- **Goal:** Tick once a second as a countdown runs out. How long it ticks is a setting, 10 seconds by default, chosen in the lobby and changeable during a game in the game menu (owner decision 210). A buzzer, `timer-up`, plays when a countdown reaches zero, also with the ticks off.
- **Covers:** `docs/design/sounds.md` (the `timer-tick` and `timer-up` rows), owner requests of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/sound-timer.md`. Includes `C/LobbyMoreOptions/`, `C/GameMenu/` and the engine's settings
- **Depends on:** play-sounds (merged).
- **Done when:** As its plan says.

### sound-round-start

- **Goal:** Make the round start sound, `round-start`, with the owner and play it once as each round starts.
- **Covers:** `docs/design/sounds.md` (the `round-start` row), owner request of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/sound-round-start.md`
- **Depends on:** play-sounds, sound-turn-change (merged)
- **Done when:** As its plan says.

### sound-word-wrong

- **Goal:** Make the wrong word sound, `word-wrong`, with the owner and play it on every wrong word guess, clear of the turn change sounds. After a wrong word the plate waits and leaves at 0.6 s, as the owner asked, and `turn-slide` and `turn-change` follow it.
- **Covers:** `docs/design/sounds.md` (the `word-wrong` row), owner request of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/sound-word-wrong.md`
- **Depends on:** play-sounds, sound-turn-change (merged)
- **Done when:** As its plan says.

### sound-word-right

- **Goal:** Make the right word sound, `word-right`, with the owner and play it on every right word guess. That guess's letters no longer play `card-turn`, as the owner chose; `points-up` stays.
- **Covers:** `docs/design/sounds.md` (the `word-right` row), owner request of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/sound-word-right.md`. Shares the `roundEnded` case in `src/sounds/cues.ts` with sound-round-end
- **Depends on:** play-sounds, play-flip-sounds (merged)
- **Done when:** As its plan says.

### fix-points-badge-timing

- **Goal:** A right letter's points (the score and the +N in the player panels) appear only when the points animation lands.
- **Covers:** owner request of 2026-12-21
- **Files owned:** Set by the session
- **Depends on:** nothing
- **Done when:** As the goal says.

### anim-second-chance

- **Goal:** Playing Second Chance or Extra Life animates, with a smooth transition like the other card actions, instead of just closing the dialog, on every screen that shows the game.
- **Covers:** owner requests of 2026-12-21
- **Files owned:** Set by its plan
- **Depends on:** Needs design (inbox)
- **Done when:** As its plan says.

### sound-round-end

- **Goal:** Make the round end sound, `round-end`, with the owner and play it as the headline of a won round arrives. Also `score-grow` as the guesser's pedestal grows, `card-free` for the last-place card, `turn-slide` and `turn-change` when a player overtakes another, and a louder `turn-slide` everywhere. `round-nobody` was not made.
- **Covers:** `docs/design/sounds.md` (the `round-end`, `score-grow` and `card-free` rows), owner request of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/sound-round-end.md`. Shares the `roundEnded` case in `src/sounds/cues.ts` with sound-word-right
- **Depends on:** play-sounds, play-flip-sounds (merged)
- **Done when:** As its plan says.

### sound-card-arrive

- **Goal:** Make the sound of a new card, `card-arrive`, with the owner and play it as each new card arrives, the same for every card. A streak's card keeps `streak-full`, and the results keep `card-free`.
- **Covers:** `docs/design/sounds.md` (the `card-arrive` row), owner request of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/sound-card-arrive.md`
- **Depends on:** play-sounds, sound-round-end (merged)
- **Done when:** As its plan says.

### sound-card-play

- **Goal:** Make the sound of playing a card, `card-play`, with the owner and play it once for each card played from a hand. Cut In and defenses get their own later.
- **Covers:** `docs/design/sounds.md` (the `card-play` row), owner request of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/sound-card-play.md`
- **Depends on:** play-sounds, sound-round-end (merged)
- **Done when:** As its plan says.

### anim-idle-screens

- **Goal:** Idle motion on the title screen (big card turns in 3D with crossing light, back cards drift), the podium (light crosses the winners' blocks, gold glow behind) and the shop (cards for sale turn, out of step; Rara glows; hand cards float at the discard step). Unaffordable and unchosen cards, rays and other places stay still. Nothing moves with reduced motion.
- **Covers:** owner request of 2026-12-21
- **Files owned:** `src/theme/idle.css`, `C/{Startup,Podium,Pedestal,Shop}`, `AN/anim-startup.tsx`, stories
- **Depends on:** nothing. Built in the `idle-animations` branch and session
- **Done when:** As the goal says, and the code reviews pass.

### fix-streak-card-dismiss

- **Goal:** A streak card and the star's prize card wait until the host presses Continuar, then fly to the hand, instead of closing on their own. Nothing else happens and the timers stay stopped meanwhile. One letter earning both gives two Continuars, streak first. A full hand keeps the "Qual carta sai?" choice. `config.streakWaitSeconds` is gone.
- **Covers:** owner request of 2026-12-21
- **Files owned:** Set by the session
- **Depends on:** nothing
- **Done when:** As the goal says. Scope updated in `getting-cards.md` and `rules.md`. The rules tester did not run.

### sound-buzzer

- **Goal:** Replace the buzzer at the end of the turn timer, `timer-up`, with a new sound the owner likes: three falling ticks made from `timer-tick`. When it plays doesn't change (owner decision 211).
- **Covers:** `docs/design/sounds.md` (the `timer-up` row), owner request of 2026-12-21
- **Files owned:** `src/sounds/timer-up.mp3`, `tools/sound-test/timer-up.json`
- **Depends on:** sound-timer (merged)
- **Done when:** The new sound is in the game. The owner approved it on the test page and skipped trying it in the game.

### sound-boost

- **Goal:** Make the sound of a boost, `boost`, with the owner and play it as a Double or an All or Nothing reaches the word's value.
- **Covers:** `docs/design/sounds.md` (the `boost` row), owner request of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/sound-boost.md`
- **Depends on:** sound-card-play, anim-double, anim-all-or-nothing (merged)
- **Done when:** As its plan says.

### sound-card-help

- **Goal:** Make the sound of a card that helps its player, `card-help`, with the owner and play it for Second Chance and Extra Life.
- **Covers:** `docs/design/sounds.md` (the `card-help` row), owner request of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/sound-card-help.md`
- **Depends on:** sound-card-play, anim-second-chance (merged)
- **Done when:** As its plan says.

### sound-attack-hit

- **Goal:** Make the attack hit sound, `attack-hit`, with the owner and play it as an attack lands. Settle with the owner what a banned letter plays.
- **Covers:** `docs/design/sounds.md` (the `attack-hit` row), owner request of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/sound-attack-hit.md`
- **Depends on:** sound-card-play, anim-attack-defend, anim-ban-letter (merged)
- **Done when:** As its plan says.

### fix-countdown-sounds

- **Goal:** Only the player's turn countdown plays the countdown sound (decision 220). Every other timer that starts at 5 (shop, pauses, other countdowns) stays silent: no ticks. The turn timer's sounds do not change.
- **Covers:** owner request, 2026-12-22; decision 220
- **Files owned:** the sound cue and timer-sound files under `src/sounds/` and `src/hooks/` that play the countdown, and their tests and stories (the session lists them in its plan)
- **Depends on:** nothing
- **Done when:** A test per timer shows only the turn timer plays the countdown sound; the sound docs (`docs/design/sounds.md`) say so.

### sound-letter-out

- **Goal:** Make the sound of an eliminated letter, `letter-out`, with the owner and play it for each letter Eliminar 1 or 3 letras removes.
- **Covers:** `docs/design/sounds.md` (the `letter-out` row), owner request of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/sound-letter-out.md`
- **Depends on:** sound-card-play, anim-remove-letters (merged)
- **Done when:** As its plan says.

### sound-attack-warning

- **Goal:** Make the attack warning sound, `attack-warning`, with the owner and play it each time a defense countdown opens.
- **Covers:** `docs/design/sounds.md` (the `attack-warning` row), owner request of 2026-12-21
- **Files owned:** As in its plan, `docs/plans/sound-attack-warning.md`
- **Depends on:** sound-card-play, anim-attack-open (merged)
- **Done when:** As its plan says.

### sound-letter-ban

- **Goal:** Make the sound of a banned letter with the owner and play it as the Ban card lands on its letter.
- **Covers:** `docs/design/sounds.md` (a new `letter-ban` row), owner request of 2026-12-23
- **Files owned:** As in its plan, `docs/plans/sound-letter-ban.md`
- **Depends on:** sound-card-play, anim-ban-letter (merged)
- **Done when:** As its plan says.

### sound-defenses

- **Goal:** Make the three defense sounds with the owner and play each as Shield, Capture, Reverse or Deflect is used.
- **Covers:** `docs/design/sounds.md` (the `defense-block`, `defense-capture` and `defense-return` rows), owner request of 2026-12-23
- **Files owned:** As in its plan, `docs/plans/sound-defenses.md`
- **Depends on:** sound-attack-hit, anim-attack-defend, anim-attack-redirect (merged)
- **Done when:** As its plan says.

### sound-podium

- **Goal:** Make the podium's three sounds with the owner and play them as each group rises, as the winners rise and as the title arrives.
- **Covers:** `docs/design/sounds.md` (the `pedestal-rise`, `podium-roll` and `podium-win` rows), owner request of 2026-12-24
- **Files owned:** `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, the three mp3 files, `src/animations/anim-podium.timing.ts`, `tools/sound-test/podium.json`
- **Depends on:** anim-podium (merged)
- **Done when:** The owner's picks play in the game, with tests.
