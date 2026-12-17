# Plan: screen-admin

## Goal

In split mode the notebook shows the host's panel as in `host-panel`: the header with the round, the TV status, Abrir TV and Partida; the players on the left (eight of them scroll inside the column); the word at the top, visible only here; and in the center the turn: timer, Pausar, Passar a vez, the letter keyboard, Acertou and Errou, and a Jogar button for each playable card. The host runs a whole word from here while the TV follows.

## Scope

- [screens.md](../scope/screens.md): the setups table (the host sees the word and marks a guess right or wrong), Admin panel, Admin layout, Admin keyboard (only the screen's hook call; the keys are `wire-admin-shortcuts`), Card details (the host clicks the card and the TV shows it).
- [rules.md](../scope/rules.md): Turns (pass at zero or at the letter limit; pauses refuse player actions).
- [technical.md](../scope/technical.md): Timers (the admin tab runs the ticker), TV presence.
- Design `host-panel`, the main board.
- [AGENTS.md](../../AGENTS.md): only `App.tsx` reads the game; the admin never shows a face-down defense (`hostView` masks it).
- Owner decisions 15 (pauses refuse player actions), 35 (disabled Passar a vez).

## Files owned

From the roadmap: `src/screens/admin/AdminScreen.tsx`, `src/screens/admin/moments/turn.tsx` and `src/screens/admin/rowNote.ts` (added to the row in review). Under the tests-and-stories and translations rules, also `src/screens/admin/AdminScreen.stories.tsx` and `src/i18n/pt-BR/screen-admin.ts`.

## Not included

- **No keys.** `AdminScreen` calls `useAdminShortcuts(view, dispatch)`, still a no-op; `wire-admin-shortcuts` fills it in.
- **No other centers.** Card details, the full-hand choice, targets, the defense countdown, the after-miss pause, the shop, the round end, the podium and the menu are `wire-*` moments in `S/admin/moments/`.
- **No Desfazer.** `wire-undo` adds `S/admin/moments/undo.tsx`; this task leaves room for it at the bottom of the players column.
- **No "Pulou" or "Comprou, −2"** on the player rows: the state doesn't keep who skipped or bought. Dropped for now (review); only "Carta na TV" and "Compra agora" are drawn.
- **No menu, card details or Jogar for cards that need a target or position.** `onOpenMenu`, `onCardClick` and those Jogar buttons stay unwired until `wire-game-menu`, `wire-card-details`, `wire-card-target` and `wire-card-position`. So the admin never opens a state it has no way out of.
- **No animations.** The admin doesn't render `<Animations>`: they play on the TV (review).

## Steps

### 1. The frame

`AdminScreen.tsx`, keeping `AdminScreenProps`:

- `view = useMemo(() => hostView(state), [state])`; `useTicker(view, dispatch)`; `useAdminShortcuts(view, dispatch)`; `tvConnected = useTvConnected()`; `const [panel, setPanel] = useState<Panel>(null)` (the admin uses no panel yet, but `MomentProps` needs it). No `onCardClick` yet: `wire-card-details` adds it with its Fechar.
- A 1440×900 canvas (the design board), `relative`, zoomed to fit the window with the same `ResizeObserver` + CSS `zoom` as `Stage` (`ponytail:` copied; a shared hook is a later cleanup). Values from `host-panel.html`, through theme tokens:
  - **Header** (0, 0, 1440×56): `AdminHeader` with `roundNumber`, `gameEnd`, `tvConnected`, `onOpenTv={openTvWindow}`, and `onOpenMenu` a no-op until `wire-game-menu`.
  - **Players column** (0, 56, 372×844, 20 px padding, its dark fill and right border): a list of `PlayerPanel layout="admin"`, one per player in turn order, with `role` from `view.turn?.player` ("current") and `view.nextPlayer` ("next"), `maxWrongLetters`, `streak={<StreakTray streak length size="compact" />}` when `streak !== null`, `answering` for the attack's target while `phase.kind` is `reaction` or `choosingRedirectTarget`, and `note={rowNote(view, player.id)}`. The list scrolls (`overflow-y-auto`) when eight rows don't fit, keeping each row at 332 px (the scrollbar takes the right padding, as in `PlayerPanel`'s `AdminEightPlayers` story), and stops above a 64 px space at the bottom of the column for Desfazer.
  - **Word** (408, 76, 1000×170): the category name (``t(`categories.${view.category}`)``, nothing with hints off), "Só você vê a palavra", and `WordBoard look="host"` with `word={view.word}`, `tiles` and `prizePosition`.
  - **Moments:** loaded with `import.meta.glob<Moment>(["./moments/*.tsx", "!./moments/*.stories.tsx"], { eager: true, import: "default" })` and rendered inside the canvas with `view`, `dispatch`, `panel` and `setPanel`.
- Exports `AdminCenter` (a `function` declaration, safe in the eager-glob cycle): an absolute box at (408, 264, 1000×636), scrolling if its content is taller, for every center moment. Moments that live elsewhere (Desfazer) place themselves.
- `src/i18n/pt-BR/screen-admin.ts`: `onlyYou: "Só você vê a palavra"`, `cardOnTv: "Carta na TV"`, `buyingNow: "Compra agora"`.
- `src/screens/admin/rowNote.ts`: a pure `rowNote(view: HostView, id: PlayerId): string | undefined`. It returns `cardOnTv` when `view.cardDetails?.owner === id`, `buyingNow` when `phase.kind === "shop"` and `phase.order[phase.index] === id`, and otherwise `undefined`, so the row keeps its role label. When both match, card details wins. A plain `.ts` file, so react-refresh doesn't complain, and later tasks can add notes here without editing the screen.
- `<main data-phase={view.phase.kind}>` around everything.
- Check: `pnpm typecheck && pnpm lint`. In `pnpm dev`, a split game shows the header, the players and the word with its hidden letters dashed; Abrir TV opens the TV tab and the status turns to "TV conectada".

### 2. The turn

`src/screens/admin/moments/turn.tsx`, default export `Turn: Moment`:

- Shows only when `phase.kind === "turn"`, `view.turn` is set, `view.cardDetails === null` and `view.pendingCards.length === 0` (those two get their own centers: "Carta aberta na TV" and the full-hand choice).
- `<AdminCenter><AdminTurn … /></AdminCenter>` with:
  - `playerName`, `turnTimer`, `now={useNow()}`, `letters`, `wordValue`, `playable`, `hand` = the current player's hand.
  - `paused` = `pauseReasons.includes("manual")`; `locked` = any reason in `heldByHost` (`src/engine/reduce.ts`).
  - `canCallLetters` = `maxWrongLetters === null || wrongLetters < maxWrongLetters`; `canPass` = `!turnTimer || timeLeft(turnTimer, now) === 0 || !canCallLetters` (as `passTurn` checks).
  - `onPause` → `setPause { reason: "manual", paused: !paused }`; `onPass` → `passTurn`; `onLetter` → `callLetter`; `onCorrect` / `onWrong` → `judgeGuess { correct }`.
  - `playable` = `view.playable.filter((card) => getCard(card)?.needs === "nothing")` (`getCard` from `src/engine/cards/index.ts`, `needs: CardNeeds` in `types.ts`). `onPlay(card)` → `playCard { player, card }`. A card that needs a target, a position, a letter or a steal opens a step with no admin center yet, so it shows no Jogar until its `wire-*` task. Letter and steal are left out for the same reason as target and position.
  - No `onOpenCard` (see Not included).
- Check: `pnpm typecheck && pnpm lint`. In `pnpm dev` with the TV tab open: letters, Acertou and Errou change both tabs; Pausar greys the ring and locks the keyboard; at zero Passar a vez turns red and passes; a Double or Remove 1 Letter plays from Jogar, and Block shows no Jogar.

### 3. Stories

`AdminScreen.stories.tsx`, title `Screens/Admin`, `layout: "fullscreen"`, `dispatch: fn()`. States from `makeState` with `settings.screenMode: "split"` and a turn timer from `startTimer`. A `Live` story keeps the state in `useState`, starts from `reduce(lobbyWithFivePlayers, createGame)` in split mode and reduces every action with `now: Date.now()` and `seed: Math.random()`.

- Check: all four commands; `pnpm storybook` beside `docs/design/screens/host-panel.html`. In `Live`, take turns until the word is complete: `data-phase` becomes `roundEnd`.

## Stories

- `Turn`: the main board: Nina to play at 45 s, Davi next, Rui out, Double and Block in hand (only Double has Jogar, since Block needs a target), a face-down defense ("Virada"), "Vale 8".
- `TimerAtZero`, `Paused`, `LetterLimited`.
- `EightPlayers`: eight rows scroll in the column; the word and center don't move.
- `LongNames`: "Maria Eduarda Albuquerque" in a row and the center title.
- `LongPhrase`: "quem não tem cão caça com gato" in the host word box.
- `HintsOff`: no category.
- `CursedBlockedOut`: the marks and "Fora da rodada".
- `ShopOn`: no streak trays.
- `Answering`: a `reaction` phase: Davi's row reads "Responde agora"; the center is empty until `wire-reaction`.
- `CardOnTv`: card details open for Nina's Block: her row reads "Carta na TV" and the center is empty.
- `ShopBuyer`: a `shop` phase with Davi buying: his row reads "Compra agora".
- `Live`: a whole word from the admin.

## Risks and questions

- **Split mode still has dead ends until waves 6 and 7** (roadmap Risks). Cards, Partida and Jogar for choosing cards are left unwired, so the host can't open them. But the round end, the shop, the after-miss pause and the full-hand choice still leave the center empty until their `wire-*` tasks. The admin's stories and `Live` stay inside the turn.
- **Moments import back into the screen** (`AdminCenter`), as on the single screen; a separate file would avoid the cycle, but no task owns one.
- **Row notes in a shared file.** `rowNote.ts` is plain logic, not engine code, so it gets no Vitest test (AGENTS.md: engine only). The `CardOnTv` and `ShopBuyer` stories cover it.
- **Zoomed canvas.** The 1440×900 board shrinks on smaller windows; check the keyboard is still easy to click at 1280×800.

## Decisions for the owner

- Assumed: every admin row shows its own compact streak tray. Why: "Both setups show scores, hands, streaks" (screens.md), and `PlayerPanel`'s admin stories draw one per row.
- Chosen (review): row notes come from `rowNote.ts`: only "Carta na TV" and "Compra agora" for now. "Pulou" and "Comprou, −N" are dropped.
- Chosen (review): `onOpenMenu`, `onCardClick` and Jogar on cards that need a choice stay unwired until their `wire-*` tasks. The admin renders no `<Animations>`.
- Assumed: the admin panel is a 1440×900 board zoomed to fit the window, like the stage. Why: the design is drawn at that size and the center's controls don't reflow.
