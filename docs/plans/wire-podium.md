# Plan: wire-podium

## Goal

When the game ends, the TV and the single screen show the podium, and the host chooses "Jogar de novo" or "Voltar ao lobby" from the single screen's control line or from the admin panel.

## Scope

- [rules.md](../scope/rules.md): Game end, and Turns for the paused start of a new game.
- [screens.md](../scope/screens.md): Admin layout, Admin keyboard, Key hints, Undo, Round end and podium.
- [Owner decisions](owner-decisions.md) 3, 35, 42, 94, 101 and 144.
- Design: `tv-round-end` (both podium frames), `host-panel-podium`, `host-panel-podium-tie` and `inbox/dev/wire-podium.md`. **The owner's OK on the admin look is still pending.** A change there affects only step 4.

## Files owned

From the [roadmap](roadmap/wave-7.md): `podium.tsx` in `src/screens/{single,tv,admin}/moments/`, a `podium.stories.tsx` beside each, and `src/i18n/pt-BR/wire-podium.ts`. The wave's Order notes add `src/screens/single/moments/fallbacks.stories.tsx` and `src/i18n/pt-BR/single-fallbacks.ts`.

**Needs the coordinator's OK:**

- Step 3: `src/screens/undo.ts`, `src/i18n/pt-BR/wire-undo.ts` and `src/screens/admin/moments/undo.stories.tsx`.
- Step 4: `src/components/Podium/lines.ts` (new) and `Podium.tsx`, which starts using it.
- Step 5, only if the owner approves it: `src/animations/anim-podium.timing.ts` (new), `src/animations/anim-podium.tsx` and `src/hooks/useRevealing.ts`.

## Not included

- Engine changes: every action exists and is tested.
- Changes to how `Podium` or its animation looks. A click during the scene still cuts it short.
- A Desfazer button on the single screen (decision 94), or new keys.
- The menu at the podium (`wire-game-menu`).

## Steps

### 1. Single screen

- `podium.tsx` keeps its stage, control line and texts. Its `covered` becomes `isCovered(view)`, for `inert` and the shortcut. The "fallback" name and comment go.
- **Double-click guard.** This screen has the admin's problem: "Ver o pódio" and "Jogar de novo" are both the last button before ≡. One `onClickCapture` on the moment's root stops a click with `event.detail > 1`, so `HostControls` doesn't change.
- `playAgain` and `backToLobby` move from `single-fallbacks.ts` to `wire-podium.ts`.
- The three `Podium*` stories and `podiumButtons` move out of `fallbacks.stories.tsx`. There, only this is left unused, and goes: the `podium` import, `ended`, and the `scores` parameter of `players`.
- **Check:** the single-screen stories, and `Screens/Single/Fallbacks`.

### 2. TV

- `podium.tsx` returns `Podium` with `view.players` in the `podium` phase, else `null`. It has no wrapper, because the stage paints stone to a wide window's sides only for a direct child, and no z-index, so card details stay above it.
- `anim-podium` already plays over it and ends on the same frame.
- **Check:** the TV stories.

### 3. Desfazer's label

- "Ver o pódio" sends `nextRound`, so the admin would read "Desfazer · rodada nova" at the podium. `undoDetail` returns a new text, "pódio", for a `nextRound` at the podium. After "Encerrar jogo" it stays "fim de jogo".
- **Check:** a `nextRound` variant beside `Podium` in `undo.stories.tsx`.

### 4. Admin

- `AdminMoment` with no timer. It returns `null` outside `podium` and while card details are open, as `roundEnd.tsx` does.
- **Head:** the title "Fim de jogo", and under it the TV's winner line ("Nina venceu!", "Nina e Bia venceram!"), built by `lines.ts` for both. Names are never cut: the line wraps, even inside a long name. Places and scores aren't repeated.
- **Body:** a wrapping row with 12 px gaps, where "Próxima rodada" sits at the round end. "Jogar de novo" comes first, `gold` with the circular arrow, then "Voltar ao lobby", `plain` with the house. Both are `adminButton` size `wide`, with the frame's icons. In a narrow center they stack, each at its own width.
- They send `playAgain` and `backToLobby`, with step 1's double-click guard on the row.
- Both are disabled while `isCovered(view)`, with the shared look: the engine would accept them under the menu.
- No keys, chips or `aria-keyshortcuts`.
- **Check:** the admin stories, against both frames (`#bloqueado` in the address shows the disabled look).

### 5. Enter waits for the scene (proposed, waiting for the owner)

- On the single screen, Enter does nothing until the podium animation ends, about 6 to 11 seconds. Clicking works throughout.
- **How:** animations send no "finished" message (decision 101), so the moment counts their length. `anim-podium`'s timings move to `anim-podium.timing.ts`, with a function for the total, and `useRevealing` gains a `podium` case. The moment calls that hook before its phase check, since it must be mounted before the podium arrives. Undo and reloads already work in it.
- While Enter is off, its chip and `aria-keyshortcuts` hide (Key hints), so the button is narrower until then.
- With reduced motion there is no scene, so this protects nothing there.
- **Cheaper alternative:** ignore Enter for a fixed second after the podium appears. It needs only `podium.tsx`, stops a repeated Enter and covers reduced motion, but not a press later in the scene.

Steps 1 to 4 don't depend on this one.

## Stories

There are no new engine cases. Live stories run `reduce` with a fixed seed. Look for the real podium outside `[aria-hidden="true"]`, since the animation draws a copy.

**Single** (`Screens/Single/Podium`, through `SingleScreen`):

- `RoundsEnd` and `PointsEnd`: "Ver o pódio" opens the podium.
- `EndlessEnd`: the menu's "Encerrar jogo e ver o pódio" and its confirm open it.
- `OneWinner`, `Tie`, `EightPlayers` (with a long name): the moved `play`.
- `PlayAgain`: round 1, scores at 0, paused.
- `DoubleClick`: on both buttons, a click with `detail: 2` sends nothing.
- `UnderMenu`, `UnderPeek`: inert, and Enter with nothing focused never sends `playAgain`.
- `ShortcutUndo`: Ctrl Z sends `undo`, with no Desfazer button.
- `EnterDuringTheScene` (step 5): a second Enter sends nothing and no chip shows. Both work after the scene.

**TV** (`Screens/TV/Podium`):

- `OneWinner`, `Tie`, `EightPlayers`: no buttons.
- `RoundsEnd`, `PointsEnd`, `EndlessEnd`: a button outside the TV sends `nextRound` or `endGame`. The scene plays and the podium stays.
- `EndedMidRound`: the hidden word is nowhere in the page (decision 3).
- `UnderDetails`: the card shows above the podium.

**Admin** (`Screens/Admin/Podium`):

- `RoundsEnd`, `PointsEnd`, `EndlessEnd`: as on the TV, then the moment shows.
- `Buttons`: each sends its action once. Enter and Space send nothing, and there is no chip.
- `DoubleClick` and `PlayAgain`: as on the single screen.
- `UnderMenu`, `UnderPeek`: both buttons are disabled and send nothing.
- `UnderDetails`: hidden, and back after closing.
- `EightWayTie` with long names, at 480x600, 960x600, 1024x768 and 1440x900, with `expectPage`.

`UnderPeek` can't happen in play: the menu greys out the peek at the podium, and `toPodium` clears every pause. It only guards what the roadmap asks for.

## How each "Done when" is checked

- **Each end mode reaches the podium:** `RoundsEnd`, `PointsEnd` and `EndlessEnd`, in all three views.
- **Both buttons work:** `OneWinner` (single), `Buttons` (admin) and `PlayAgain` (both).
- **A menu or peek on top stops them:** `UnderMenu` and `UnderPeek` (both).
- **No new admin keys or chips:** `Buttons`.

**By hand,** in `pnpm dev`, once per screen mode: play a one-round game and really double-click "Ver o pódio": the podium stays, which the stories can't prove. Press "Jogar de novo", end that game early, then press "Voltar ao lobby". The lobby keeps the players and settings, and the TV goes back to "Já vai começar".

Finish with the four checks in AGENTS.md.

## Risks

- **Nothing brings the podium back.** "Jogar de novo" empties the undo history. After "Voltar ao lobby" the saved step still exists, but the lobby has no Desfazer and binds no Ctrl Z (decision 42), and starting a game empties it.
- **Merge conflicts, all between neighbouring deletions:** keep both sides.
  - `wire-game-menu`: in `fallbacks.stories.tsx`, its `Menu*` stories, `menuOpen` and the `menu` import touch this task's lines. In `single-fallbacks.ts`, so does `switchLater`.
  - `wire-shop`: only its `shop` import, in `fallbacks.stories.tsx`.

## Question for the owner

Should Enter wait for the podium animation (step 5), wait a fixed second, or stay as it is today, when a second Enter starts a new game at once?
