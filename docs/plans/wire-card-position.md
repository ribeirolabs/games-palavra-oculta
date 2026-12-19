# Plan: wire-card-position

## Goal

After X-Ray is played, the stage dims behind a dark veil. Only the word stays lit, under a block that reads "Nina usa Raio-X / Qual posição? / 38 segundos". The host clicks a hidden tile, picked out by its gold number tab, and that letter shows everywhere in the word. This happens on the stage in single-screen mode, and in split mode on the admin's top word, while the TV shows the same block.

Right after the play, Cancelar (Esc) undoes it: X-Ray goes back to the hand and the turn timer gets back the seconds spent picking. No card details open during the pick.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), X-Ray: "Choose a hidden position by its number." The rules after the pick (points, Double, Curse, the star) belong to `card-x-ray` and are already built. `choosePosition` belongs to `engine-card-choice`.
- [screens.md, Screens](../scope/screens.md#screens): "Admin layout" (the center "shows only the actions that are valid then"), "Single-screen layout" and "Admin panel" (the word is shown only on the admin).
- **Owner (2026-12-19): card details must not open during the X-Ray pick.** This applies to every card: the X-Ray card in the admin center, and the hand cards on the single screen and in the player list. It narrows screens.md's "Clicking any card opens a modal" for this one step.
- **Owner (2026-12-19), rolling back decision 110: Cancelar is undo.** The card goes back to the hand, and the turn timer gets back the seconds spent picking. The X-Ray pick cancels the same way as the target pick. There is no new action.
- Owner decision 41: the turn timer runs during a target pick. The engine does the same for a position (`playCard` doesn't pause it), and the design shows the timer running.
- **Design** (on `main` since 5fbfde3; this branch rebases onto it before implementation). The frames are in `docs/design/screens/`, as `.html` and `.jpg`:
  - `tv-x-ray-position`
  - `single-screen-x-ray-position`
  - `single-screen-x-ray-position-wrapped`
  - `single-screen-x-ray-position-paused`
  - `host-panel-x-ray-position`

  The design team's notes are in `main/inbox/dev/wire-card-position.md`. They describe the TV and the admin's paused state, which has no frame.

- **Not built: `host-panel-x-ray-position-details`.** That frame shows card details open over the pick, which the owner's rule above forbids.
- AGENTS.md, "The TV never leaks": the TV moment reads only `PublicView`, which has no `word`. The design says the same: "never a hidden letter".
- Decisions 84 to 88 don't touch this task. Because of decision 84, most words have no star, so the stories include both kinds of word.

## Files owned

From the roadmap: `{3}/position.tsx`, which means `src/screens/single/moments/position.tsx`, `src/screens/admin/moments/position.tsx` and `src/screens/tv/moments/position.tsx`. The rules for stories and translations add a `position.stories.tsx` next to each of these, and `src/i18n/pt-BR/wire-card-position.ts`.

Not in the roadmap row yet: see "Roadmap changes needed", item 1.

## Roadmap changes needed

Only the session in `main/` edits the roadmap and `owner-decisions.md`.

1. **Files.** This task needs these files beyond its row:
   - `A/cardDetails.ts` and `A/cardDetails.test.ts`, for the guard that stops details opening during the pick.
   - `S/admin/AdminScreen.tsx`, only for the top word's `onPick` and `dimmed` during the pick.
   - `C/WordBoard/WordBoard.tsx`, `C/WordBoard/variants.ts` and `C/WordBoard/WordBoard.stories.tsx`, for the pick look: gold number tabs and corner tabs, open tiles dimmed, the hover, a `dimmed` state for the pause, and `onPickHover`.
   - `src/i18n/pt-BR/ui-position-picker.ts`, so the tile label reads "Posição {n}".
   - `C/HostControls/HostControls.tsx` and `C/HostControls/variants.ts`, for a `detailTone: "prize"` used by the star hint.
   - `src/theme/colors.css`, for one new token: `--color-prize-160: #d9c6ea`.
   - `C/XRayPick/` (new: `XRayPick.tsx`, `variants.ts`, `XRayPick.stories.tsx`) and `src/i18n/pt-BR/ui-x-ray-pick.ts`. These hold the stage veil with its top block, and the admin header with its body. TV and single draw the same block, so it is a shared component rather than two copies.
   - `docs/design/`: no change; the frames and README rows are already on `main`. Main may want to mark the `host-panel-x-ray-position-details` row "not built (owner: no details during the pick)".
2. **Proposed split.** With the design, this is five steps, which is over the planner's limit of four. Proposal: a new row `ui-x-ray-pick` owns step 2 (all the component, theme and i18n files above except the moments, `AdminScreen.tsx` and `A/cardDetails.ts`). Its Done when: "Stories show each design frame's component state: WordBoard pick, paused and star hover on the stage and host looks; the stage block active and paused; the admin header and body active and paused." `wire-card-position` then depends on it. If main keeps one task, step 2 stays here.
3. **Depends on.**
   - `C/WordBoard/` is owned in wave 6 by `ui-word-wrap` and then `ui-round-end-raised`, so the WordBoard step chains after `ui-round-end-raised`.
   - `C/HostControls/`, `src/theme/colors.css` and `AdminScreen.tsx` have no other wave-6 owner.
   - `wire-admin-card-play` depends on this task, not the other way round.
4. **Done when.** "From a sample state at the X-Ray pick, clicking a hidden position reveals its letter, in the admin in split mode and on the single screen. Cancelar right after the play puts X-Ray back with its time. No card details open during the pick. Each view matches its `*-x-ray-position*` frame, active and paused."
5. **Reviewers.** Add `rules-tester`, because `A/cardDetails.ts` changes, and `design-reviewer`, because there are new frames.
6. **Owner decisions to record.**
   - Card details don't open during the X-Ray pick (2026-12-19).
   - Decision 110 rolled back: Cancelar on a picker is undo, and the card and the time come back. This covers the target and X-Ray picks (2026-12-19).

## Not included

- **No `host-panel-x-ray-position-details`.** It conflicts with the owner's rule against details during the pick.
- **No Jogar for X-Ray on the admin turn screen.** That comes from `wire-admin-card-play`. In the admin, a click on the hand card opens its details, and the Jogar button below it plays it.
- **No way to play X-Ray from the single screen.** Cartas stays inert until `wire-card-play` (wave 7).
- **No typed numbers.** The pick is click only (Open question 1).
- **No new animation.** The reveal plays through `anim-letter` on `letterRevealed`. After an undo nothing plays, because `storage-undo` restores `events: []`.
- **No pass during the pick.** `passTurn` is refused outside `turn`.

## How the moments are built

- **Hooks before the guard.** Each moment is a wrapper that returns `null` unless `view.phase.kind === "choosingPosition"`, and then renders an inner component that holds `useShortcuts` and `useNow`. This is the `Turn` / `TurnMoment` pattern in `S/single/moments/turn.tsx`.
- **States.**
  - `paused = view.pauseReasons.includes("manual")`.
  - `held = view.pauseReasons.some((r) => heldByHost.includes(r))`.
  - On the single screen, `covered = isCovered(view)` (menu or peek). In the admin, `covered` is `false`.
  - `choosePosition` and `setPause` need no other guard. Details can't be open, because `playCard` and `openCardDetails` both refuse them. No card can be waiting either: `playCard` refuses then, and nothing during the pick earns one.
- **Cancelar is undo, only right after the play.**
  - `cancel = () => dispatch({ type: "undo" })`.
  - `canCancel = view.lastActionType === "playCard" && !held`.
  - When `canCancel` is false, Cancelar is hidden on the single screen and disabled in the admin header (as the admin's paused state describes), and Esc is unbound.
  - Why `lastActionType`: `playerLeaves` and `setScreenMode` from the menu are undo steps, so undo would revert those instead.
  - `useGame` keeps the earlier `lastAction` across `noHistory` actions (`setPause`, card details), so pausing and resuming don't hide Cancelar. Plain `reduce` doesn't keep it, which only matters in stories.
- **Pause.**
  - Space toggles `setPause { reason: "manual" }`, as in the turn. The paused frame shows Continuar (Espaço).
  - `wire-admin-shortcuts` binds Space only while in `turn`, so the admin moment binds it itself.
  - While paused, the tiles are `dimmed` with no `onPick`, because `choosePosition` would be refused anyway.
- **Shortcuts:** `useShortcuts(covered ? {} : { ...(canCancel && { Escape: cancel }), Space: togglePause }, { capture: true })`.
- `pick = (position) => dispatch({ type: "choosePosition", position })`.
- **Card clicks unwired.** No moment passes `onCardClick` during the pick, and the X-Ray card has no `onClick`. The engine guard backs this up.

## Steps

### 1. Engine: no card details during the pick

- `src/engine/actions/cardDetails.ts`: the first line of `openCardDetails` returns `state` when `state.phase.kind === "choosingPosition"`, with a comment quoting the owner's rule. `closeCardDetails` is unchanged.
- `src/engine/actions/cardDetails.test.ts`: the tests below.
- Check: `pnpm test:run`, then all four commands.

### 2. The pick look in components (its own row if main splits it)

- `src/theme/colors.css`: `--color-prize-160: #d9c6ea`, the star hint. Everything else in the design is already a token:

  | Design value                 | Token                                                                          |
  | ---------------------------- | ------------------------------------------------------------------------------ |
  | `#f0d48a`                    | `gold-260`                                                                     |
  | `#c09a52`                    | `gold-465`                                                                     |
  | the gold gradient            | `bg-linear-to-b from-gold-260 to-gold-465` (as on `HostControls`' gold button) |
  | `#1f1b14`                    | `wood-900`                                                                     |
  | `#f4f1ea`                    | `cream-65`                                                                     |
  | `#d8d1c0`                    | `cream-300`                                                                    |
  | `#c4b9a1`                    | `brass-305`                                                                    |
  | `#aab1ae`                    | `iron-320`                                                                     |
  | the veil `rgba(9,10,10,.96)` | `bg-iron-975/96` (as in `AfterMissPrompt`)                                     |

- `C/WordBoard/`:
  - With `onPick`, the stage look:
    - Hidden tiles get the gold tab: the same 76×74 tab with the gold gradient and a 50 px `wood-900` number. The hidden star tile gets it too.
    - Open tiles get `brightness-45` (a filter, not opacity, because the tiles overlap).
    - Hover and focus: `-translate-y-[30px]` and a 9 px `gold-260` border, with no glow.
  - With `onPick`, the host look:
    - Hidden tiles get a gold corner tab: 30 px tall, `rounded-[10px_0_10px_0]`, the same gradient, a 20 px `wood-900` number.
    - Open tiles get `brightness-45`.
    - Hover and focus: a 3 px solid `gold-260` border instead of the dashed one, and `-translate-y-[10px]`.
    - This replaces decision 66's hover, which the design now covers.
  - New `dimmed?: boolean`: every tile gets `grayscale brightness-50`, with no gold tabs and no buttons. It wins over `onPick`.
  - New `onPickHover?: (position: number | null) => void`: called on pointer enter and focus of a pickable tile, and with `null` on leave and blur.
  - `src/i18n/pt-BR/ui-position-picker.ts`: `pick` becomes `"Posição {n}"`, followed by the prize text as before.
- `C/HostControls/`: `status.detailTone` gains `"prize"` (`text-prize-160`).
- `C/XRayPick/` (new), with strings in `src/i18n/pt-BR/ui-x-ray-pick.ts`:
  - `XRayStagePick { playerName, turnTimer, now, word }`, for the TV and single screen:
    - The veil: `absolute inset-0 bg-iron-975/96`.
    - The `word` slot, placed with `stage().word()` from `C/Stage/variants.ts` so it sits exactly where the stage's word is, including two rows.
    - The top block, centred: the X-Ray `Card` (`[zoom:1.05]`, 4 px `gold-260` ring, 24 px radius); "Nina" (`font-title` 84 px `cream-65`) and "usa Raio-X" (`font-ui` 700 44 px `cream-300`) on one baseline; "Qual posição?" (`font-title` 60 px `gold-260`); and the timer, "38" (`font-ui` 700 40 px `gold-260`) plus "segundos" (26 px `cream-300`).
    - When paused (`turnTimer.endsAt === null`), the timer reads "38 segundos · parado" in `iron-320`.
  - `XRayAdminPick { playerName, turnTimer, now, paused, onCancel?, onResume }`, for `AdminCenter`:
    - The header follows the target picker's: `CountdownRing` (`size="xs"`, grey when paused), the title "Raio-X: qual posição?", the subtitle "Clique numa letra escondida na palavra acima", and the stone Cancelar (✕, Esc) on the right, disabled when `onCancel` is missing.
    - When paused, the subtitle is greyed, Cancelar is disabled, and Continuar (Espaço, `onResume`) comes back in the header, as on the turn.
    - The body: the X-Ray `Card` with "Carta de Nina" on the left. Beside it, three rules: Efeito "A letra aparece em toda a palavra"; Pontos "Repetida: 1 ponto por posição. Uma vez só: nada"; Estrela "Se revelar a estrela, a carta dela se perde".
  - `XRayPick.stories.tsx`: each state, read against the frames.
- Check: all four commands. The existing WordBoard, HostControls and Theme stories look the same as before. The new stories match the frames.

### 3. The single-screen moment

- `src/i18n/pt-BR/wire-card-position.ts`: `choose: "Escolha uma posição"`, `hint: "Clique numa letra escondida"`, `starHint: "Se revelar a estrela, a carta dela se perde"`, `gamePaused: "Jogo pausado"`. Cancelar, Continuar and the key labels are reused from `ui-target-picker` and `ui-host-controls`.
- `src/screens/single/moments/position.tsx` renders `SingleStage` with:
  - `inert={covered}`, no `onCardClick`, no `onLetter`;
  - `word={<></>}`, so the stage's own word slot is empty under the veil;
  - `overlay={<XRayStagePick … word={<WordBoard look="stage" tiles prizePosition onPick={paused ? undefined : pick} dimmed={paused} onPickHover={setHover} />} />}`.
- The control line:
  - Active: `HostControls` with `status={{ text: choose, detail: hover === view.prizePosition ? starHint : hint, detailTone: hover === view.prizePosition ? "prize" : "plain" }}`, the quiet Cancelar (✕ icon, Esc) when `canCancel`, and `onMenu`.
  - Paused: `status={{ text: gamePaused }}`, with the gold Continuar (Espaço) as the only action.
- `src/screens/single/moments/position.stories.tsx`: the single stories below.
- Check: all four commands. The stories match `single-screen-x-ray-position`, `-wrapped` and `-paused`.

### 4. The admin moment

- `src/screens/admin/AdminScreen.tsx`: during `choosingPosition`, the host `WordBoard` gets `onPick` (dispatching `choosePosition`) when no host pause is held, and `dimmed` when one is. In every other phase it gets neither.
- `src/screens/admin/moments/position.tsx`: `<AdminCenter><XRayAdminPick playerName turnTimer={view.turnTimer} now paused={paused} onCancel={canCancel ? cancel : undefined} onResume={togglePause} /></AdminCenter>`.
- `src/screens/admin/moments/position.stories.tsx`: the admin stories below.
- Check: all four commands. The stories match `host-panel-x-ray-position`. The paused story follows the design notes, since there is no frame for it.

### 5. The TV moment

- `src/screens/tv/moments/position.tsx`: `<XRayStagePick playerName turnTimer={view.turnTimer} now word={<WordBoard look="stage" tiles={view.tiles} prizePosition={view.prizePosition} />} />`, with no `onPick` and no buttons. The word is drawn exactly as on the stage, from `PublicView` only.
- `src/screens/tv/moments/position.stories.tsx`: the TV stories below.
- Check: all four commands. The stories match `tv-x-ray-position`. In `pnpm dev`, from a saved game at the pick, the TV shows the block and the running timer.

## State

No new type or action. Step 1 changes one rule: `openCardDetails` is refused in `choosingPosition`. The moments use:

- `choosingPosition { play: CardPlay }` and `choosePosition`;
- `undo` and `setPause`;
- `lastActionType`, `pauseReasons`, `heldByHost`, `HostView.tiles`, `prizePosition` and `turnTimer`.

## Tests

In `src/engine/actions/cardDetails.test.ts`. The `game()` fixture is set to `choosingPosition` with `play: { player: "carla", card: "x-ray" }`, so X-Ray is already out of carla's hand:

- **Card details don't open during the X-Ray pick:** ana's hand card 0 → the same object, `cardDetails` stays `null`, and no `cardDetails` pause reason is added.
- **Not the player's own hand either:** carla's Curse → the same object.
- **Not the card being played:** `{ kind: "attack" }` → the same object.
- **Details still open in the turn:** phase `turn`, ana's card 0 → opens.
- **A target pick still opens the attack card:** phase `choosingTarget`, `{ kind: "attack" }` → opens.

Cancelar is `undo`, which `storage-undo` already tests. The engine cases this relies on are already covered in `A/chooseCard.x-ray.test.ts` and `K/x-ray.test.ts`.

## Stories

The states come from `makeState`, `makeRound` and `makePlayer`, with `lastAction: { type: "playCard", player: "nina", card: "x-ray" }` and the word "aeroporto" (A, O and T shown, the star on T, 38 s left, as in the frames) unless a story says otherwise. The live stories reduce with `now: Date.now()` and `seed: Math.random()`, and every dispatch also goes to a `fn()` spy. Plain `reduce` overwrites `lastAction` on `setPause`, so the Cancelar checks never pause first.

Single (`Screens/Single/Position`, rendering `SingleScreen`):

- `Choosing` (frame `single-screen-x-ray-position`): gold tabs on the four hidden tiles (E, R, P, R), the open tiles dimmed, and the line "Escolha uma posição · Clique numa letra escondida · Cancelar Esc".
- `Wrapped` (frame `-wrapped`): a two-row phrase, with the star tile hovered. The subtitle reads "Se revelar a estrela, a carta dela se perde" in `prize-160`.
- `Paused` (frame `-paused`): every tile grey, no tabs and no buttons, "38 segundos · parado", and the line "Jogo pausado · Continuar Espaço".
- `RevealsChosen` (Done when, live): a click on the hidden R reveals both Rs, Nina gets +2, and the turn's line is back.
- `SingleLetterScoresNothing` (live): a click on E reveals it and the score doesn't change. `anim-letter` shows "+0", which is accepted.
- `FinishesWord` (live): the last hidden letter ends the round.
- `Cancel`: Cancelar, then Esc, each call `dispatch` with `{ type: "undo" }`.
- `NoCancelAfterOtherAction`: `lastAction` is `setScreenMode`. There is no Cancelar, and Esc calls nothing.
- `SpacePauses` (live): Space pauses and Space resumes, and Cancelar is still there after the resume.
- `MenuOpen`: the menu is over the pick. The stage is inert and Esc does nothing.
- `NoStar`: `prizePosition: null`. No tile triggers the star hint.

Admin (`Screens/Admin/Position`, rendering `AdminScreen`):

- `Choosing` (frame `host-panel-x-ray-position`): corner tabs on the top word, the header with 38 s, and the card with the three rules.
- `Paused` (no frame, from the design notes): grey ring, grey word, greyed hint, Cancelar disabled, and Continuar in the header.
- `RevealsChosen` (Done when, live, from the sample state at the pick): a click on a hidden repeated letter reveals it, the score rises, and the turn's center is back.
- `Cancel` and `NoCancelAfterOtherAction` (`lastAction` is `playerLeaves`): as on the single screen.
- `LongPhrase`: the top word on two rows, still clickable.

TV (`Screens/TV/Position`, rendering `TvScreen`):

- `Choosing` (frame `tv-x-ray-position`): the veil, the block and the running timer. A `play` checks that there are no buttons.
- `Paused`: "38 segundos · parado".
- `NotChoosing`: the same state in `turn`, with no block.

## Risks and questions

- **The word drawn twice.** The stage word (empty on the single screen, the stage's own on the TV) sits under the veil, and the pick's copy sits in the overlay at `stage().word()`. Once the pick is made the phase goes back to `turn` and the overlay unmounts, so `anim-letter` finds the stage's own tiles. Check this in `RevealsChosen`.
- **"+0" on a single-letter X-Ray.** `anim-letter` skips only the diamond when the points are 0. This is accepted, since a cursed letter shows the same.
- **`wire-card-details`.** When it wires the admin player panels' `onCardClick`, those cards still look clickable during the pick (the engine refuses the click). It can pass no `onCardClick` during `choosingPosition`.
- **Space during the pick** is an assumption from the paused frame's "Continuar (Espaço)". The design shows no Pausar while the pick is active.

## Open questions

Each has a recommended default, and the plan is built on it.

1. **Typed position numbers.** Default: out, so the pick is click only. Positions reach two digits, so typing needs a buffer. If wanted, it can be its own task.
2. **The timer reaches 0 during the pick.** Default (a): nothing happens at zero. The host picks, or presses Cancelar (X-Ray and the time spent picking come back) and then passes. (b) would be a new rule, such as pausing during the pick or ending the pick at zero.
3. **Decision 41 extended (for the owner's information).** The turn timer keeps running during the position pick, as it does during a target pick. The design shows it running.

Resolved:

- **The look:** the design answered, and every view is built from the new frames.
- **The TV:** the design chose option (a), the veil and block with the running timer.
- **Where the host clicks in the admin:** the top word, as in `host-panel-x-ray-position`.
- **Cancelar:** it is undo, and the card and time come back (owner, 2026-12-19, rolling back decision 110).
- **Card details:** none open during the pick (owner, 2026-12-19).
