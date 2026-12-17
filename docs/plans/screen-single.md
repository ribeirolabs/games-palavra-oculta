# Plan: screen-single 🎯 PLAYABLE

## Goal

In single-screen mode the notebook shows the TV stage with one line of controls under it. The host calls letters by clicking the alphabet or typing, types a word guess straight onto the word, pauses, passes the turn when the time is up, and after each round sees the results and starts the next one. With `screen-lobby` and `single-fallbacks` merged, a group plays a whole game on one notebook.

## Scope

- [screens.md](../scope/screens.md): the setups table and its bullets, Stage, Single-screen layout, Single-screen word guess, Card details (clicking a card opens it), Round end and podium.
- [rules.md](../scope/rules.md): Turns (letters, guesses, the timer at zero, the wrong-letter limit, pauses), Scoring, Round end, Streaks.
- [technical.md](../scope/technical.md): Timers (only the host's tab runs the ticker), Footer on the TV.
- Design `single-screen` (the turn, "Nina chuta", "Pronto para conferir", "Tempo no zero", the letter-limited line) and `tv-round-end` (the round-end canvas).
- [AGENTS.md](../../AGENTS.md): only `App.tsx` reads the game; the single screen never shows the word unless the host peeks (`singleView`).
- Owner decisions 5 (paused bar), 15 (pause refuses player actions), 38 (nobody can start: the round end waits).

## Files owned

From the roadmap: `src/screens/single/SingleScreen.tsx`, `src/screens/single/moments/turn.tsx`, `src/screens/single/moments/roundEnd.tsx`. Under the tests-and-stories and translations rules, also `src/screens/single/SingleScreen.stories.tsx` and `src/i18n/pt-BR/screen-single.ts`.

## What a full game needs, end to end

The 🎯 milestone, step by step, with the task that gives each piece. Everything not marked "this task" is merged or merges in wave 5.

1. **Startup:** any key or Jogar sends `openLobby` (`screen-startup`, merged).
2. **Lobby:** 2 to 8 players with default names, settings with Tela = "Uma tela", Começar sends `createGame`, which deals the starting hands and starts round 1 (`screen-lobby`). The lobby's default is the TV setup, so the host picks "Uma tela".
3. **Routing:** `App.tsx` shows `SingleScreen` when `settings.screenMode === "single"` (merged).
4. **The turn** (this task, `turn.tsx`): the stage with every player's score, hand, counters and streak; the current player's timer; click or type a letter (`callLetter`); a correct letter keeps the turn, a wrong one passes it (engine).
5. **A typed word guess** (this task): `guessWord` with the guess filled into the hidden tiles; right ends the round, wrong counts toward the limit and passes the turn (engine).
6. **Timer at zero, letter limit:** the line turns red or says the player can't call letters, and Passar a vez sends `passTurn` (this task).
7. **Pause:** Pausar / Continuar sends `setPause manual` (this task).
8. **The ticker** (this task, `SingleScreen.tsx`): `useTicker` sends `timerExpired` at zero. The turn and after-miss timers have no `onExpire`, so nothing changes at zero and the host passes; the ticker matters for the shop's skip.
9. **Cards that arrive:** a streak or prize card into a full hand opens the full-hand choice (`single-fallbacks`, `incomingCard.tsx`). The turn moment steps aside while it waits.
10. **The pause after a miss:** a player holding Second Chance or Banned Letter (both common, so they come in starting hands) gets the after-miss pause; the host declines it (`single-fallbacks`, `afterMiss.tsx`).
11. **Card details:** any card on the stage opens its details (this task sends `openCardDetails`); they close with Fechar or Esc (`single-fallbacks`, `cardDetails.tsx`).
12. **The menu:** the line's ≡ sends `setPause menu`; the menu closes and can end the game (`single-fallbacks`, `menu.tsx`).
13. **Round end** (this task, `roundEnd.tsx`): the results, then Próxima rodada sends `nextRound`: rare cards count down, then the last-place card. If that card meets a full hand it opens the full-hand choice, and `engine-resume-after-choice` carries on by itself after the choice. With the shop on, the shopping round comes next (`single-fallbacks`, `shop.tsx`). Then the round starts with a new word and the next starter.
14. **Game end:** at the last round end the button reads "Ver o pódio" and `nextRound` goes to the podium; the menu's "Encerrar" ends it early. The podium offers two buttons (`single-fallbacks`, `podium.tsx`). Jogar de novo (`playAgain`) resets the scores and hands and starts round 1, so this task's turn moment shows again. Voltar ao lobby (`backToLobby`) goes back to the lobby phase: `App.tsx` shows `LobbyScreen`, with the players and settings kept.
15. **Animations:** `<Animations>` plays any `anim-*` file that exists; with none, nothing plays (app-animations, merged; its own canvas from `anim-kit`).

Not needed for the milestone and left out on purpose: playing cards (Cartas opens nothing until `wire-card-play`), undo (`wire-undo`), seeing the word (`wire-peek-word`).

## Not included

- **No card play.** Cartas sets the `cardPlay` panel and its chips name the playable slots, as the roadmap says; `wire-card-play` reads the panel and binds the 1 to 3 keys. Until then Cartas shows nothing.
- **No Desfazer.** `wire-undo` adds it to this line's `actions` (roadmap).
- **No after-miss, incoming card, card details, menu or podium screens:** `single-fallbacks`, replaced in waves 6 and 7.
- **No moment for targets, positions, letters, steals, defenses or Cut In:** their `wire-*` tasks. Those phases show nothing on the single screen until then. The shop has a plain fallback in `single-fallbacks`.
- **No engine change.**

## Steps

### 1. The screen and the shared stage

`src/screens/single/SingleScreen.tsx`, keeping `SingleScreenProps`:

- `view = useMemo(() => singleView(state), [state])`; `useTicker(view, dispatch)`; `const [panel, setPanel] = useState<Panel>(null)`; `onCardClick = (owner, index) => dispatch({ type: "openCardDetails", details: { kind: "hand", owner, index } })`.
- Moments: `import.meta.glob<Moment>(["./moments/*.tsx", "!./moments/*.stories.tsx"], { eager: true, import: "default" })`, rendered in file order as `<M key={path} view dispatch panel setPanel onCardClick />`.
- Renders `<main className="relative h-dvh w-full" data-phase={view.phase.kind}>`, the moments, then `<Animations view={view} />` once, inside `<div className="absolute inset-x-0 top-0 bottom-22.5 z-40">`. That box sits above the 90 px control line, and `anim-kit` makes `Animations` fill it with its own pointer-events-none 1920×1080 canvas.
- Exports `SingleStage` (a `function` declaration, so the moments' import back into this file is safe in the eager-glob cycle):

  ```ts
  export interface SingleStageProps {
    view: HostView;
    onCardClick?: (owner: PlayerId, index: number) => void;
    /** Replaces the word, e.g. the guess input. */
    word?: ReactNode;
    /** Unused letters become buttons. */
    onLetter?: (letter: Letter) => void;
    dimFooter?: boolean;
    overlay?: ReactNode;
    controls: ReactNode;
    /** While a fallback covers it: no focus, no clicks. */
    inert?: boolean;
  }
  ```

  It calls `useNow()` and renders `Stage` with:
  - **players:** `PlayerRow` of `PlayerPanel layout="tv"`, `role` from `view.turn?.player` and `view.nextPlayer`, `maxWrongLetters={view.settings.maxWrongLetters}`, `turnTimer` and `now` on the current panel, and on the current panel only `<StreakTray streak length={settings.streakLength} />` when `streak !== null` (null with the shop on). `onCardClick` per player.
  - **word:** `word ?? <WordBoard look="stage" tiles prizePosition />`.
  - **info:** `RoundInfo` with `hint` = ``t(`categories.${view.category}`)`` or `null`, `round={view.roundNumber}`, `gameEnd`, `worth={view.wordValue}`.
  - **footer:** `StageFooter` with `letters`, the current player's `hand` (empty with no turn), `onLetter`, `onCardClick` for the current player, `dimmed={dimFooter}`.
  - `overlay`, `controls`, and `inert` on the root wrapper.

- `src/i18n/pt-BR/screen-single.ts`: `nextRound: "Próxima rodada"`, `toPodium: "Ver o pódio"`.
- Check: `pnpm typecheck && pnpm lint`. In `pnpm dev`, a single-mode game shows a blank screen with `data-phase="turn"` (no moments yet) and no console errors.

### 2. The turn moment: letters, pause, pass

`src/screens/single/moments/turn.tsx`, default export `Turn: Moment`:

- Shows only when `view.phase.kind === "turn"` and `view.turn` is set. It renders an inner component keyed by `${roundNumber}:${turn.player}`, so the local guess state resets every turn.
- `covered` = `view.cardDetails !== null || view.pendingCards.length > 0 || view.pauseReasons` has `menu` or `peek`. While covered: `inert` on the stage and no shortcuts. A fallback is drawn on top.
- Derived, never rules: `now = useNow()`; `locked` = a reason in `heldByHost` (`src/engine/reduce.ts`); `paused` = `pauseReasons.includes("manual")`; `atZero` = `!turnTimer || timeLeft(turnTimer, now) === 0`; `limited` = `maxWrongLetters !== null && player.wrongLetters >= maxWrongLetters`; `canPass` = `atZero || limited` (as `passTurn` checks); `playableSlots` = 1-based hand indexes whose face-up card is in `view.playable`.
- `SingleStage` with `onLetter` (`callLetter`) unless `locked` or `limited`, and `controls` = `HostControls` with, in order (labels and keys from `ui-host-controls`, as its stories):
  - **Running:** `lead` Chutar a palavra (Enter, outline); actions Cartas (only with playable slots, chips = the slots, `setPanel("cardPlay")`), Pausar (Espaço), Passar a vez (Shift →, disabled unless `canPass`).
  - **Paused:** `status` "O tempo está parado" (quiet), Pausar reads Continuar; the lead, Cartas and letters disabled.
  - **At zero:** `tone="danger"`, `status` "Acabou o tempo de {name}" (danger), actions Chutar a palavra (accent) and Passar a vez (danger), as `TimerAtZero`. Letters still work (rules.md: nothing happens at zero until the host passes).
  - **Letter-limited:** `status` noLetters with its hint, the lead and the running actions, letters read-only.
  - `onMenu` → `setPause { reason: "menu", paused: true }`.
- Shortcuts (`useShortcuts`, off while covered or guessing): `A`–`Z` → `callLetter` (same conditions as the clicks), `Space` → toggle the manual pause, `Shift+ArrowRight` → `passTurn` when `canPass`, `Enter` → start the guess (step 3).
- Check: `pnpm typecheck && pnpm lint`. In `pnpm dev`: clicking and typing letters scores and passes the turn; Space pauses and the bar greys; at zero the line turns red and Shift → passes; with a wrong-letter limit of 1, a miss shows the limited line on that player's next turn.

### 3. The typed word guess

In `turn.tsx`:

- Local `guess: string | null`. Chutar a palavra or Enter sets `""`. While guessing:
  - `word` = `<WordGuessInput tiles prizePosition value={guess} onChange onSubmit onCancel />`, `dimFooter`, no `onLetter`.
  - `controls`: `tone="gold"`, `status` "{name} chuta" with "Faltam {n} letras", "Falta 1 letra" or, when full, "Pronto para conferir" (gold detail); actions Conferir (Enter, `gold` and enabled only when full), Apagar (⌫), Cancelar (Esc), as `Guessing` and `GuessReady`.
  - Submit: `dispatch({ type: "guessWord", guess: fillGuess(view.tiles, guess) })` (`C/WordGuessInput/fillGuess.ts`), then `guess = null`. Cancel: `guess = null`.
  - Shortcuts while guessing, for when a click on Apagar took the focus from the hidden input (`useShortcuts` ignores keys typed into the input): `A`–`Z` append up to the hidden count, `Backspace` removes one, `Enter` submits when full, `Escape` cancels.
- Check: `pnpm typecheck && pnpm lint`. In `pnpm dev`: Enter, type the missing letters, Enter: a right guess ends the round, a wrong one passes the turn and counts on the player's panel; Apagar then typing keeps filling the word.

### 4. The round end and the stories

`src/screens/single/moments/roundEnd.tsx`, default export: shows when `view.phase.kind === "roundEnd"`, `inert` and no shortcuts while covered (a last-place card waiting for a full-hand choice covers it).

- `SingleStage` with `overlay` = `RoundEnd` (`C/RoundEnd/`): `round={view.roundNumber}`, `end={phase.end}`, `tiles`, `prizePosition`, `players` (id, name, score, roundPoints), `lastPlace={view.afterRound?.lastPlace ?? []}`, `podium={view.afterRound?.podium ?? false}`.
- `controls`: one gold action, "Ver o pódio" when `afterRound.podium`, else "Próxima rodada", key Enter, sending `nextRound`; `onMenu` as in the turn.

`SingleScreen.stories.tsx`, title `Screens/Single`, `layout: "fullscreen"`, `dispatch: fn()` for the fixed states, built from `makeState` with `settings: { ...sampleSettings, screenMode: "single" }` and a `turnTimer` from `startTimer`. A `Live` story keeps the state in `useState`, starts from `reduce(lobbyWithThreePlayers, createGame)` and reduces every action with `now: Date.now()` and `seed: Math.random()`; it shows the phase kind in a corner so the round end and the next round are visible.

- Check: all four commands. In `pnpm storybook`, `Live`: play two full rounds (a word completed by letters, a word guessed), see the scores, the round end and the next starter. In `pnpm dev` with `screen-lobby` merged, the same from the lobby.

## Stories

- `Turn`: Nina to play, 45 s, Block, X-Ray and a face-down defense in hand, a streak of 2, "Palavra vale 8" (the main board).
- `TurnPaused`: the host's pause: grey bar, Continuar, letters read-only.
- `TimerAtZero`: red line, "Acabou o tempo de Nina".
- `LetterLimited`: Nina at the wrong-letter limit.
- `Guessing` and `GuessReady`: a `play` presses Enter and types the missing letters.
- `CursedBlockedOut`: one cursed player, one blocked, one out of the round.
- `FullHand`: three cards in hand, a rare one with 1 round left.
- `EightPlayers`: eight panels, one long name.
- `LongPhrase`: "quem não tem cão caça com gato", hints on.
- `ShopOn`: no streak tray.
- `Covered`: card details open: the stage is inert and typing a letter dispatches nothing.
- `RoundEndGuessed`, `RoundEndNobody`, `RoundEndBeforePodium` ("Ver o pódio").
- `Live`: the playable game.
- `NoWordInDom`: a `play` checks the page text never contains the hidden word.

## Risks and questions

- **The moments import back into the screen.** `turn.tsx` and `roundEnd.tsx` import `SingleStage` from `SingleScreen.tsx`, which loads them with an eager glob. `SingleStage` is a `function` declaration, so it exists before any moment renders; Vite's fast refresh may reload the page on an edit. A separate `S/single/SingleStage.tsx` would avoid the cycle, but no task owns it.
- **Layering with `single-fallbacks`.** The fallbacks draw fixed layers over this screen (`z-10` incoming card, `z-20` card details, `z-30` menu). `<Animations>` sits at `z-40` (chosen in review), above the fallbacks and the stage but not over the control line. The `covered` check here must match the fallbacks' conditions; both plans list them.
- **Phases with no moment show nothing** until their wire task: targets, positions, letters, steals, defenses and Cut In. None of them can open in the playable build, because no card can be played from the single screen yet.
- **`anim-kit` and the `podium` prop.** This task needs `anim-kit` (the animation canvas) and the `ui-round-end` version that takes `podium`. Both are review decisions that the roadmap row doesn't list yet.
- **Cartas is inert until `wire-card-play`** (wave 7). Its chips are labels only; `wire-card-play` binds the digit keys from its own moment.
- **Duplicated stage building.** `screen-tv` builds the same players row and footer from a `PublicView`; once both merge, one shared builder is a small cleanup.

## Decisions for the owner

- Assumed: Passar a vez is shown during every turn but enabled only at zero or at the letter limit. Why: rules.md lets the host pass only then; it matches the admin's Passar a vez (ui-admin-turn-controls).
- Assumed: at zero, letters can still be clicked or typed. Why: rules.md says nothing happens at zero until the host passes; the admin does the same.
- Assumed: the round-end button reads "Próxima rodada", or "Ver o pódio" when the game ends, on Enter. Why: the design has no single-screen round-end line.
- Chosen (review): `<Animations>` is drawn once, in an `absolute inset-x-0 top-0 bottom-22.5 z-40` box above the control line. `anim-kit` gives it its own zoomed 1920×1080 canvas.
- Chosen (review): after the podium, Jogar de novo returns to the turn moment in round 1, and Voltar ao lobby returns to `LobbyScreen` with the players and settings kept.
- Assumed: Cartas shows only when a card can be played now, with chips for those slots. Why: the `TurnNothingPlayable` story of ui-host-controls.
