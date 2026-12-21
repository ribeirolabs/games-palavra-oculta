# Plan: ui-single-paused

## Goal

While the host's pause is on, the single screen's control line reads "Jogo pausado" with the gold "Continuar" right beside it. On the right there is only Desfazer and the menu.

## Scope

- [screens.md](../scope/screens.md): Single-screen layout, Disabled not hidden, Space during a card pick, Pause from the menu.
- [Owner decisions](owner-decisions.md) 97, 127, 137, 142 and 145.
- Design: `single-screen-cut-in-paused`, `single-screen-x-ray-position-paused`, `single-screen-banned-letter-paused`. Desfazer keeps its built look, from `single-screen-control-line`.

## Files owned

From the roadmap on `main`, which already includes the coordinator's additions: `src/components/HostControls/`, `src/screens/single/PausedLine.tsx` (new), `src/screens/single/TurnControls.tsx`, and in `src/screens/single/moments/` the paused lines of `turn.tsx`, `reaction.tsx`, `position.tsx`, `bannedLetter.tsx`, `target.tsx`, `steal.tsx` and `incomingCard.tsx`, with the stories beside them.

**Needs the coordinator's OK:** three story files that no owned file covers: `SingleScreen.stories.tsx`, `moments/cutIn.stories.tsx` and `moments/cardPlay.stories.tsx`. The first two are named in "Done when", and the third breaks without a change.

`turn.tsx` itself needs no change.

## Not included

- The choice after a miss: the menu resumes there (decision 145).
- The round end, the podium, the word peek and card details.
- The open menu's own line, which keeps "O tempo está parado".
- A typed guess under a pause (see Questions).
- New keys. Space already resumes in all these moments.

## Steps

### 1. `HostControls`

- **Button:** `status` gains an optional `action: HostAction`, drawn last in the left group by the existing `ActionButton`. The group's 18 px gap, the `gold` tone and the `plain` status already match the frames. Its label joins the effect's dependencies, beside `lead?.label`.
- **`no-letters-1200`:**
  - **Cause:** on a cold load, the first measurement runs before any font is requested, so `document.fonts.status` is already "loaded". It measures the fallback font, shortens Desfazer and stores a `fullWidth` that is too wide, so the label never grows back.
  - **Fix:** listen to `document.fonts`' `loadingdone`. If the label is short, set `shortFor` to null, and the effect measures again from the full label. Otherwise call `fit()`. Remove the listener on cleanup.
  - It replaces the `fonts.ready` call and its `live` flag, because the event also fires after every load that made `fit()` return early.
- **Check:** `Components/HostControls`, and `no-letters-1200` in headless Chromium with a new browser profile each time, five times.

### 2. The turn and the defense

- **`PausedLine.tsx`:** the component now in `reaction.tsx`, moved. It passes "Jogo pausado" as the status and the gold Continuar, with Espaço, as its action. `actions` holds only `undoAction(view, dispatch)`.
- Continuar calls `togglePause` from `turnState.ts`, which also drops the button's focus. The line only shows under a manual pause, so it always resumes.
- **`TurnControls.tsx`:** the paused branch returns `PausedLine`. The pause button's label is then always "Pausar".
- **`reaction.tsx`:** both moments import the new component.
- **Check:** the `Screens/Single`, `CutIn`, `CardPlay`, `Undo`, `Podium` and reaction stories.

### 3. The card picks

- `position.tsx`, `bannedLetter.tsx`, `target.tsx` and `steal.tsx` draw `PausedLine` under a manual pause. Their own Continuar actions go. The Space shortcut stays as it is.
- **Check:** the four moments' stories.

### 4. The incoming card

- `incomingCard.tsx` draws `PausedLine` under a manual pause, so Recusar and "Guardar a carta nova" leave the line. The other line loses its `paused` conditions.
- **Check:** the `Screens/Single/IncomingCard` stories.

## Stories

There are no new engine cases: `src/engine` doesn't change.

**`Components/HostControls`:**

- `TurnPaused` becomes the new line. Continuar sits right after the status, and a click calls it once.
- `Paused1200` and `Paused1024` use the new line with the longest Desfazer. Nothing is cut. At 1200 Desfazer keeps its full label; at 1024 measure first, and if it shortens, assert only that the status shows whole.
- `ResumeRestoresUndo` can't use that line, which no longer shortens Desfazer. It becomes `StatusGoneRestoresUndo`, from the `noLettersJoin` line at 1024: Desfazer starts short and shows whole once the status goes.
- `Quiet` (new): the small "Qual carta sai?" status, which no other story here would show.
- `fits` waits two animation frames after `fonts.ready`, so every width story reads the second measurement. `givesWay` finds the Desfazer label (`findByRole`) before it calls `fits`.
- The `cardOpen` sample drops Jogar's Enter chip, its `shortcut` and the outdated comment.

**The paused line.** Each of these checks that the buttons are exactly "Continuar" with Espaço, Desfazer and the menu, and that Continuar comes right after "Jogo pausado":

- `Screens/Single` `TurnPaused`: no Cut In offer. A click resumes and leaves no button focused, then Space resumes too.
- `CutIn` `Paused`: with an offer, its tab still grey and 4 still sending nothing.
- `Paused` in position, Banned Letter, target and Card Steal. Reaction's `Paused` and `PausedPick` already check the buttons, so they only gain the position check.
- `IncomingCard` `PausedByHost`: no Recusar button instead of a disabled one. Esc still sends nothing, and Space and Continuar resume.

**Changed or removed:**

- `UndoBesideKeepNewPaused` goes: the crowded line it tested can't happen any more, and `Paused1024` covers the width.
- `CardPlay` `Paused` expected a greyed Cartas in the line. Now there is none. The footer's card still opens, its Jogar is disabled, and the status still reads "O tempo está parado".
- `Undo` `Paused` and `Podium` `PlayAgain` pass unchanged.

## How "Done when" is checked

- **Frames:** screenshots at 1440x900 of `CutIn` `Paused`, position `Paused` and Banned Letter `Paused` against the three frames, comparing the left group and which buttons show.
- **Both ways to resume, card details and `no-letters-1200`:** the stories above.
- **By hand,** in `pnpm dev`: pause and resume a turn with the mouse, then press Enter, which opens the word guess instead of pressing a button.

Finish with the four checks in AGENTS.md.

## Risks

- **Double-click on Continuar.** The line changes under the mouse, and "Chutar a palavra" returns on the left, near where Continuar was. Try it by hand at 1440 and 1024. If it opens the guess, tell the coordinator: Esc closes it, so nothing is lost.
- **`single-guess-line`** edits `TurnControls.tsx` and the `HostControls` stories next. `TurnControls` keeps its own copy of Desfazer for that task to remove.

## Questions, all answered

1. **Do the commands leave the line while paused, Cartas included?** Owner (2026-12-20): yes, they leave the line. The coordinator adds this exception to "Disabled, not hidden" in screens.md.
2. **Does Espaço stay on Continuar, given decision 136?** Yes, from the scope: Key hints in screens.md shows a hint for a key the screen binds, and decision 136 keeps existing keys.
3. **What shows when the host pauses from the menu with a word guess open?** Owner (2026-12-20): a separate task, which shows the paused line and keeps the typed letters.
