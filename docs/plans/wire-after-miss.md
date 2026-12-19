# Plan: wire-after-miss

## Goal

After a miss by a player holding Second Chance, the host can use it or move on, in single-screen and split mode. The TV shows the pause to the room. Second Chance keeps the turn going; declining passes it.

Done when: after a real miss, the host can use Second Chance or decline, in both modes.

## Scope

- [cards.md](../scope/cards.md), Second Chance: never played automatically, a 5-second pause, and at zero "it waits for the host, who plays the card or moves on".
- Owner decision 117: Second Chance is the only card offered after a miss. Banned Letter is played like the other cards, on the player's own turn before any letter or word guess (cards.md, hand rules). This replaces the Banned Letter part of decision 23.
- [screens.md](../scope/screens.md), single-screen layout and admin layout: the control line and the admin center show only the actions that are valid now.
- Design `single-screen` and `host-panel`, the "Pausa depois de um erro" board.
- Owner decisions 23 (none after a miss that puts the player out) and 36 (no pause after a missed Cut In). The engine already applies both.

## Depends on

The roadmap row's dependencies, including `card-banned-letter-on-turn` (decision 117), which merges first. By then the engine offers only Second Chance in the pause, so `phase.cards` holds just that card.

## Files owned

From the roadmap: `{3}/afterMiss.tsx`:

- `src/screens/single/moments/afterMiss.tsx` (replaces the `single-fallbacks` version)
- `src/screens/admin/moments/afterMiss.tsx` (new)
- `src/screens/tv/moments/afterMiss.tsx` (new)

The roadmap's conventions also give this task:

- `afterMiss.stories.tsx` next to each of the three files ("Tests and stories").
- `src/i18n/pt-BR/wire-after-miss.ts` ("Translations").

## Not included

- **Desfazer and Ctrl+Z during the pause.** `wire-undo` owns them (owner's decision). The design's "Desfazer letra B (Ctrl Z)" entry in this control line comes with that task, which adds `S/single/moments/afterMiss.tsx` to its row and merges after this one.
- **Banned Letter.** No longer an after-miss card. `card-banned-letter-on-turn` makes the engine change, and `wire-card-letter` draws its letter step.
- **No two-card code or stories.** The screens render whatever `phase.cards` holds, by mapping over it, and nothing more.
- **Card details from the admin prompt.** The admin's option buttons hold plain cards (`ui-after-miss-prompt` plan, Risks). The single screen's stage cards still open details.
- **No engine change.**
- **`fallbacks.stories.tsx` stays as it is.** It belongs to `single-fallbacks`. Its after-miss stories still pass against the new single moment (step 1 checks this).

## Steps

### 1. Single screen: Usar and Não usar on the real stage

`src/screens/single/moments/afterMiss.tsx`:

- Draw with `SingleStage` (`src/screens/single/SingleScreen.tsx`) the way `turn.tsx` does, instead of the empty `Stage`: `view`, `onCardClick`, `inert={isCovered(view)}` (`src/screens/single/covered.ts`, which replaces the local `covered` list and adds `peek`), with `overlay` and `controls` as below. No `onLetter`.
- `overlay`: the same `AfterMissPrompt layout="stage"` as today. `onOpenCard(card)` finds the card's hand index the way it does now, then calls `onCardClick?.(phase.player, index)` instead of dispatching by hand.
- `controls`: `HostControls` with, in order:
  - For each card in `phase.cards` (in practice only Second Chance): "Usar" (`t("wire-after-miss.use")`, as in the design), key `i + 1`, `tone: "gold"`, sending `playCard { player: phase.player, card }`.
  - "Não usar" (Esc) → `declineAfterMiss`, as today.
  - `onMenu` as today.
- Shortcuts, with `covered = isCovered(view)` (menu, card details, waiting card, word peek): `useShortcuts(covered ? {} : { [i + 1]: use(card) for each card, Escape: decline }, { capture: true })`.
- `src/i18n/pt-BR/wire-after-miss.ts`: `use: "Usar"`.
- `src/screens/single/moments/afterMiss.stories.tsx`: see Stories.
- Check: `pnpm typecheck && pnpm lint`. The new stories and `Screens/Single/Fallbacks`' after-miss stories pass in `pnpm storybook`. In `pnpm dev`, single mode:
  - After a wrong letter, Usar keeps the turn and the timer resumes.
  - After a wrong typed guess, the pause reads "errou o chute".
  - Não usar passes the turn.

### 2. Admin: the choice in the center

`src/screens/admin/moments/afterMiss.tsx`, a `Moment` shaped like `admin/moments/turn.tsx`:

- **When it shows.** Only when `view.phase.kind === "afterMiss"` and `view.countdown` is set. When `view.cardDetails !== null` or `view.pendingCards.length > 0` it renders nothing and binds no keys, as `turn.tsx` does and as `playCard` and `declineAfterMiss` refuse.
- **Locked.** `locked = view.pauseReasons.some((r) => heldByHost.includes(r))` (`src/engine/reduce.ts`: manual, menu, peek), as in `turn.tsx`. While locked:
  - it binds no keys, so Esc reaches the menu or the peek;
  - the prompt sits in a `<div inert>`, so its buttons can't send actions the engine would refuse anyway.
- **The prompt.** `<AdminCenter>` holds `AfterMissPrompt layout="admin"` with:
  - `playerName`, `cards={phase.cards}`, `miss` (mapped from `phase.missed` as on the single screen);
  - `countdown={view.countdown}`, `now={useNow()}`, `turnTimer={view.turnTimer}`;
  - `nextPlayerName`: the name of `view.nextPlayer`, or `null`;
  - `onUse(card)` → `playCard { player: phase.player, card }`, and `onDecline` → `declineAfterMiss`.
- **Keys** when not locked: `useShortcuts({ [i + 1]: use(card) for each card, Escape: decline }, { capture: true })`, matching the chips the prompt already draws. Capture wins over `useAdminShortcuts`, which `wire-admin-shortcuts` fills in.
- `afterMiss.stories.tsx`: see Stories.
- Check: `pnpm typecheck && pnpm lint`, and the stories. In `pnpm dev`, split mode: after a wrong letter, and after Errou on a guess, the choice shows in the admin center. Usar Segunda chance and key 1 keep the turn. Não usar and Esc pass it.

### 3. TV: the pause for the room

`src/screens/tv/moments/afterMiss.tsx`, a `Moment<PublicView>`:

- With `phase.kind === "afterMiss"` and `view.countdown` set: `AfterMissPrompt layout="stage"` with the name, cards, `miss`, `countdown` and `now`. No `onOpenCard`, so the cards are not buttons. Nothing leaks: `phase.cards` holds only after-miss cards, which are never face down.
- `afterMiss.stories.tsx`: see Stories.
- Check: all four commands (`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`). In `pnpm dev` with the TV tab open, the miss shows the prompt and its ring on the TV, and it disappears when the admin chooses.

## State

None. The moments use what is already there: the `afterMiss` phase (`player`, `cards`, `missed?`), `view.countdown`, the `playCard` and `declineAfterMiss` actions.

## Tests

No new engine tests in this task. The behavior it wires is already covered:

- `src/engine/afterMiss.test.ts`, `afterMiss.edge.test.ts`: when the pause opens, never after a miss that puts the player out or after a Cut In.
- `src/engine/cards/second-chance.test.ts`: `playCard` in the pause keeps the turn and resumes the timer.
- `src/engine/actions/declineAfterMiss.test.ts`: declining passes the turn, before or after zero.

## Stories

Rules for all three files:

- **Full screen.** Each story renders the whole screen with `dispatch: fn()`: `SingleScreen` and `AdminScreen` take `state` and `dispatch`, and `TvScreen` takes only `state`.
- **Fresh state.** The state is built at first render in a wrapper like `Fresh` in `src/screens/admin/AdminScreen.stories.tsx`, with timers started from `Date.now()`. The host screens' `useTicker` would otherwise send `timerExpired` for a clock already past zero.
- **Real misses.** The pause comes from the engine's own offer, through `reduce` on a turn where Nina holds Second Chance:
  - a letter: `callLetter { letter: "B" }`;
  - a guess: `guessWord` with a wrong word on the single screen, `judgeGuess { correct: false }` in the admin.
- **Assertions.** Use `toHaveBeenCalledWith` and `not.toHaveBeenCalledWith` with the expected action. Never call counts, since the ticker may dispatch too.

Single, `Screens/Single/AfterMiss`:

- `SecondChance`: after a wrong letter. A `play` clicks Usar, then presses 1. Each sends `playCard { player: "nina", card: "second-chance" }`.
- `WrongGuess`: after a wrong `guessWord`: "Nina errou o chute". Esc sends `declineAfterMiss`.
- `AtZero`: the countdown at 0 still waits, and Esc sends `declineAfterMiss`.
- `UnderPeek`: with the word peek open over the pause, `covered = isCovered(view)` is true, so the stage is inert and the moment binds no keys. Esc does not send `declineAfterMiss`; one Esc closes only the peek.
- Optional `Live`: a game run through the real `reduce`, like `LiveGame` in `SingleScreen.stories.tsx`, to click through miss → Usar → the turn going on by hand.

Admin, `Screens/Admin/AfterMiss`:

- `SecondChance`: after a wrong letter, with "A vez passa para Davi" and "vez em pausa". A `play` clicks "Usar Segunda chance" and presses Esc. Each sends its action.
- `WrongGuess`: after `judgeGuess { correct: false }`: "Nina errou o chute".
- `UnderDetails`: with card details open, nothing renders, and Esc doesn't send `declineAfterMiss`.
- `Locked`: with the host's pause (`manual`) on, Esc and 1 send neither `declineAfterMiss` nor `playCard`.

TV, `Screens/TV/AfterMiss`:

- `SecondChance`: the prompt over the stage.
- `NoLeak`: the pattern of `NoLeak` in `src/screens/tv/TvScreen.stories.tsx`. Nina holds a face-down Shield and the word is hidden. A `play` checks that `innerHTML` contains neither the hidden word nor any defense id or name.

## Risks

- **Concurrent first TV moment.** Several wave-6 tasks add the first files to `S/tv/moments/`. `TvScreen` already renders every one of them in the overlay, so nothing here needs to coordinate.
- **Duplicate single stories.** `fallbacks.stories.tsx` keeps its after-miss stories (decline only). They still pass, and its owner may drop them later.

## Decisions for the owner

- Assumed: the single screen now draws the real stage under the prompt's veil, instead of the fallback's empty stone. Why: it is the same `SingleStage` every other single moment uses. The veil is 96% opaque, so it barely shows.
