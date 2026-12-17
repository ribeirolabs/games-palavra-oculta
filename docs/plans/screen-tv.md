# Plan: screen-tv

## Goal

A tab opened with `?view=tv` (Abrir na TV) shows the game for the room: "Já vai começar" while the host sets up the lobby, then the stage with every player's score, hand and counters, the hidden word with its star, the round info, the alphabet and the current player's cards and timer. It follows every change the host makes, never shows a hidden letter or which defense a face-down card is, and tells the host's tab it is connected.

## Scope

- [screens.md](../scope/screens.md): the setups table (the TV is a read-only view that reacts to the admin), Startup screen ("the TV keeps this screen with 'Já vai começar'"), Stage.
- [technical.md](../scope/technical.md): TV presence, Timer on the TV, Footer on the TV, Storage and sync.
- Design `tv-round` (the board) and `startup` (the TV frame).
- [AGENTS.md](../../AGENTS.md): the TV never leaks; the TV tab never writes the game record.
- Owner decision 5 (a paused bar is grey with no sign above 15 s).

## Files owned

From the roadmap: `src/screens/tv/TvScreen.tsx`. Under the stories rule, also `src/screens/tv/TvScreen.stories.tsx`. No new text: the startup and stage components already have theirs, and the category names are in `categories.ts`.

There is no `S/tv/moments/turn.tsx` (removed from the row in review). On the TV the turn is the plain stage, which the screen draws itself.

## Not included

- **No moments.** Round end, podium, card details, the defense countdown, the target picker, the shop, the after-miss pause, the full-hand choice and the rest come with their `wire-*` tasks as files in `S/tv/moments/`. Until then the TV keeps showing the stage, so it is never blank. When `wire-card-target` adds the TV's target picker, it passes no `turnTimer` to `TargetPicker`.
- **No ticker.** Only the host's tab sends `timerExpired` (technical.md); the TV only redraws with `useNow`.
- **No dispatch and no writes.** `App.tsx` gives the TV no `dispatch`; moments get a no-op.
- **No word reveal outside the round end.** The view does that (`tiles` shows the word only in `roundEnd`).

## Steps

### 1. Startup and the heartbeat

`TvScreen.tsx`, keeping `TvScreenProps` (`{ state: GameState | null }`):

- `useTvHeartbeat()` (`src/tv/presence.ts`) on every render path, so the host sees "TV conectada" from the startup screen on.
- With no game (`state === null`) or in the lobby: `<main className="h-dvh w-full"><StartupIntro mode="tv" /></main>` (`src/animations/anim-startup.tsx`), which shows "Já vai começar".
- Check: `pnpm typecheck && pnpm lint`. In `pnpm dev`, open `/?view=tv` in a second tab: the TV startup plays; the lobby's screen row says "TV conectada", and closing the TV tab turns it to "não conectada" within a few seconds.

### 2. The stage

For any other phase:

- `view = useMemo(() => publicView(state), [state])`, never `hostView`; `now = useNow()`.
- `Stage` (no `controls`) with:
  - **players:** `PlayerRow` of `PlayerPanel layout="tv"`, `role` from `view.turn?.player` and `view.nextPlayer`, `maxWrongLetters`, `turnTimer` and `now` on the current panel, and on that panel `<StreakTray streak length />` when `streak !== null`. No `onCardClick`.
  - **word:** `WordBoard look="stage"` with `tiles` and `prizePosition`.
  - **info:** `RoundInfo` with the category name (``t(`categories.${view.category}`)``) or `null`, `roundNumber`, `gameEnd`, `wordValue`.
  - **footer:** `StageFooter` with `letters` and the current player's `hand` (empty with no turn), no handlers.
  - **overlay:** the moments, loaded with `import.meta.glob<Moment<PublicView>>(["./moments/*.tsx", "!./moments/*.stories.tsx"], { eager: true, import: "default" })` and rendered with `view`, `dispatch={noop}`, `panel={null}`, `setPanel={noop}` and no `onCardClick`. None exist yet.
- The whole screen is `<main className="relative h-dvh w-full">` holding the `Stage`, then `<Animations view={view} />` straight inside `main`, once. `anim-kit` makes `Animations` fill its parent with its own pointer-events-none, zoomed 1920×1080 canvas, so the TV adds no wrapper.
- Each moment added later is an absolutely placed 1920×1080 block in the overlay. Order when two show at once: phase blocks with no z, the full-hand choice `z-10`, card details `z-20` (the same order as the single screen).
- Check: `pnpm typecheck && pnpm lint`. In `pnpm dev`, start a split game with the TV tab open: letters called in the admin appear on the TV at once, the current player's bar shrinks and turns red in the last 15 s, a pause turns it grey, and the round end shows the full word.

### 3. Stories

`TvScreen.stories.tsx`, title `Screens/TV`, `layout: "fullscreen"`. States from `makeState` (`src/fixtures/index.ts`) with `settings.screenMode: "split"` and a turn timer from `startTimer`.

- Check: all four commands; `pnpm storybook` beside `docs/design/screens/tv-round.html`.

## Stories

- `NoGame` and `Lobby`: "Já vai começar".
- `Turn`: the `tv-round` board: five players, Nina to play with 45 s, Davi next, Rui out, a face-down defense in Nina's hand, the star on a hidden tile, hints on.
- `LastSeconds`: 12 s left: red bar and the countdown.
- `Paused`: the host's pause: grey bar.
- `CursedAndBlocked`: one player cursed, one blocked.
- `FullHand`: three cards, a rare one with 1 round left.
- `ShopOn`: no streak tray.
- `HintsOff`: no hint in the info line; `PointsGame`: the target in the info line.
- `EightPlayers`: eight panels with one long name.
- `LongPhrase`: "quem não tem cão caça com gato".
- `RoundEnd`: the plain stage at a round end, the word fully shown (until `wire-round-end-split`).
- `NoLeak`: Nina holds a face-down Shield and nobody holds a face-up defense. A `play` checks that `canvasElement.innerHTML` never contains the hidden word "queijo", nor "shield", "Escudo" or any other defense id or name.

## Risks and questions

- **The stage lives in the screen.** Every TV moment is an overlay over the same stage, so the TV always shows the game during phases whose TV moment isn't built yet (the risk the roadmap names for split mode).
- **`anim-kit` comes first.** Until `Animations` draws its own canvas, it has no box to fill inside `main`. This task needs `anim-kit` merged, a dependency the roadmap row doesn't list yet.
- **Duplicated stage building.** `screen-single`'s `SingleStage` builds the same players row and footer from a `HostView`; they run in parallel. Sharing one builder that takes a `PublicView` is a small cleanup once both merge.
- **Two tabs, one record.** The TV reads the same Dexie record through `useGame()` in `App.tsx`; `storage-game-record` already updates other tabs live.
- **Popup blockers.** `openTvWindow` is called from a click in the lobby and admin, so browsers allow it.
