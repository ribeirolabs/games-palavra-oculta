# Plan: wire-card-letter

## Goal

After Banned Letter is played, the host picks the letter to ban by clicking or typing it on the alphabet. On the single screen that is the footer; in split mode it is the admin's center, while the TV says who is banning. The ban goes in and the turn passes. From then on the letter is dark with the prohibition sign and can't be called. Cancelar (Esc) takes the card back.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), Banned Letter: "Choose a letter nobody has called yet. No other player can call it until your next turn would start, or until the round ends."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): Banned Letter is played at the end of the turn.
- [technical.md, Footer on the TV](../scope/technical.md): "A banned letter is dark with a prohibition sign … A letter removed by a card … can't be called or banned."
- [screens.md](../scope/screens.md):
  - Single-screen layout: the footer alphabet is clickable.
  - Admin layout: the center shows only what is valid now.
  - Admin keyboard: letters can be typed.
  - Corrections during a game: the host can fix mistakes in both setups. This is what Cancelar rests on.
- Owner decisions in [owner-decisions.md](owner-decisions.md):
  - 6: round info values at 44 px.
  - 12: the card text "até quando seria a sua próxima vez".
  - 19: a removed letter can't be banned.
  - 41: the turn timer runs while a choice is made.
  - 46: the ban lifts when the banner's seat comes round, out or not.
- Design: no frame shows the letter choice.
  - The single screen reuses the footer alphabet of `single-screen`.
  - The admin reuses the head of "Escolhendo o alvo de um ataque" in `host-panel`, with the admin alphabet in place of the players.
  - Cancelar = undo, as [ui-target-picker.md](ui-target-picker.md) already settled and [wire-card-position.md](../../../wire-card-position/docs/plans/wire-card-position.md) does.

## Files owned

The roadmap lists three files:

- `src/screens/single/moments/bannedLetter.tsx`
- `src/screens/admin/moments/bannedLetter.tsx`
- `src/screens/tv/moments/bannedLetter.tsx`

Under the tests-and-stories and translations rules, the task also owns:

- `bannedLetter.stories.tsx` next to each. The three screens' globs leave `*.stories.tsx` out.
- `src/i18n/pt-BR/wire-card-letter.ts`.

## Not included

- **The step can't be reached in `pnpm dev` yet, in either mode.** Until `wire-after-miss` merges, the pause after a miss can only be declined. That is true on the single screen and in the admin, which has no after-miss moment at all. `wire-after-miss` depends on this task, and the live check in both modes comes with it. Here the stories start from a sample state at the step, as the roadmap's Done when says.
- **No Jogar on the admin turn screen for cards that need a choice.** That is a separate roadmap row. It doesn't overlap this task: Banned Letter has timing `afterMiss`, so it is played from the pause after a miss, never from the turn's Jogar.
- **No Desfazer button.** Cancelar dispatches `undo`. The labelled Desfazer belongs to `wire-undo`.
- **No engine change.** `chooseLetter` in `src/engine/actions/chooseCard.ts` and `play` in `src/engine/cards/banned-letter.ts` already refuse a letter that is called, removed or banned, and keep the choice open. The view already marks a letter `banned`.
- **No new component and no change to `Alphabet`.** See the screen-reader label in Decisions.
- **No animation.** There is no ban event (card-banned-letter).
- **No card details for the played card.** It has left the hand, and `CardDetails` has no kind for it.

## How each view shows the step

All three files default-export a `Moment` that returns `null` unless `view.phase.kind === "choosingLetter"`. Shared pieces:

- The banner is `phase.play.player`. Their name comes from `view.players`.
- A letter can be chosen when `view.letters[letter] === "unused"`. That is exactly what `free` in the card accepts.
- `locked` is `view.pauseReasons.some((r) => heldByHost.includes(r))` (`src/engine/reduce.ts`), as in the turn moments.
- `cancel = () => dispatch({ type: "undo" })` is offered only while `view.lastActionType === "playCard"`. `useGame` catches it, and `restore()` in `src/storage/history.ts` brings back the state from before `playCard`: Banned Letter is back in the hand, and the pause after the miss returns with its countdown and the time it had left. Pause, menu and card details aren't history steps, so the play is always the last step while the choice is open.

| View   | Shows                                                                                                                                                                                                                                        | Input                                                              |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Single | `SingleStage` as in the turn, with the turn timer still running on the banner's panel and `onLetter` set. The control line has the status, Cancelar and the menu button.                                                                     | Click an unused letter in the footer or type it. Esc cancels.      |
| Admin  | Inside `AdminCenter`: a head with the turn timer ring, "Proibir qual letra?", two lines under it, and Cancelar on the right. Below the head, the Banned Letter card with "Carta de {name}", and `Alphabet size="admin"` with `onLetter` set. | Click an unused letter or type it. Esc cancels.                    |
| TV     | A caption, "{name} vai proibir uma letra", in the gap between the player row and the word.                                                                                                                                                   | None. The TV stage's footer shows the ban as soon as it is chosen. |

## Steps

### 1. Translations and the single screen

`src/i18n/pt-BR/wire-card-letter.ts` holds the proposed wording (see Decisions):

| Key        | Text                                                         | Used for                                                                                                    |
| ---------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `choosing` | "{name} proíbe uma letra"                                    | The single screen's status                                                                                  |
| `hint`     | "Clique na letra ou digite"                                  | The single screen's detail, and the admin's second line                                                     |
| `title`    | "Proibir qual letra?"                                        | The admin head, like "Bloqueio em quem?"                                                                    |
| `until`    | "Ninguém mais pede a letra até quando seria a vez de {name}" | The admin's first line. Follows decision 12, so it is also right for a blocked or out banner (decision 46). |
| `tv`       | "{name} vai proibir uma letra"                               | The TV caption                                                                                              |

Reused keys:

- Cancelar and Esc: `ui-target-picker.cancel` and `ui-target-picker.keyEsc`.
- "Carta de {name}": `ui-target-picker.cardOf`.
- The card's name: `i18n-cards.banned-letter.name`.

`src/screens/single/moments/bannedLetter.tsx` has an outer `Moment` that checks the phase, and an inner component that holds the hooks (the `turn.tsx` pattern):

- `covered = isCovered(view)` (`src/screens/single/covered.ts`).
- `choose = (letter) => dispatch({ type: "chooseLetter", letter })`.
- `canCancel = view.lastActionType === "playCard"`.
- `useShortcuts`: when neither `covered` nor `locked` holds, one entry per unused letter calls `choose`, and when `canCancel` also holds, `Escape` calls `cancel`.
- It renders `SingleStage` with:
  - `view` and `onCardClick`
  - `inert={covered}`
  - `onLetter={covered || locked ? undefined : choose}`
  - `controls`: a `HostControls` with `status={{ text: choosing, detail: hint }}`, `actions` holding Cancelar when `canCancel` (`keys: [Esc]`, `shortcut: "Escape"`, `disabled: locked`, `onClick: cancel`) and none otherwise, and `onMenu` sending `setPause { reason: "menu", paused: true }`.

Also: `bannedLetter.stories.tsx` for the single screen (see Stories).

Check: `pnpm typecheck && pnpm lint`. The single stories pass in Storybook.

Commit: `feat: choose the banned letter on the single screen`.

### 2. The admin

`src/screens/admin/moments/bannedLetter.tsx` uses the same outer/inner split as step 1:

- The outer `Moment` returns `null` unless the phase is `choosingLetter`. It also returns `null` while `view.cardDetails !== null` or `view.pendingCards.length > 0`, as `turn.tsx` does: another moment takes the center then, and `chooseLetter` refuses.
- The inner component runs every hook (`useNow()`, `useShortcuts`) before it returns anything. The keys unbind when the inner part unmounts.

Inside `AdminCenter`, a `<section aria-label={title}>` is built from the `choice()` slots of `src/components/AdminChoice/variants.ts` (imported only):

- `head`:
  - `CountdownRing timer={view.turnTimer} now={now} size="xs"`, when the timer is set.
  - `title`: `wire-card-letter.title`.
  - Two `subtitle` lines: `until` with the banner's name, then `hint`.
  - On the right, when `canCancel`: a Cancelar button styled like `AdminShop`'s Pular, with `adminTurn({ disabled: locked }).button()` and the key chip `Esc` from `.key()`. It is `disabled` when `locked` and sends `cancel`. This matches `wire-card-position`.
- `body`:
  - On the left, in the `lead` slot: `<Card card={{ faceDown: false, card: "banned-letter", roundsLeft: null }} />` with `leadCaption` "Carta de {name}". It isn't clickable.
  - On the right: `<Alphabet letters={view.letters} size="admin" onLetter={locked ? undefined : choose} />`.

The shortcuts are `useShortcuts(locked ? {} : { ...lettersToChoose, ...(canCancel ? { Escape: cancel } : {}) }, { capture: true })`, so a turn shortcut from `wire-admin-shortcuts` can never take the same key.

Also: `bannedLetter.stories.tsx` for the admin.

Check: `pnpm typecheck && pnpm lint`. The admin stories pass.

Commit: `feat: choose the banned letter in the admin`.

### 3. The TV

`src/screens/tv/moments/bannedLetter.tsx` is a `Moment<PublicView>`. It draws one caption, `wire-card-letter.tv` with the banner's name, placed as `wire-card-position`'s TV caption is:

- Centred in the gap between the player row and the word.
- In the `RoundInfo` text style, at 44 px or more (decision 6), with theme tokens only.
- It covers nothing.
- It doesn't copy offsets from `src/components/Stage/variants.ts`, which `ui-word-wrap` owns. The two TV captions should end up at the same place.
- It has no buttons. The footer already shows the result.

Also: `bannedLetter.stories.tsx` for the TV.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`. All stories of the three files pass.

Commit: `feat: show the banned-letter choice on the TV`.

## State

None. The task uses:

- the `choosingLetter` phase and `chooseLetter`
- `undo`, which `useGame` handles (`storage-undo`)
- `PublicView.letters`, `lastActionType` and `heldByHost`

## Tests

There is no engine change, so there are no engine tests. The rules this task relies on are already tested in `src/engine/cards/banned-letter.test.ts` and `src/engine/actions/chooseCard.test.ts`. The stories' `play` functions check the screens.

## Stories

Each file builds its sample with `makeState`, `makePlayer` and `makeRound` (`src/fixtures/index.ts`):

- Nina's turn on "pão de queijo".
- P, A and O are called, Z is wrong, K is removed (`round.removed`), and Q is banned by Bia.
- The phase is `choosingLetter` with `play: { player: "nina", card: "banned-letter", roundsLeft: null }`, and Banned Letter is no longer in Nina's hand.
- `lastAction` is `{ type: "playCard", player: "nina", card: "banned-letter" }`.
- The turn timer starts at the story's first render (`startTimer`, as in the screens' stories).

"Live" stories render the whole screen and send each action through the real `reduce`, with `Date.now()` and a random seed, as `LiveGame` in `SingleScreen.stories.tsx` does. `dispatch` is wrapped in `fn()`, so `undo` can be checked as a call. Without `useGame`, `undo` changes nothing in a story.

Single (`Screens/Single/BannedLetter`, renders `SingleScreen`):

- **Choosing** (live): P (called), Z (wrong), K (removed) and Q (banned) are not buttons. Clicking "Pedir a letra B" passes the turn to the next player. "B: proibida" then shows as an image, no "Pedir a letra B" button is left, and pressing B changes nothing.
- **Typed** (live): pressing F shows "F: proibida".
- **Cancel**: clicking Cancelar, then pressing Esc, each calls `dispatch` with `{ type: "undo" }`. With `lastAction` set to another type, there is no Cancelar and Esc sends nothing.
- **UnderMenu**: with `pauseReasons: ["menu"]` and a spy for `dispatch`, the stage is inert, and pressing B or Esc sends nothing.
- **EightPlayers** and **LongPhrase** ("quem não tem cão caça com gato").

Admin (`Screens/Admin/BannedLetter`, renders `AdminScreen` in split mode):

- **Choosing** (live): the head reads "Proibir qual letra?". Clicking "Letra B" passes the turn, the next player's turn center shows "B: proibida", and it isn't a button.
- **Typed** (live): pressing F shows "F: proibida".
- **Cancel**: Cancelar and Esc call `dispatch` with `{ type: "undo" }`.
- **Locked**: with `pauseReasons: ["menu"]` and a spy for `dispatch`, no letter is a button, Cancelar is disabled, and pressing B or Esc sends nothing.
- **EightPlayers**.

TV (`Screens/TV/BannedLetter`, renders `TvScreen`):

- **Choosing**: the caption "Nina vai proibir uma letra" shows. A `play` checks that the page has no "queijo", no face-down defense's id or name (the `NoLeak` check in `TvScreen.stories.tsx`), and no buttons.
- **AfterBan**: the same state with `round.banned` holding B by Nina, phase `turn` and the next player to play. There is no caption, and "B: proibida" shows in the footer.
- **LongName**: "Maria Eduarda Albuquerque" bans.

## Risks and questions

- **Rebase first.** `engine-star-word` has merged to `main`. Rebase the branch before implementing. Nothing else in the plan changes.
- **Cancelar is `undo`.** It works because the play is always the last undo step while the choice is open. Once `wire-undo` lands, Ctrl Z does the same thing.
- **The admin's Space.** Nothing is bound to Space here. If `wire-admin-shortcuts` binds it outside the turn, the moment still locks under any reason in `heldByHost`.

## Decisions for the owner

1. **The TV during the choice.** Proposed: a caption, "{name} vai proibir uma letra", in the gap between the player row and the word, in the `RoundInfo` style. This is an invented look. technical.md asks for a design when there is none, so it needs the owner's approval, and design-reviewer has no reference. Options:
   - (a) the caption, as proposed (default)
   - (b) nothing until the ban appears in the footer
   - (c) ask for a frame in the design tool first
2. **Can a player ban a letter someone else already banned?** The scope doesn't say. The engine refuses it today: `free` in `banned-letter.ts` leaves out banned letters, so the letter isn't offered.
   - (a) Refuse, as built. Recommended: one letter, one ban, simple to read.
   - (b) Allow it. The letter then stays banned until the later of the two bans lifts. That needs a small engine task.
3. **Wording.** All of it is proposed and written by AI, so please proofread:
   - "Proibir qual letra?"
   - "Ninguém mais pede a letra até quando seria a vez de {name}"
   - "{name} proíbe uma letra"
   - "Clique na letra ou digite"
   - "{name} vai proibir uma letra"
4. **Screen-reader label.** In the single screen's footer, an unused letter is a button named "Pedir a letra B" (call letter B), even while banning. The fix is a follow-up on `src/components/Alphabet/`, which this task doesn't own: an optional label, read here as "Proibir a letra B". Is it wanted?
