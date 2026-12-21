# single-undo-everywhere

## Goal

On the single screen, the host sees "Desfazer" in the control line of every choice moment, not only during the turn. The pause after a miss also gets its gold top line.

## Scope

- [screens.md](../scope/screens.md), Undo.
- [Owner decisions](owner-decisions.md):
  - 116: undo in every single-screen choice moment.
  - 94: no button at the round end and the podium, but the keys still undo there.
  - 93: no undo while a card is open.
  - 110 and 122: Cancelar is an undo.
- Design `single-screen` ("Pausa depois de um erro", "Escolhendo o alvo de um ataque"), `single-screen-control-line` and `single-screen-cut-in-typing`.

## What already works

`S/single/moments/undo.tsx` binds `Ctrl Z` and `Cmd Z` in every moment, so this task binds no key. It adds the button, and stories that prove the keys in each moment.

## Files owned

From the [roadmap](roadmap/wave-7.md): `afterMiss.tsx`, `incomingCard.tsx`, `target.tsx`, `position.tsx`, `steal.tsx` and `bannedLetter.tsx` in `src/screens/single/moments/`, with their stories.

**One file the task doesn't own:** `src/screens/single/undoAction.tsx` (new). Without it, the same 20 lines would be copied six times.

## Not included

- `TurnControls.tsx` and `moments/cutIn.tsx` keep their own copies of the action, because other wave 7 tasks edit the turn's line and `cutIn.tsx`. `single-guess-line` can switch them to the new file.
- The reaction (`wire-reaction`) and the shop (`wire-shop`).
- The round end and the podium, which don't change.
- The paused line's new layout (`ui-single-paused`).
- The letter or player in the label ("letra B"). Labels stay as wire-undo built them.

## Where the button goes

- **Pause after a miss:** on the far left, through `lead`, as both design files draw it. "Usar" and "Não usar" stay on the right.
- **The other five:** last on the right, right before the menu, running and paused, as in the turn. Design answered this (`docs/design/handoff.md`, `single-screen-control-line`). The target's and the steal's hint stays on the left.
- **Beside Cancelar:** both show, as the design's target frame draws them. Right after the play they do the same thing. After something else, such as a player leaving, Cancelar goes away and Desfazer names that action.
- **Paused by the host:** it stays enabled, because undo works during a pause and keeps the pause.
- **Nothing to undo:** it is greyed, never hidden.

## Steps

1. **The shared action and the pause after a miss.**
   - `undoAction.tsx` exports `undoAction(view, dispatch)`, which returns a `HostAction` with the same label, short label, keycap, `aria-keyshortcuts`, icon, disabled rule and blur after the click as the one in `TurnControls.tsx`. It exports no component, so the `react-refresh` lint rule should accept it.
   - `afterMiss.tsx` passes it as `lead`, and passes `tone="gold"`.
   - Check: `Screens/Single/AfterMiss` against the design frame.
2. **The incoming card.** `incomingCard.tsx` adds it after "keep the new card", or after the refuse button when that one isn't there. Refuse is greyed during a pause, but Desfazer isn't. Check: `Screens/Single/IncomingCard`.
3. **The target and the steal.** `target.tsx` and `steal.tsx` add it to `actions`: alone while running, after Continuar while paused. Build this step only after the owner approves the place of Desfazer in the target line, which changes an approved frame. Check: `Screens/Single/Target` and `Screens/Single/Steal`.
4. **The X-Ray and Banned Letter picks.** `position.tsx` and `bannedLetter.tsx` add it after Cancelar, and after Continuar in the paused line. Check: `Screens/Single/Position` and `Screens/Single/BannedLetter`.

At the end, open the round-end and podium stories and confirm they show no Desfazer. Then run the four checks from `AGENTS.md`.

## State and tests

The engine doesn't change, so there are no new engine tests. Storage already handles undo.

## Stories

Each of the six files gets an `Undo` story: the button has the expected name and place, and a click, `Ctrl Z` and `Cmd Z` each send one `undo`.

- **AfterMiss:** "Desfazer letra" comes before "Usar". `WrongGuess` reads "Desfazer chute".
- **IncomingCard:**
  - The fixture's `lastAction` is `null`, so the `Undo` story sets `callLetter`. Existing stories show the button greyed; add that check to `Refuse`.
  - The turn under the choice draws its own inert Desfazer, so the plays skip buttons inside `[inert]`, as `PausedByHost` does for Continuar.
  - `PausedByHost`, with a `lastAction`: Desfazer is enabled while refuse is disabled.
  - At 1024 px with "Guardar a carta nova" showing, running and paused: design didn't draw these, so check that nothing is cut.
  - `AtRoundEnd`, with `callLetter` as the `lastAction`, as in the real flow (the streak's card arrives before "Próxima rodada"): "Desfazer letra" shows, because the choice is open over the results. Decision 94 hides the button only on the results themselves.
- **Target:**
  - "Desfazer Bloqueio".
  - `Paused`: enabled, with no Cancelar. After a click on it, Space resumes and sends no second `undo`.
  - `NoCancelAfterOtherAction`: "Desfazer saída de jogador" is enabled.
- **Steal:**
  - `Take`: "Desfazer Roubo de carta".
  - `LetThrough`: "Desfazer deixar passar".
  - `Paused`: enabled.
  - `FaceDown`: its check that nothing names the Shield still passes.
- **Position:**
  - "Desfazer Raio-X", after Cancelar.
  - `Paused`: enabled.
  - A 1024 px story with the star's hint, the longest text: the label shortens to "Desfazer" first, then the text truncates, and the menu stays visible.
- **BannedLetter:**
  - "Desfazer Letra proibida", after Cancelar.
  - `Ctrl Z` and `Cmd Z` send `undo` and never ban the letter Z.
  - `Paused`: enabled.

## Risks and questions

**For the owner:**

1. Approve Desfazer as the last command on the right in the target line. The approved frame had it on the far left; design redrew it.

**For the coordinator:**

2. Add `S/single/undoAction.tsx` to this task's files, and to `single-guess-line`'s, whose "four files" with the icon become five.
3. The roadmap and decision 116 say undo "doesn't work" at the round end and the podium. Decision 94 and the scope ("across round ends") say the keys do work there, and the story `ShortcutAtTheRoundEnd` checks it. This plan keeps the keys and shows no button. Only the wording needs fixing.
4. `ui-single-paused`: its frames now draw Desfazer last, so nothing to change there.
