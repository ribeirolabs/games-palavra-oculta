# Roadmap: version 1

Version 1, split by wave. This file holds what every task shares; the tasks are in one file per wave. Only the session in `main/` edits these files.

Each task runs in its own worktree named after its id, gets its own plan in `docs/plans/<id>.md`, and is done only when `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run` pass.

Milestone: 🎯 **PLAYABLE** in **wave 5**, once `screen-single`, `screen-lobby` and `single-fallbacks` (all wave 5) have merged. From the startup screen through the lobby, a group plays full rounds, one after another, on one notebook: letters, word guesses, scoring, round end and the podium. There are no playable cards yet, and every single-screen moment that can open has a way out.

## Waves

| Wave                        | To do | Done |
| --------------------------- | ----- | ---- |
| [Wave 1](roadmap/wave-1.md) | 0     | 1    |
| [Wave 2](roadmap/wave-2.md) | 0     | 18   |
| [Wave 3](roadmap/wave-3.md) | 0     | 39   |
| [Wave 4](roadmap/wave-4.md) | 0     | 33   |
| [Wave 5](roadmap/wave-5.md) | 0     | 31   |
| [Wave 6](roadmap/wave-6.md) | 0     | 52   |
| [Wave 7](roadmap/wave-7.md) | 0     | 30   |
| [Wave 8](roadmap/wave-8.md) | 3     | 0    |
| [Later](roadmap/later.md)   | 5     | 41   |

- **Open only the wave you need,** and only its "To do" section. To read one task, find its heading: `grep -n -A 8 "^### <id>" docs/plans/roadmap/*.md`.
- **When a task merges,** move its block from "To do" to "Done" in its wave file and update the counts above.
- **Order comes from "Depends on".** Tasks that can run at the same time never own the same files. A task that shares a file with another depends on it, marked "(same file)".
- Every task depends on `foundation`. Every `ui-*` task except `ui-card-art` also depends on `theme-tokens` and `scaffold-app`, and every `screen-*`, `wire-*`, `anim-*` task and `single-fallbacks` on `scaffold-app`. The wave files leave those out.

Abbreviations: `E/` = `src/engine/`, `A/` = `src/engine/actions/`, `K/` = `src/engine/cards/`, `G/` = `src/engine/getting/`, `C/` = `src/components/`, `S/` = `src/screens/`, `AN/` = `src/animations/`, `{3}` = the same moment file in `S/single/moments/`, `S/admin/moments/` and `S/tv/moments/`, "screens" = `screen-single`, `screen-admin`, `screen-tv`.

## File structure that keeps tasks apart

`foundation` writes the types and the empty folders. `scaffold-engine` and `scaffold-app` write the registries and placeholders. Later tasks **add a new file or replace a placeholder**, and never edit a file another task owns.

- **Types:** `src/engine/types.ts` (foundation) holds every shared type: `GameState` (including `lastAction`, for the undo label), `Player`, `Settings`, `Phase`, `CardId`, `CardDefinition` (with the hooks the turn logic calls), `ActiveEffect`, `Timer` (with `onExpire?: ActionInput`, hidden from the views as `PublicTimer`), `PauseReason`, `LetterState`, `PendingCard`, `GameEvent`, the full `Action` union (including `undo`), `ActionHandlers`, `PublicView` and `HostView` (the shapes `engine-public-view` fills), and `Messages`. A type change later is its own small task.
- **Action handlers:** `ActionHandlers` maps each `Action['type']` to an optional handler that takes the state and the matching action (`Extract<Action, { type: K }>`) and returns the next state. Each `src/engine/actions/*.ts` default-exports a partial map.
- **Translations type:** `Messages` is an interface that each `src/i18n/pt-BR/<task-id>.ts` extends by declaration merging, and each file's object `satisfies` its own part. That keeps `t()` keys typed even though the files load through `import.meta.glob`.
- **Proposed values:** `src/engine/config.ts` (foundation): every value marked "Proposed" in the scope. The player limits (2 to 8, screens.md) are there too.
- **Engine entry point:** `src/engine/reduce.ts` (scaffold-engine) merges the handler maps from `src/engine/actions/*.ts` with `import.meta.glob`. An action with no handler, and `undo`, return the state unchanged. `lastAction` is set only by an accepted action: a refused one (the handler returns its input) leaves the state unchanged. Each action task only adds its own file.
- **Card list:** `src/engine/cards/index.ts` (scaffold-engine) collects `src/engine/cards/<card-id>.ts` with `import.meta.glob`. A card with no file can't be played.
- **Getting cards:** `src/engine/getting/index.ts` (scaffold-engine) chooses earning or shop and calls `starting-hand.ts`, `streak.ts`, `prize.ts`, `last-place.ts` and `shop.ts`, which start as placeholders that give no card. A card reaches a hand through `src/engine/hand.ts` (engine-incoming-card).
- **After-miss check:** `src/engine/afterMiss.ts` (scaffold-engine) starts as a placeholder that offers nothing. Letters and guesses call it after a miss.
- **Timers and pauses:** `src/engine/timer.ts` (engine-timer) holds the end-time timers and the set of pause reasons (each window adds and removes its own). `timerExpired { timerId }` ignores stale ids and reduces the timer's `onExpire`: a shop skip. The turn timer, the defense countdown and the pause after a miss have none, so nothing changes at zero and the host passes the turn. Only the single-screen or admin tab runs the ticker (`app-ticker`). The TV tab never writes the game record.
- **Translations:** `src/i18n/index.ts` (scaffold-app) merges every `src/i18n/pt-BR/*.ts` with `import.meta.glob`. A task that shows text adds `src/i18n/pt-BR/<task-id>.ts`. The wave files leave that file out, except for scaffold-app.
- **Words:** `src/words/index.ts` (scaffold-app) starts as a small sample list, with its category names in `src/i18n/pt-BR/categories.ts`. `words-pt-br` replaces both. No screen waits for it.
- **Theme:** `src/index.css` (theme-tokens) imports `src/theme/{colors,shadows,textures,fonts}.css`. `theme-tokens` leaves `fonts.css` empty, and `fonts` fills it.
- **Screens and router:** `src/App.tsx` (scaffold-app) picks `StartupScreen`, `LobbyScreen`, `SingleScreen`, `AdminScreen` or `TvScreen` from `?view=tv`, the phase and the screen mode. No later task edits it. scaffold-app creates the five top screens as placeholders.
- **Moments:** Each top screen loads `./moments/*.tsx` (except `*.stories.tsx`) with `import.meta.glob` and renders every moment it finds, so there are no moment placeholders: a moment task adds its file. Each moment gets `MomentProps` = `{ view, dispatch, panel, setPanel }` (`src/screens/moment.ts`, scaffold-app), where `panel` is local screen state, and decides for itself whether to show. Single and admin pass `onCardClick → openCardDetails`.
- **Admin shortcuts:** `src/screens/admin/shortcuts.ts` (scaffold-app) exports a no-op `useAdminShortcuts(view, dispatch)`. `AdminScreen` calls it, and `wire-admin-shortcuts` fills it in.
- **Storage hook:** `src/storage/useGame.ts` (scaffold-app) starts as a placeholder that returns no game. `storage-game-record` replaces it, and `storage-undo` makes it handle `undo`.
- **Animations:** `src/animations/index.tsx` (app-animations) collects `src/animations/anim-*.tsx` (except `*.stories.tsx`) with `import.meta.glob` and plays one for each event in `state.events` (the events of the last action), in order. After an undo it plays nothing: `storage-undo` restores the state with `events: []`.
- **Sample data:** `src/fixtures/index.ts` (scaffold-engine). Later tasks add `src/fixtures/<task-id>.ts`.
- **Components:** `src/components/<Name>/` holds the component, its `variants.ts` and `<Name>.stories.tsx`. One folder per task.
- **Tests and stories:** A task owns the `.test.ts` and `.stories.tsx` files next to the files it owns.

## Open questions

Neither blocks a task.

| #   | Question                                                         | Source            | Blocks                                                    |
| --- | ---------------------------------------------------------------- | ----------------- | --------------------------------------------------------- |
| Q4  | Are defenses interesting? For playtesting.                       | open-questions.md | Nothing. Check after wire-reaction.                       |
| Q6  | Is the shop more fun, and are its prices right? For playtesting. | open-questions.md | Nothing. Check after wire-shop, with `balance-simulator`. |

## Risks

- **Split mode before wave 6.** The admin and TV have no fallback moments. In the playable build, split mode can stop at an after-miss pause, a fourth card, card details, the menu or the podium until the matching `wire-*` task merges (wave 6, or wave 7 for the menu and the podium). Use single-screen mode until then.
- **The shop before wire-shop.** With the shop on, the shopping round has no screen until `wire-shop`. Each player's 15 seconds run out on their own through `onExpire`, so nothing freezes, but the game waits with nothing shown. Keep the shop off until wire-shop merges, in wave 8 (owner decision 134).
- **Cards before their wiring.** Between a card merging and its `wire-*` task, playing it can stop at a missing moment. Playtest cards only from wave 7.
- **Playtest check: browser zoom.** The responsive admin panel was checked at window sizes equal to 50%, 100% and 150%, not with real Cmd +/- in Chrome and Safari. Try it.
- **Animations as overlays.** The design wants "the same object travels from one screen to the next". Overlays driven by `events` may not reach that in every scene. Each animation plan checks this against the reference first. No animation library is assumed.
- **GitHub Pages (deploy-pages).** The owner must enable Pages for the repo (source: GitHub Actions) before the workflow can deploy. Under the base `/games-palavra-oculta/`, every asset path in the app must be relative, imported, or built from `import.meta.env.BASE_URL`. A root path written in code (`fetch('/x')`, `src="/x.png"`) breaks; Vite rewrites the ones in `index.html`. Any task that adds a public asset (`fonts`, with `public/fonts/*`) checks it in `pnpm preview` after `deploy-pages` merges.
- **Type changes after foundation.** Any change to `E/types.ts` is its own small task, done in order with the others and never two at once.

## Follow-ups

Found during wave 6. Not tasks yet.

- `src/engine/cards/all-or-nothing.view.edge.test.ts` ("the bet, its reason, its well and the word value always agree, and a replay gives the same game") can time out at 5 s when the machine is busy (full run); it passes alone in 2 s. Seen 2026-12-22.
- **A held card with room in the hand accepts a discard choice.** `resolveIncomingCard` has no check that only `discard === hand.length` is allowed while `isHeldCard`; `discard: 0` throws a held card out and `discard: "new"` gives the new one up. Screens can't send it, but the engine should refuse. Failing tests are on branch `worktree-agent-a5f58110d8f7e30ee` (e8d0c0e, `src/engine/getting/streak.hold.edge.test.ts`). (rules-tester on fix-streak-card-dismiss, 2026-12-21)
- **Held card questions for the owner.** (1) On the last round, should the podium also wait for Continuar on a card that can no longer be played? Today `nextRound` goes to the podium and drops it. (2) Is a player joining at round end something that must wait for Continuar? It is allowed today. (3) `cardEarned.fullHand` is now true for every streak and prize card; rename or split it (for example `waits`)? (rules-tester, 2026-12-21)
- **Flash on the single screen at round end.** When a word guess earns a card, the bottom line changes from the guess state to Continuar and flashes for a moment. The owner accepted it and will look later. (fix-streak-card-dismiss, 2026-12-21)
- **Engine change without the rules tester.** fix-streak-card-dismiss changed `callLetter`, `hand`, `resume` and `view` in `src/engine` and merged without `rules-tester`. Run it when convenient. (2026-12-21)
- **`useSounds` story "Rules" fails.** In `src/hooks/useSounds.stories.tsx` the sound log has extra round-end sounds (failing on main). (idle animations, 2026-12-21)
- **wire-shop and the idle shop.** `Shop.tsx` and its `variants.ts` changed in anim-idle-screens; `wire-shop` may conflict, and the TV gets the shop's idle motion once it draws `Shop`.
- **XRayPick "Stage Long Name" fails by timing.** Line 206 measures the card's left edge while the idle 3D turn (`idle-shown`) moves it (about 97.8, wants over 99). Measure something that does not turn, or stop the turn first. (idle animations, 2026-12-21)
- **Three admin card details stories fail.** `screens/admin/moments`: bannedLetter "Details Open", position "Row Card Opens Details", incomingCard "Under Card Details". They failed at 0b92bc2, on the retry too; in at least the first and last the details title exists but is not visible. Cause not looked for. (idle animations, 2026-12-21)
- **The five "Layer …" stories crash.** In `src/animations/index.stories.tsx` the mock view has no `phase`, and `activePlayer` reads it. (anim-second-chance, 2026-12-21)
- **Story `Rules` in `src/hooks/useSounds.stories.tsx` fails.** Its expected list for the letter that ends the round lacks the round end's sounds. The game is fine. (sound-card-arrive, 2026-12-21)
- **Move `ARRIVES_AT` (0.45 s)** from `src/sounds/cues.ts` to `AN/anim-earn-card.timing.ts` once fix-streak-card-dismiss is merged. (sound-card-arrive, 2026-12-21)
- **Check Reverse's two sounds together.** When `defense-return` is wired, it will play 0.08 s before Reverse's `card-turn`; for that sound's session. (play-flip-sounds, 2026-12-21)
- **A lifted Block leaves late.** If the last shop buy starts the round and a letter is called while the shop scene still plays, the Block stays several seconds before its exit (`AN/mark-exit.timing.ts`). Cosmetic. (anim-mark-exit, 2026-12-21)
- **"Letra vale ×2" while cursed.** The host panel still shows it, though the letter earns nothing. Told to the owner, not decided (ui-tile-points, 2026-12-21).
- **Cancelar's first 0.55 s on an attack from a hand of four.** The card name jumps slightly because the cancel copy starts at scale 1 (`AN/anim-cancel-play.tsx`). Fix: start from the narrow scale times 1 - reached(FLY_UP). (double-whole-turn, 2026-12-20)
- **Rename "waiting" Double to "active".** The code still says it: `waitingDouble`, `ui-double-waiting`, the `DoubleWaiting` stories, the `waiting-double` data-part, `moment.ts:29`. A later cleanup. (double-whole-turn, 2026-12-20)
- **Story `PlayerPanel/AdminDense` fails**, also on `main`.
- **Screen round-end stories show the old look.** The round-end stories in `src/screens/` don't pass `points`, so they look like an older save. The game isn't affected (round-end-points, 2026-12-20).
- **Card short text overlaps the card** in the stage target picker and the attack scene, worst on Toll; Pressure's two lines touch it. Design. Untested suggestion for Pressure: "O alvo joga em até 5 segundos." (card-pressure-anytime, 2026-12-20)
- **Four marks squeeze names.** A short name is cut in the stage target picker ("Rui" becomes "R..") and a long one sits against the score in the current player's panel. Design. (card-pressure-anytime, 2026-12-20)
- **Old Pressure rule** in `docs/design/screens/cards-detail.html:26`: "O próximo jogador tem 5 segundos para jogar."
- **Story `Animations/EarnCard/StealBesideDoubleFirst` fails** ("expected 1637 to be less than 2"), also without fix-last-place-card-wait (2026-12-20).
- **Slow Double test.** `double.waiting.edge.test.ts`, "the waiting Double keeps its limits, its events and its secrets", takes 3 to 4 s in the full suite and has timed out at 5 s under load. Use fewer seeds or a longer timeout.
- **Story fails in a small window.** `components-stagefooter--double-waiting-dimmed` needs a window about 1080 px tall and fails at 1280x720, on `main` too. The component is fine (anim-ban-letter, 2026-12-20).
- **"Usar" on the Second Chance line.** Design's control-line reference shows it, but `S/single/moments/afterMiss.tsx` doesn't pass the action.
- **Card-details cleanups.** `AdminChoice` and `Shop` keep their own copy of the face-down "Defesa" naming rule; switch them to `C/CardDetails/cardName.ts`. `single-fallbacks.close` is unused. The `CardOnTv` story in `S/admin/AdminScreen.stories.tsx` still says it waits for wire-card-details.
- **Lifted top-row tile on a wrapped board.** From ui-word-wrap's risks: when `anim-letter` lifts a top-row tile of a wrapped stage board, it rises about 19 px into the player panels and the countdown disc (down to about y 306). Check in Storybook: `Animations/Letter` › `LongPhrase` at 10% speed, comparing the tiles' and panels' `getBoundingClientRect()`. If they overlap, it becomes a design question for an anim-letter or Stage task.
- **Stale comments in `S/admin/AdminScreen.stories.tsx`.** Check for "Double has no card file yet", and for the note that Block has no Jogar once wire-admin-card-play merges. Fix them in whichever task next touches that file.
- **Uncalled letters at the wrong-letter limit look clickable.** `C/AdminTurn/AdminTurn.tsx` passes no `onLetter`, and `C/Alphabet/Alphabet.tsx` then draws them with the normal `unused` look (admin `CutIn` story `AtLetterLimit`). Decision 133 points to a greyed look, but no design frame covers it, so it needs a design answer. The single screen passes no `onLetter` at the limit either (not checked). Found by card-cut-in-on-card.
- **Resume on the admin's defense countdown.** `AdminCountdown` (`C/AdminChoice/`) needs an `onResume`. While it is paused, the only way out is another undo. Found by wire-reaction.
- **Empty `Answering` story.** In `S/admin/AdminScreen.stories.tsx` it has no countdown, so its center stays empty, and its comment goes stale once wire-reaction merges. Give it a countdown or delete it.
- **Cancelar hidden instead of greyed.** `S/single/moments/target.tsx` hides it, against owner decision 133, and can use the disabled Cancelar wire-reaction adds. `steal.tsx`, `position.tsx` and `bannedLetter.tsx` may do the same; not checked.
- **The attack scenes' ring always shows 3.** A fixed 2.6 s in `AN/anim-attack-redirect.tsx`, and the same value in `AN/anim-attack-defend.timing.ts`. After an answer at zero, the TV ring jumps from 0 to 3 as the redirect scene starts.
- **Playtest check: the Reverse scene** covers about 2 of the new target's 5 seconds on the TV.
- **Card Steal's tilted card covers its caption.** In `C/AttackCountdown`, the card covers the top of the first line ("Pegue uma carta aberta de outro jogador."), at 1024x768 and 1440x900 on the single screen. Older than wire-reaction.
- **After-miss keys work under the old controls.** On the single screen, 1 and Esc act while the previous controls still cover the new ones: 1.2 s after a letter, and 0.35 s more with a Double, a wrong word guess included. Judged harmless, since Desfazer undoes it. The fix: leave `shortcuts` empty in `afterMiss.tsx` during the hold.
- **The all-or-nothing fuzz test times out under load.** In `src/engine/cards/all-or-nothing.view.edge.test.ts`, "any sequence of moves" passes alone in about 2 s but went over 5 s in the full `pnpm test:run`. Give it a longer timeout or fewer runs. (sound-boost, 2026-12-22)
