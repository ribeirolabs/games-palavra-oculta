# Plan: anim-mark-exit

## Goal

When a Curse, Block, Toll or Pressure mark leaves a player, it swells, shrinks away and its space closes, so the name slides back. On the TV and the single screen it waits for the moment the room can see why. In the admin's list it leaves at once.

## Scope

- Design answer `inbox/dev/anim-mark-exit.md` (the spec, read it in full) and `docs/design/animations/index.html`, group "Marcas": `MK`, `mk_maldicao`, `mk_vez`, `mk_tres`.
- [Roadmap `anim-mark-exit`](roadmap/later.md). Timings are exported constants in a `.ts` file (owner decision 101).
- When marks leave: [cards.md](../scope/cards.md) for Curse, Block, Toll and Pressure, as built in `src/engine/cards/`, and [screens.md](../scope/screens.md) "Player leaves": the effects a removed player cast end (`E/actions/playerLeaves.ts`).

## Files owned

New: `src/animations/mark-exit.timing.ts`, `mark-exit.timing.test.ts`, `mark-exit.stories.tsx` and `anim-shop.timing.ts` (with `anim-shop.tsx` reading it).

Changed:

- `src/components/marks.ts`
- `src/components/PlayerPanel/{PlayerPanel.tsx,variants.ts,PlayerPanel.stories.tsx}`
- `src/screens/{tv/TvScreen.tsx,single/SingleScreen.tsx,admin/AdminScreen.tsx}`
- `src/animations/Before.tsx` (an optional `after` prop) and `anim-letter.tsx` (passes it)
- `src/hooks/useBeforeLetter.ts` (export `showsAt` only)
- `src/fixtures/DoubleGame.tsx` (an optional starting state)

## Not included

- No exit in the target list (`TargetPicker`), as the spec says.
- No change to how a mark lands, and no sound.

## Steps

### 1. The timing rule, pure and tested

`mark-exit.timing.ts` exports:

- `MARK_EXIT`: swell 0.16 s to 1.45, shrink 0.24 s to 0.3, close 0.25 s, wait 0.25 s;
- `CURSE_LEAVES_AT = FIRST_TILE_AT + 0.45`;
- `LeavingMark = { card, start: number | null }`, where `start` is in document-timeline ms and `null` means held;
- `nextLeaving(leaving, before, view, now, stage, reduced)`, which returns the entries per player id.

`nextLeaving` does the following:

- It adds each mark that a player still in `view` had in `before` and has lost, starting at `now` plus its delay. That includes a mark ended because the player who cast it left.
- It adds nothing under reduced motion, or when `before.phase` is the podium, so "Play again" replays no marks.
- It drops an entry whose flag is back on.
- It drops held and finished entries once `view.turn` is set again. While the round is over, finished entries stay, so a lifted mark is never drawn again.

The delay of one mark is worked out this way:

- Admin (`stage` false): 0.
- A Curse, when `view.events` has a `letterRevealed` by its player: `CURSE_LEAVES_AT`. This holds even when that letter ends the round.
- Otherwise, when `view.turn` is null: held.
- When a new turn started, even for the same player: the result's show time plus `MARK_EXIT.wait`. When the last shop purchase starts the round, the result is the end of anim-shop's scene (`boughtSeconds`, in a new `anim-shop.timing.ts` that `anim-shop.tsx` also reads). That show time comes from `showsAt` (exported from `useBeforeLetter.ts`, with the same card-lost rule), or 0.
- Otherwise (undo, or a removal outside the turn player): 0.

A new turn means `view.turnTimer.id` is greater than `before`'s, or `before` had none. Every turn start makes a fresh turn timer with the next id (`E/turn.ts` `startTurnFrom`), and an undo restores the older, lower one. Empty `events` can't tell an undo, because a pass has none either. Pressure's time cap also renews the id, but that action lands a mark rather than removing one.

**Check:** `pnpm test:run`.

### 2. The panel draws leaving marks

`PlayerPanel` reads `player.leaving`; its `player` type becomes `PublicPlayer & { leaving?: LeavingMark[] }`. It draws the flagged marks plus the leaving ones, in `marksOf`'s order. An entry always wins over the flag: before `start` it looks normal, then it exits, and once finished it is drawn gone, even if the view still flags it (`Before`'s copy).

Each slot owns the gap after it. Drop the flex gap from `marks` and `title`, give each slot a margin-end of the gap between marks, and give the last slot that isn't closing the gap to the name. At rest the spacing is unchanged.

A leaving slot is `aria-hidden` and sits above its neighbours. A layout effect plays two WAAPI animations with `startTime = start`, so a remounted or copied panel picks up mid-exit. It measures the slot again when its size classes change (a current panel turns small), until its space starts closing:

- the icon swells (`out`), then shrinks and fades (`inn`);
- from 0.4 s, the slot's measured width and margin go to 0 (`io`).

A local timer marks the slot as closing at `start + 0.4 s`, and from then on it no longer counts toward `many`. Only while a slot closes do the marks get a 0.25 s `io` transition on width, height and margin, so the ones that stay grow, and the panel's own resize stays one frame. A held mark is drawn still. Out players keep their grey.

**Check:** the `PlayerPanel` stories below, and the existing mark stories look unchanged at rest.

### 3. The hook, on the view each screen draws

`marks.ts` adds `useMarkExits<V extends PublicView>(view: V, stage): V`. It compares the previous view while rendering, as `useHeldRoundEnd` does, and calls `nextLeaving`. A timer drops each finished entry at `start + 0.65 s` while `view.turn` is set. It puts `leaving` on the affected players and returns `view` itself when there are none, memoized otherwise.

- `TvStage`: `view = useMarkExits(useHeldRoundEnd(live), true)`.
- `SingleScreen`: `drawn` the same way, so every moment gets it through `MomentProps` as it does today.
- `AdminScreen`: `useMarkExits(view, false)`.
- `Animations` keeps the plain view. `AnimationQueue` takes each new object as the next state, so a dropped entry would overwrite the running scene's `before`.
- `Before` gets an optional `after` view, which `anim-letter` passes. On mount it puts `nextLeaving(pending, before, after, document.timeline.currentTime, true, reducedMotion())` on its copy's players, once. `pending` is the drawn view's entries, from a `LeavingContext` the TV and single screen put around `Animations`, so a Curse a first letter lifted still exits in the next letter's copy. That way a Curse lifted by the letter that ends the round exits in the old row, and stays gone.

**Check:** the `Animations/MarkExit` stories.

### 4. Stories

`DoubleGame` takes an optional `start(mode, now)` game. `mark-exit.stories.tsx` builds games with the effects it needs.

**Check:** `pnpm test:stories src/animations/mark-exit.stories.tsx src/components/PlayerPanel src/animations/anim-letter.stories.tsx`, plus all four checks.

## State

No engine change. There is one new UI type, `LeavingMark`, optional on the players the screens draw.

## Tests

In `mark-exit.timing.test.ts`, one per rule (starting state, then result):

- Admin, Toll gone at round end: 0.
- Last shop buy starts the round: Block waits for the scene, plus 0.25 s.
- A pending entry survives a later view during the turn; a finished one goes.
- Cursed player's right letter: 1.45 s.
- Round-ending right letter, player cursed and tolled: Curse 1.45 s, Toll held.
- Spent Pressure at round end: held.
- Wrong letter moves the turn on: Pressure at 1.45 s (1.2 + 0.25).
- The same miss loses the turn player's Double: 1.2 + `DROP` + 0.25 s.
- Pass, no events, new turn: Block at 0.25 s.
- Two players, Ana blocks Bia and misses, so the turn comes back to Ana: Block at 1.45 s.
- Ana under a spent Pressure, Bia out, Ana passes and plays again: Pressure at 0.25 s.
- Wrong guess ends a Double: Pressure at `endedSeconds` + 0.25 s.
- New round's first turn (`before.turn` null): Block at 0.25 s.
- Undo of a Block hit (no events, same turn, lower timer id): 0.
- Bia, who tolled Ana, leaves outside her turn: Ana's Toll at 0.
- Bia leaves on her own turn: Ana's Toll at 0.25 s.
- Before is the podium (Play again): no entry.
- Two Curses, one right letter: no entry.
- Block lands again mid-exit: its entry goes.
- Pressure and Block leaving together: one `start`.
- Round over: a finished Curse entry stays. Next round's first view: it goes, with the held ones.
- Reduced motion: nothing added.

## Stories

- `Components/PlayerPanel`: `MarkLeaving` (TV small, TV current and admin), `MarkLeavingFromThree` (the other two grow) and `MarkLeavingOut` (grey).
- `Animations/MarkExit`, on the real screens:
  - `CurseOnRightLetter`: the mark is still there at 1.2 s and gone by 2.3 s.
  - `CurseOnRightLetterSingle`.
  - `PressureAndBlockOnTurnChange` (`mk_vez`).
  - `CurseEndsRoundTollHeld`: the Curse leaves and the Toll stays.
  - `CurseEndsRoundWithDouble`: the old row's Curse leaves and never comes back.
  - `UndoBlockSingle`: the Block leaves at once across a moment change.
  - `ReducedMotion`.

## Risks and questions

- Moments now get a new `drawn` object when an entry is added or dropped. None of them compares views by identity today (checked: only `useRevealing`, which reads events).
- If the flags and `leaving` arrive a frame apart, `many` could flicker. Check this in `UndoBlockSingle`.
- Open questions for the owner: none.
