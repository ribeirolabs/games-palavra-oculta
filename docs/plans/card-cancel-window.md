# Plan: card-cancel-window

## Goal

After a card that opens a pick is played, everyone sees how long it can still be cancelled. On the host panel, a bar empties inside Cancelar, and then the button turns disabled. On the single screen and the TV, a ring pill counts down and then disappears. After that, the pick must be finished. Desfazer is unchanged.

## Scope

- [Roadmap row](roadmap/later.md). **Depends on** `engine-card-play-time`, which provides `view.cancelWindow` and the rule in `cards.md`.
- [later.md, Cancel window](../scope/later.md); [cards.md, Choosing a target](../scope/cards.md); [decisions](owner-decisions.md) 110, 122, 127, 133 and 195–204. Decision 197 puts the window on all three screens.
- Design: `docs/design/screens/card-cancel-window.html`, approved, including its "Quadros de ataque" section. Its essentials are copied here, because the inbox answers are deleted after the merge:
  - **Host panel:** Cancelar keeps its framed button. A 5 px `cream-300` bar at the bottom of the button empties from right to left. When the window closes, the bar fades out (0.2 s) and the button takes the disabled look.
  - **Pill:** a 52 px ring (track `iron-820`, arc `cream-300`, 5 px stroke) with the whole seconds left inside, then "Cancelar" (Share 700, 30 px, `cream-300`).
    - Size and look: 64 px tall, a 2 px `iron-685` border (the theme's closest to `#4a5250`), an `iron-840/60` background and a 32 px radius. These are 1920×1080 stage sizes.
    - Hover, on the single screen: border `cream-300`, background `iron-740`, text `cream-65`.
    - The TV draws the same pill, but it isn't clickable.
  - **Where the pill goes:**
    - X-Ray and Banned Letter: 30 px after "N segundos", on the same line.
    - Target and Card Steal boards: at the right of the word band, in the `cancel` slot of `TargetPicker/variants.ts` (right 60 px, centred on the seconds line). On the single screen it replaces the band's text Cancelar and its Esc chip, and the seconds stay at the left. On the TV, the left of the band stays empty.
  - **Control line:** on the single screen, Cancelar leaves the control line during a pick. Desfazer stays.
  - **Motion:**
    - On close, the pill scales to 0.8 and fades out (0.25 s). The seconds don't move.
    - Card Steal's fresh window brings the pill back with the reverse motion: from 0.8 and opacity 0 to full, in 0.25 s.
    - The ring and the bar drain smoothly. When the turn clock stops, they stop and turn `iron-480`, and the pill can't be clicked.

## Files owned

- `src/components/CancelWindow/{CancelPill.tsx,variants.ts,CancelPill.stories.tsx}` (new)
- `src/components/CountdownRing/CountdownRing.tsx` (the drain becomes a hook) and `AdminMoment/PickActions.tsx`
- `src/components/{XRayPick,LetterPick,TargetPicker,StealPicker}/`: each component and its stories, plus `TargetPicker/variants.ts`
- `src/screens/{admin,single,tv}/moments/{target,position,steal,bannedLetter}.tsx` and their stories
- `src/animations/anim-cancel-play.tsx` (`PickCopy`)
- `src/i18n/pt-BR/card-cancel-window.ts` (new): "{n} segundos para cancelar" and its one-second form
- `docs/scope/screens.md`: one new bullet and one exception

**Overlap:** `ui-bet-waiting` changes other lines of `anim-cancel-play.tsx` and another part of `screens.md`. Whichever task merges second rebases.

## Not included

- No engine changes, and Desfazer and Ctrl/Cmd Z have no limit (decision 196).
- Pressure and Deflect's pick have no window and keep today's Cancelar.
- **On purpose, unlike the design,** the admin's Cancelar has no Esc chip. screens.md's "Admin keyboard" binds Esc only to closing card details, and Cancelar is clicked.
- The copies drawn by `anim-ban-letter` and `anim-card-play` have no pill.

## How it reads the window

- `view.cancelWindow` is open while `msLeft > 0`.
- It is usable while open, running (`endsAt !== null`) and allowed by today's checks (`lastActionType`, `stealChoice().canCancel`, the hold).
- When it is `null` (Pressure, Deflect's pick, older saves), only today's checks apply, with no pill and no bar. `TargetPicker` with `redirect` keeps its old band button, with `onCancel` and `cancelDisabled`.

## Steps

Run the four checks after each step.

1. **Scope and looks.**
   - In `screens.md`, add a "Cancel window" bullet: the bar, the pill, and Esc cancelling on the single-screen pickers only while the window is usable. Under "Disabled, not hidden", add that the pill disappears instead of greying, an exception to decision 133, recorded in decision 204.
   - Turn CountdownRing's drain into an exported `useDrain(ref, ms, paused, frame)`, where `frame(left)` gives the keyframe: `strokeDasharray` for the rings and `transform: scaleX` for the bar.
   - Write `CancelPill({ window, now, onCancel?, enter? })`. It is a button when given `onCancel` and a plain element otherwise. Once closed, it is scaled out, `aria-hidden` and inert, and if it mounts already closed it doesn't animate. `enter` plays the entry motion.
   - `PickActions` takes `window?` and `now?` and draws the bar.
   - Check: the `CancelPill` and `CountdownRing` stories.
2. **Admin.** The four moments pass `onCancel` only while the window is usable, along with the window and `now`, and `AdminPick` passes them on. Check: the admin moment stories.
3. **Single screen.**
   - `TargetPicker` and `StealPicker` take `cancelWindow` and draw the pill in the `cancel` slot.
   - `StagePick` and `LetterPick` take `cancel?: { window; onCancel? }`.
   - The steal pick passes `enter`.
   - Esc and the click act only while the window is usable, and `position` and `bannedLetter` drop their `cancelAction`.
   - `PickCopy` passes the window.
   - Check: the single-screen moment stories and `Animations/CancelPlay`.
4. **TV.** The four moments pass the window and `now` (from `useNow`). The boards show no seconds. Check: the TV moment stories, then the full `pnpm test:stories`.

## Stories

- **Each picker on each screen** gets one story, with the window's state as args (just opened at 5 s, draining at 2 s, closed, paused) and an eight-player option.
- **Single screen:**
  - Esc and the click send `undo` only while the window is usable.
  - The control line has no Cancelar.
  - The hover look.
  - The seconds stay put when the pill closes.
- **Admin:** the bar shows while the window is open. Once it closes, the button is disabled and a click sends nothing.
- **Card Steal:** after a countdown and after a Reverse, the pick opens with a full window and the entry motion.
- **Pressure and Deflect's pick:** no pill, and Cancelar works as today.
- **`CancelPill`:** open, draining, paused, closed, entering, and the TV look.

## Risks

- `useNow` ticks every 250 ms, so a click up to one tick after the close still cancels. Accepted.
- Older stories that expect an enabled Cancelar must check it within 5 s.
