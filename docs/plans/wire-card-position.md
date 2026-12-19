# Plan: wire-card-position

## Goal

After X-Ray is played, the host clicks a hidden tile and its letter shows everywhere in the word.

- **Single screen:** the pick happens on the stage, under the veil and block from `ui-x-ray-pick`.
- **Split mode:** the host picks on the admin's top word, and the TV shows the same block with the running timer.
- **Cancelar:** right after the play, Cancelar undoes it. X-Ray goes back to the hand and the timer gets its seconds back.
- **Card details:** no card opens details during the pick. In the admin, outside the pick, clicking a card in a player row opens its details.

## Scope

- Roadmap row `wire-card-position` (row 197). Its Covers are cards.md (X-Ray), owner decisions 110 and 111, and design `*-x-ray-position*`.
- [cards.md, Card list](../scope/cards.md#card-list), X-Ray. The rules after the pick are already built: X-Ray's own rules in `card-x-ray`, and `choosePosition` in `engine-card-choice`.
- **Decision 110:** Cancelar on any picker is undo, "card back, time back".
- **Decision 111:** no card details open during the X-Ray pick.
- Decision 112: decision 41 covers the X-Ray pick, so the turn timer runs during it, as the frames show.
- Decision 113: when the timer reaches 0 during a pick, nothing happens on its own; the host always acts.
- Decision 114: a cancel window comes later (`card-cancel-window`); Cancelar stays undo here.
- **`admin-space-pause` (row 192, plan `admin-space-pause.md`):**
  - Space works only in the turn, and only when `isCovered(view)` is false (`adminKeys` in `S/admin/shortcuts.ts`).
  - The wave-6 admin moments bind no new keys.
  - A chip appears only for a key its caller binds.
- **Design.** Build each view to match these frames:
  - `tv-x-ray-position`
  - `single-screen-x-ray-position`
  - `single-screen-x-ray-position-wrapped`
  - `single-screen-x-ray-position-paused`
  - `host-panel-x-ray-position`

  The admin's paused state has no frame and follows the design notes (`main/inbox/dev/wire-card-position.md`). `host-panel-x-ray-position-details` stays in `docs/design` but is not built (decision 111).

- AGENTS.md, "The TV never leaks": the TV moment reads only `PublicView`.

## Files owned

From the roadmap:

- `{3}/position.tsx`: `src/screens/single/moments/position.tsx`, `src/screens/admin/moments/position.tsx` and `src/screens/tv/moments/position.tsx`.
- `src/screens/admin/AdminScreen.tsx`, only for:
  - `onPick` on the top word;
  - `dimmed` while paused;
  - room above the top word for the tiles' hover lift;
  - the player rows' card click.
- `src/engine/actions/cardDetails.ts` and `cardDetails.test.ts`, only for refusing card details during the X-Ray pick.

Under the rules for stories and translations, also a `position.stories.tsx` next to each moment, and `src/i18n/pt-BR/wire-card-position.ts`.

## Roadmap changes needed

None.

## Not included

- **The pick's look.** `ui-x-ray-pick` builds it, in `src/components/XRayPick/XRayPick.tsx`: `StagePick`, `AdminPick` and `XRayRules`, the pick state on `WordBoard` (`onPick`, `dimmed`, `onPickHover`), `detailTone: "prize"` and the "Posição {n}" label. This task only passes props.
- **Jogar for X-Ray in the admin.** It comes from `wire-admin-card-play`. Live split-mode play waits for it.
- **Playing X-Ray from the single screen.** That is `wire-card-play` (wave 7).
- **Typed position numbers** (Open question 1), and any admin key (`admin-space-pause`).
- **A new animation.** The reveal plays through `anim-letter`. After an undo, nothing plays. The design's reverse-play motion for Cancelar (card back into the hand, 0.5 s) is a later task, per the owner (2026-12-19).

## How the moments are built

- **Hooks before the guard.** Each moment is a wrapper that returns `null` unless `view.phase.kind === "choosingPosition"`. The wrapper then renders an inner component that holds the hooks (`S/single/moments/turn.tsx` does the same with `Turn` / `TurnMoment`).
- **Shared values:**
  - `paused = view.pauseReasons.includes("manual")`
  - `held = view.pauseReasons.some((r) => heldByHost.includes(r))`
  - `covered = isCovered(view)` (`S/single/covered.ts`)
  - `pick = (position) => dispatch({ type: "choosePosition", position })`
  - `togglePause = () => dispatch({ type: "setPause", reason: "manual", paused: !paused })`
- **Cancelar is undo (decision 110), and only right after the play.**
  - `cancel = () => dispatch({ type: "undo" })`.
  - `canCancel = view.lastActionType === "playCard" && !held`. Otherwise Cancelar is hidden on the single screen and disabled in the admin.
  - Why the `lastActionType` check: `playerLeaves` and `setScreenMode` from the menu are undo steps, so after one of them, undo would revert that instead of the play.
  - `useGame` keeps the earlier `lastAction` across `noHistory` actions (`setPause`, card details), so pausing doesn't hide Cancelar. Plain `reduce` doesn't keep it, which matters only in stories.
- **Keys:**
  - **Single screen:** `useShortcuts(covered ? {} : { ...(canCancel && { Escape: cancel }), Space: togglePause }, { capture: true })`. Space follows `admin-space-pause`'s rule, so it never works while `covered`. The single screen's chips are bound: Cancelar Esc, and Continuar Espaço when paused.
  - **Admin:** no keys and no chips (`admin-space-pause`, decision 1). Cancelar and Continuar are clicked, and `AdminPick` draws no chips.
- **No other guards in the moments.** Details can't be open during the pick, because both `playCard` and `openCardDetails` refuse then. No card can be waiting either: `playCard` refuses then too, and nothing earns a card during the pick.
- **Card clicks.** No moment passes `onCardClick` during the pick, and the engine guard backs that up.

## Steps

### 1. Engine: no card details during the X-Ray pick

- `src/engine/actions/cardDetails.ts`: as its first line, `openCardDetails` returns `state` when `state.phase.kind === "choosingPosition"`, with a comment citing decision 111. `closeCardDetails` is unchanged.
- `src/engine/actions/cardDetails.test.ts`: the tests below.
- Check: `pnpm test:run`, then all four commands.

### 2. The single-screen moment

- `src/i18n/pt-BR/wire-card-position.ts`: `choose: "Escolha uma posição"`, `hint: "Clique numa letra escondida"`, `gamePaused: "Jogo pausado"`.
- Reused strings:
  - the star hint: `ui-x-ray-pick.starRule`;
  - Cancelar: `ui-target-picker.cancel`;
  - Continuar: `ui-host-controls.resume`;
  - key labels: `ui-host-controls.keyEsc`, `keySpace`.
- `src/screens/single/moments/position.tsx`, inner component:
  - `const [hover, setHover] = useState<number | null>(null)`.
  - It renders `SingleStage` with:
    - `inert={covered}`, no `onCardClick`, no `onLetter`;
    - `word={<></>}`, so the stage's own word slot is empty under the veil;
    - `overlay={<StagePick card="x-ray" question={t("ui-x-ray-pick.question")} playerName turnTimer={view.turnTimer} now word={<WordBoard look="stage" tiles={view.tiles} prizePosition={view.prizePosition} onPick={paused ? undefined : pick} dimmed={paused} onPickHover={setHover} />} />}`.
  - Control line while picking: `HostControls` with:
    - `status={{ text: choose, detail: star ? starRule : hint, detailTone: star ? "prize" : "plain" }}`, where `star = hover !== null && hover === view.prizePosition`;
    - actions: the quiet Cancelar (✕ icon, `keys: [Esc]`) when `canCancel`;
    - `onMenu`.
  - Control line while paused: `status={{ text: gamePaused }}`, with the gold Continuar (`keys: [Espaço]`) as the only action, and `onMenu`.
- `src/screens/single/moments/position.stories.tsx`: the single-screen stories below.
- Check: all four commands. The stories match `single-screen-x-ray-position`, `-wrapped` and `-paused`.

### 3. The admin moment and AdminScreen

- `src/screens/admin/AdminScreen.tsx`:
  - The top `WordBoard` gets two props during `choosingPosition`:
    - `onPick`, which dispatches `choosePosition`, when `!held`;
    - `dimmed` when `held`.

    In every other phase it gets neither.

  - The word's area (`wordAreaRef`) is `overflow-hidden`, which would cut off the top of a pickable tile when it lifts 10 px on hover or focus. Add `-mt-2.5 pt-2.5` to it: the clip edge moves up 10 px into the 14 px gap under the category, and the word stays where it is. Keep `overflow-hidden`, since a very long phrase still has to clip at the bottom. The area now measures 130 px instead of 120 px, which picks the same `WORD_ZOOMS` step for one row (112 px at 1) and two rows (118 px at 0.5, 156 px at 0.66). Update the comment above `WORD_ZOOMS` to say so.

  - Each `PlayerPanel` gets `onCardClick={phase.kind === "choosingPosition" ? undefined : (index) => dispatch({ type: "openCardDetails", details: { kind: "hand", owner: player.id, index } })}`. A face-down defense still opens only its "one of the defenses" text (engine).
- `src/screens/admin/moments/position.tsx`: `<AdminCenter><AdminPick card="x-ray" title={t("ui-x-ray-pick.title", { card: t("i18n-cards.x-ray.name") })} hint={t("ui-x-ray-pick.hint")} playerName turnTimer={view.turnTimer} now paused={paused} onCancel={canCancel ? cancel : undefined} onResume={togglePause}><XRayRules /></AdminPick></AdminCenter>`.
  - In split mode the admin can't pause during the pick (Space works only in the turn). It shows the paused state only when a pause is carried in. That happens when the host pauses on the single screen and then switches to split from the menu.
- `src/screens/admin/moments/position.stories.tsx`: the admin stories below.
- Check: all four commands. The stories match `host-panel-x-ray-position`. In `pnpm dev`, clicking a hand card in a player row during the turn opens its details on both tabs.

### 4. The TV moment

- `src/screens/tv/moments/position.tsx`: `<StagePick card="x-ray" question={t("ui-x-ray-pick.question")} playerName turnTimer={view.turnTimer} now word={<WordBoard look="stage" tiles={view.tiles} prizePosition={view.prizePosition} />} />`. It passes no `onPick`, `dimmed` or `onPickHover`, so the word is drawn as on the stage. A pause shows only in the timer line ("· parado").
- `src/screens/tv/moments/position.stories.tsx`: the TV stories below.
- Check: all four commands. The stories match `tv-x-ray-position`.

## State

No new type or action. Step 1 refuses `openCardDetails` in `choosingPosition`.

The moments use:

- `choosingPosition { play }` and `choosePosition`
- `undo` and `setPause`
- `lastActionType`, `pauseReasons`, `heldByHost`, `isCovered`
- `HostView.tiles`, `prizePosition`, `turnTimer`

## Tests

In `src/engine/actions/cardDetails.test.ts`. The `game()` fixture is in `choosingPosition` with `play: { player: "carla", card: "x-ray" }`, so X-Ray is already out of carla's hand.

- **Card details don't open during the X-Ray pick:** ana's hand card 0 → the same object. `cardDetails` stays `null`, and no `cardDetails` pause reason is added.
- **Not the picking player's own hand either:** carla's Curse → the same object.
- **Not the card being played:** `{ kind: "attack" }` → the same object.
- **Details still open in the turn:** phase `turn`, ana's card 0 → opens.
- **A target pick still opens the attack card:** phase `choosingTarget`, `{ kind: "attack" }` → opens.

Cancelar is `undo`, which `storage-undo` already tests. The pick's engine cases are already in `A/chooseCard.x-ray.test.ts` and `K/x-ray.test.ts`.

## Stories

Unless a story says otherwise, each starts from `makeState` / `makeRound` / `makePlayer` with:

- the word "aeroporto", with A, O and T shown, the star on T and 38 s left, as in the frames;
- `lastAction: { type: "playCard", player: "nina", card: "x-ray" }`.

Live stories reduce with `now: Date.now()` and `seed: Math.random()`, and every dispatch also goes to a `fn()` spy. Because plain `reduce` overwrites `lastAction` on `setPause`, the Cancelar checks never pause first.

Single screen (`Screens/Single/Position`, rendering `SingleScreen`):

- `Choosing` (`single-screen-x-ray-position`): gold tabs on E, R, P, R. The line reads "Escolha uma posição · Clique numa letra escondida · Cancelar Esc".
- `Wrapped` (`-wrapped`): a two-row phrase. Its play hovers the star tile, and the subtitle becomes the star hint.
- `Paused` (`-paused`): grey tiles with no buttons, and the line "Jogo pausado · Continuar Espaço".
- `RevealsChosen` (Done when, live): clicking the first R reveals both Rs, Nina gets +2, and the turn's line is back.
- `SingleLetterScoresNothing` (live): clicking E reveals it, and the score doesn't change. `anim-letter` shows "+0", which is accepted: a cursed letter shows the same.
- `FinishesWord` (live): the last hidden letter ends the round.
- `Cancel`: Cancelar, then Esc, each call `dispatch` with `{ type: "undo" }`.
- `NoCancelAfterOtherAction`: `lastAction` is `setScreenMode`. There is no Cancelar, and Esc calls nothing.
- `SpacePauses` (live): Space pauses, then Space resumes, and Cancelar is still there.
- `MenuOpen`: the stage is inert, and neither Esc nor Space calls anything.
- `NoStar`: `prizePosition: null`. No hover shows the star hint.

Admin (`Screens/Admin/Position`, rendering `AdminScreen`):

- `Choosing` (`host-panel-x-ray-position`): corner tabs on the top word, a 38 s ring, Cancelar with no chip, and the card with its three rules. A play checks that there is no `[aria-keyshortcuts]` apart from Desfazer's.
- `Paused` (no frame; built from the design notes): a carried manual pause. The ring and the word are grey, Cancelar is disabled and Continuar is shown. Clicking Continuar sends `setPause` with `paused: false`.
- `RevealsChosen` (Done when, live, from the sample state at the pick): clicking a hidden repeated letter reveals it, the score rises, and the turn's center is back.
- `Cancel`: Cancelar calls `undo`. `NoCancelAfterOtherAction` (`lastAction` is `playerLeaves`): Cancelar is disabled.
- `NoDetailsDuringPick`: clicking a hand card in a player row dispatches nothing.
- `RowCardOpensDetails` (live, phase `turn`): clicking Bia's card opens its details.
- `LiftNotClipped`: a play focuses a first-row hidden tile with the keyboard, waits for the lift and checks that the tile's top isn't above the word area's top.
- `LongPhrase`: the top word on two rows, still clickable, at the same zoom as before the added room.

TV (`Screens/TV/Position`, rendering `TvScreen`):

- `Choosing` (`tv-x-ray-position`): the veil, the block and the running timer. A play checks there are no buttons.
- `Paused`: "38 segundos · parado".
- `NotChoosing`: the same state in `turn`, with no block.

## Done when (row 197, word for word)

From a sample state at the X-Ray pick, clicking a hidden position reveals its letter, in the admin in split mode and on the single screen. Cancelar right after the play puts X-Ray back with its time. No card details open during the pick. Each view matches its `*-x-ray-position*` frame, active and paused. Live split-mode play waits for wire-admin-card-play. Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds.

## Risks and questions

- **The word drawn twice.** On the TV, the stage's own word stays under the veil and the pick's copy sits in the overlay at `stage().word()`. After the pick the overlay unmounts, so `anim-letter` finds the stage's own tiles. Check this in `RevealsChosen`.
- **The admin row click is new.** No other wave-6 task owns `AdminScreen.tsx`. `wire-game-menu` (wave 7) changes it next, for `onOpenMenu`.
- **Design differences for `design-reviewer`:** the admin Cancelar has no Esc chip, which is intended under `admin-space-pause`. `host-panel-x-ray-position-details` is not built (decision 111).

## Open questions

1. **Typed position numbers.** Default: none. Picking is by click only; on the admin that is also required by `admin-space-pause`. Typing would be its own task, which `later.md`'s "Admin shortcuts" already lists for the admin.
2. **The timer reaches 0 during the pick.** Resolved by decision 113: nothing happens on its own. The host picks, or presses Cancelar and then passes.
3. **Timer during the pick.** Resolved by decision 112: it keeps running.
4. **Cancelar gives the time back.** Resolved by decision 114: undo for now; the cancel window is the later row `card-cancel-window`.
