# Plan: wire-card-letter

## Goal

After Banned Letter is played, the stage goes dark the way it does for the X-Ray pick. The card and "Nina usa Letra proibida · Qual letra?" sit at the top with the running timer, and the word and the footer alphabet stay lit. On the single screen the host clicks or types a free letter. In split mode the host clicks it in the admin, and the TV shows the same stage with no pick styling. The ban goes in and the turn passes, and from then on the letter is dark with the prohibition sign. Cancelar takes the card back.

## Scope

- Roadmap row `wire-card-letter`. Its Done when: "From a sample state at the banned-letter step, the chosen letter shows dark with the prohibition sign and can't be called. Under admin-space-pause's rule, its admin moment binds no new keys and draws a chip only for a key it binds."
- [cards.md, Card list](../scope/cards.md#card-list), Banned Letter: "Choose a letter nobody has called yet. No other player can call it until your next turn would start, or until the round ends."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): Banned Letter is played at the end of the turn.
- [technical.md, Footer on the TV](../scope/technical.md): "A banned letter is dark with a prohibition sign … A letter removed by a card … can't be called or banned."
- [screens.md](../scope/screens.md):
  - Single-screen layout: the footer alphabet is clickable.
  - Admin keyboard: "Everything else in the admin panel is clicked." Typed letters and keys for the admin's choice moments, banned letters included, are in [later.md, Admin shortcuts](../scope/later.md) (`wire-admin-shortcuts`).
  - Card details: "Clicking any card opens a modal." Decision 111 makes an exception only for the X-Ray pick. So during this pick the admin opens details from the player rows as it does during the target pick, and the pick gives up the center until they close.
  - Corrections during a game: the host can fix mistakes in both setups. Cancelar relies on this.
- Owner decisions in [owner-decisions.md](owner-decisions.md):
  - 12: the card text "até quando seria a sua próxima vez".
  - 19: a removed letter can't be banned.
  - 41: the turn timer runs while a choice is made.
  - 46: the ban lifts when the banner's seat comes round, out or not.
  - **89:** a card play and its follow-up choice are one undo step. After the ban, one Desfazer goes back to before the play.
  - **97:** "Jogo pausado" is the line for every manual pause on the single screen.
  - **110:** Cancelar on any picker is undo, "card back, time back". The owner confirmed it for Banned Letter.
  - **113:** when the timer reaches 0 during a pick, nothing happens on its own. The host bans, or presses Cancelar and then passes. The turn timer has no follow-up when it expires (`timerExpired.ts`), so the engine already behaves this way.
- `admin-space-pause` (done): the admin moment binds no keys and draws no key chips.
- **Design.** Build each view to match these frames:
  - `tv-banned-letter`
  - `single-screen-banned-letter`
  - `single-screen-banned-letter-paused`
  - `host-panel-banned-letter`

  The values the answer leaves out come from the `*-x-ray-position*` frames. The admin's paused state has no frame. It follows the answer, which describes it as the X-Ray pick's. The answer is in `main/inbox/dev/wire-card-letter.md`. Its motion values are copied under Not included, because the inbox file is deleted after the merge.

- AGENTS.md, "The TV never leaks": the TV moment reads only `PublicView`.

## Roadmap changes needed

The main session has to approve these before implementation starts.

1. **Depends on `ui-x-ray-pick`.** That task builds two pieces this task reuses:
   - The stage pick block: the veil, the card with its ring, the "{name} usa {card}" / question / timer text, and the word lifted above the veil. Today's name in wire-card-position's plan is `XRayStagePick`.
   - The admin pick head: the ring, title, hint, Cancelar and Continuar, with the card and "Carta de {name}" beside a body. Today's name is `XRayAdminPick`.

   `ui-x-ray-pick` is still `todo` and has no plan. Ask its row to build these for any card:
   - the card, the question, the admin title and the hint are props;
   - the admin body beside the card comes in as children;
   - the veil has no `z-index`, so an element after the block in the overlay paints above it.

   The final names are `ui-x-ray-pick`'s call (they may become neutral, not `XRay*`), so this plan refers to them by role.
   - Fallback, if that row stays X-Ray only: this task also owns `C/XRayPick/` after it merges, to add those props.
   - Either way, this task waits for `ui-x-ray-pick`. It doesn't need `wire-card-position`, which only passes props to these pieces.

2. **Files owned: add `C/Alphabet/` and one slot in `C/StageFooter/variants.ts`.**
   - `C/Alphabet/` (`Alphabet.tsx`, `variants.ts`, `Alphabet.stories.tsx`), for the pick look only.
   - `C/StageFooter/variants.ts`, for the new `place` slot only (step 1).
   - `ui-alphabet` and `ui-stage-footer` built these files and are done. No task in wave 6 or 7 owns them.
   - The work stays inside this task: there is no separate `ui-letter-pick` row.
   - Add `ui-stage-footer` to Depends on. `ui-alphabet` is already listed.

## Files owned

The roadmap lists `{3}/bannedLetter.tsx`:

- `src/screens/single/moments/bannedLetter.tsx`
- `src/screens/admin/moments/bannedLetter.tsx`
- `src/screens/tv/moments/bannedLetter.tsx`

Under the rules for stories and translations, the task also owns:

- a `bannedLetter.stories.tsx` next to each moment
- `src/i18n/pt-BR/wire-card-letter.ts`

Roadmap change 2 adds:

- `src/components/Alphabet/` (pick look only)
- `src/components/StageFooter/variants.ts` (`place` only)

## Not included

- **No motion.** There is no ban event (card-banned-letter), so these wait for an animation task. Until then, the letter just turns banned when the backdrop lifts. Design's values, copied from the answer:
  - Played: the card flies from the hand to the top (0.55 s, `out`) while the backdrop comes in. The word and the alphabet stay above it.
  - Picked: the card flies down onto the chosen letter and shrinks to the tile's size (0.45 s, `io`), then is gone. The letter turns banned, and the sign pops in (scale 1.4 → 1, 0.24 s, `back`). Then the backdrop lifts (0.3 s) and the turn passes.
  - Cancelar: the reverse of the play, which is the later row `anim-cancel-play`. Until then Cancelar snaps back.
- **The step can't be reached in `pnpm dev` yet, in either mode.** Until `wire-after-miss` merges, the pause after a miss can only be declined. `wire-after-miss` depends on this task, and the live check in both modes comes with it. Here the stories start from a sample state at the step, as the Done when says.
- **No pausing during the pick in split mode.** Space works only in the turn (admin-space-pause), and the admin binds no keys here. Accepted: Cancelar, then Space in the turn, pauses. The admin shows the paused look only when a manual pause is carried in. That happens when the host pauses on the single screen and switches to split mode from the menu.
- **No typed letters and no keys in the admin.** Those belong to `wire-admin-shortcuts` (later.md). The admin's Cancelar has no Esc and no chip, as in wire-card-position.
- **No Desfazer button here.** It is already in the admin's sidebar (`S/admin/moments/undo.tsx`). It reads "Desfazer · Letra proibida" because `undoDetail` names the card in `phase.play`.
- **No details for the played Banned Letter card.** `CardDetails` has kinds only for a hand card, a pending card and an attack, and Banned Letter has left the hand. Making it clickable needs an engine kind: a follow-up, as for the X-Ray card.
- **No engine change.** `chooseLetter` (`src/engine/actions/chooseCard.ts`) and `play` in `src/engine/cards/banned-letter.ts` already refuse a letter that is called, removed or banned, and keep the choice open. The reducer refuses `chooseLetter` while a `heldByHost` reason is set. The view already marks a letter `banned`.

## How the moments are built

These are the same as wire-card-position's moments, so the two pickers behave alike.

- **Hooks before the guard.** Each moment is a wrapper that returns `null` unless `view.phase.kind === "choosingLetter"`. It then renders an inner component that holds the hooks (the `turn.tsx` pattern).
- **Shared values:**
  - `name`: the banner's name, from `phase.play.player` in `view.players`
  - `paused = view.pauseReasons.includes("manual")`: the paused look and Continuar
  - `held = view.pauseReasons.some((r) => heldByHost.includes(r))` (`src/engine/reduce.ts`): disables picking and Cancelar
  - `covered = isCovered(view)` (`src/screens/single/covered.ts`)
  - `choose = (letter) => dispatch({ type: "chooseLetter", letter })`
  - `banLabel = (letter) => t("wire-card-letter.ban", { letter })`
  - `togglePause = () => dispatch({ type: "setPause", reason: "manual", paused: !paused })`, which blurs a focused button as in `turn.tsx`
- **A letter can be picked** when `view.letters[letter] === "unused"`, which is exactly what `free` in the card accepts. Called, wrong, removed and banned letters are dimmed and not buttons.
- **Cancelar is undo (decision 110), and only right after the play.**
  - `cancel = () => dispatch({ type: "undo" })`.
  - `canCancel = view.lastActionType === "playCard" && !held`. When it's false, Cancelar is hidden on the single screen and disabled in the admin.
  - Undo goes back to before `playCard`: Banned Letter is back in the hand, and the pause after the miss returns with its time. `playerLeaves` and `setScreenMode` are undo steps too, which is why `lastActionType` is checked. `useGame` keeps `lastAction` across `setPause`, so pausing doesn't hide Cancelar.
- **The lit alphabet is a copy in the overlay, placed with the footer's own geometry.**
  - **The problem.** The footer is anchored to the bottom of a canvas whose height varies (`useFit`), and its alphabet sits at `top-8 left-[calc(50%-860px)] w-[1000px]` inside the footer root's 8 px top border. A copy placed by hand on a fixed 1080 px board would drift.
  - **The fix.** `C/StageFooter/variants.ts` gets a `place` slot: the root's box, `relative size-full border-t-8`, with a transparent border and no colours. The root and `place` build it from one shared constant. The copy then sits in `<div className={stage().footer()}><div className={footer().place()}><div className={footer().alphabet()}>…`. These are the same bottom-anchored box and the same offsets as the real alphabet, so the two line up at any canvas height.
  - **The copy's container.** The overlay slot covers the whole canvas (`absolute inset-0`), not a fixed 1080 px board, and the copy comes after the stage pick block, so it paints above the veil.
  - **Why not the other option**, keeping the alphabet in the footer and stopping the veil above it: that needs a veil-height option on `ui-x-ray-pick`'s block, a new scrim variant on `StageFooter` (`dimmed` also fades the keys), and a prop passed through both `SingleScreen.tsx` and `TvScreen.tsx`. That is three more files owned by other tasks, against one slot here.
  - **The cost.** A second, read-only alphabet stays under the veil (see Risks).

## Steps

### 1. The alphabet's pick look and the footer's `place`

Waits on roadmap change 2.

`src/components/Alphabet/Alphabet.tsx` and `variants.ts` get two optional props. Without them, nothing changes.

- `pick?: "open" | "paused"`:
  - `"open"`:
    - Stage: every key sits in its well, buttons too. Today a clickable alphabet has no wells. In the frame the hover lifts the key "out of its sunken slot".
    - Keys that aren't buttons get `brightness-45`.
    - A button's hover: stage `-translate-y-3.5` with a 4 px `gold-260` border; admin `-translate-y-1.5` with a 3 px `gold-260` border. No glow.
  - `"paused"`: every key `grayscale brightness-50`. The caller passes no `onLetter`, so there are no buttons.
- `buttonLabel?: (letter: Letter) => string`: the button's accessible name. It defaults to today's `ui-alphabet.call` / `callAdmin`.

`src/animations/anim-letter.tsx` imports `key` from `variants.ts`. So the pick classes go only in new variants or compound variants that apply under `pick`, and the existing `key` output is unchanged without it. Colors come from the theme (`gold-260` is `#f0d48a`).

`src/components/StageFooter/variants.ts`: add the `place` slot (see How the moments are built). `root` is rebuilt from the same constant, and its classes stay the same.

`Alphabet.stories.tsx` gets `PickStage`, `PickAdmin` (U banned, K removed, A correct, M wrong) and `PickPaused`. A `play` checks that only unused letters are buttons, named by `buttonLabel`. The existing Alphabet, StageFooter and anim-letter stories look as before.

Check: all four commands. The new stories match the alphabets in `single-screen-banned-letter`, `-paused` and `host-panel-banned-letter`.

Commit: `feat: add the alphabet's pick look`.

### 2. Translations and the single screen

`src/i18n/pt-BR/wire-card-letter.ts`, wording from the design answer:

| Key          | Text                                                         | Used for                                             |
| ------------ | ------------------------------------------------------------ | ---------------------------------------------------- |
| `question`   | "Qual letra?"                                                | The stage block, under "{name} usa Letra proibida"   |
| `choose`     | "Escolha uma letra"                                          | The single screen's control line                     |
| `hint`       | "Clique na letra ou digite"                                  | The single screen's detail                           |
| `title`      | "Letra proibida: qual letra?"                                | The admin head, like "Raio-X: qual posição?"         |
| `adminHint`  | "Clique numa letra livre"                                    | The admin head's second line                         |
| `until`      | "Ninguém mais pede a letra até quando seria a vez de {name}" | The line under the admin alphabet (decisions 12, 46) |
| `ban`        | "Proibir a letra {letter}"                                   | A free letter's accessible name, in both views       |
| `gamePaused` | "Jogo pausado"                                               | The single screen's paused line (decision 97)        |

`gamePaused` is the same text as `wire-card-position.gamePaused`. Whichever merges second can point at the other.

Reused strings:

- "usa {card}" and the timer line: from the stage pick block, with `i18n-cards.banned-letter.name`
- Cancelar: `ui-target-picker.cancel`
- Continuar: `ui-host-controls.resume`
- key labels: `ui-host-controls.keyEsc`, `keySpace`

`src/screens/single/moments/bannedLetter.tsx`, inner component:

- `open = !covered && !held` means letters can be picked.
- Keys: `useShortcuts(covered ? {} : { ...(held ? {} : lettersToChoose), ...(canCancel && { Escape: cancel }), Space: togglePause }, { capture: true })`. `lettersToChoose` has one entry per unused letter, each calling `choose`.
- It renders `SingleStage` with:
  - `inert={covered}`, no `onCardClick`, no `onLetter`
  - `word={<></>}`, so the stage's own word slot is empty under the veil, as in wire-card-position
  - `overlay`: the stage pick block, then the alphabet copy placed as described above.
- The stage pick block gets:
  - `card="banned-letter"`, `question`, `name`, `turnTimer={view.turnTimer}`, `now`
  - `word={<WordBoard look="stage" tiles={view.tiles} prizePosition={view.prizePosition} dimmed={paused} />}`. `dimmed` comes from `ui-x-ray-pick`.
- The alphabet copy is `<Alphabet letters={view.letters} pick={paused ? "paused" : "open"} onLetter={open ? choose : undefined} buttonLabel={banLabel} />`.
- Control line while choosing: `HostControls` with `status={{ text: choose, detail: hint }}`. Its actions are the quiet Cancelar (✕ icon, `keys: [Esc]`, `shortcut: "Escape"`) when `canCancel`, plus `onMenu`. This is wire-card-position's line.
- Control line while paused: `status={{ text: gamePaused }}`. Its only action is the gold Continuar (`keys: [Espaço]`, `shortcut: "Space"`), plus `onMenu`.
- The hand in the footer already shows the played card's slot empty. The engine took the card out.

`src/screens/single/moments/bannedLetter.stories.tsx`: the single-screen stories.

Check: all four commands. The stories match `single-screen-banned-letter` and `-paused`.

Commit: `feat: choose the banned letter on the single screen`.

### 3. The admin

`src/screens/admin/moments/bannedLetter.tsx`:

- The outer `Moment` returns `null` unless the phase is `choosingLetter`. It also returns `null` while `view.cardDetails !== null` or `view.pendingCards.length > 0`, as `target.tsx` does, because another moment takes the center then.
- Inside `AdminCenter` it renders the admin pick head with these props:
  - `card="banned-letter"`, `title`, `hint={adminHint}`, `name`, `turnTimer`, `now`
  - `paused={paused}`: the grey ring and Continuar, only for a manual pause, the one `togglePause` can clear
  - `onCancel={canCancel ? cancel : undefined}`, which is disabled under any `held` reason
  - `onResume={togglePause}`
- The head's children, beside the card:
  - `<Alphabet letters={view.letters} size="admin" pick={held ? "paused" : "open"} onLetter={held ? undefined : choose} buttonLabel={banLabel} />`
  - under it, `until` with the name, in `choice().subtitle()`'s style (20 px `brass-305`)
- **No keys and no chips.** The moment calls no `useShortcuts`.
- The top word stays as in a normal turn, and `AdminScreen.tsx` is unchanged.

`src/screens/admin/moments/bannedLetter.stories.tsx`: the admin stories.

Check: all four commands. The stories match `host-panel-banned-letter`.

Commit: `feat: choose the banned letter in the admin`.

### 4. The TV

`src/screens/tv/moments/bannedLetter.tsx` is a `Moment<PublicView>` that returns `null` outside `choosingLetter`. Otherwise it renders the stage pick block and the alphabet copy, as in step 2, with:

- `word={<WordBoard look="stage" tiles={view.tiles} prizePosition={view.prizePosition} />}`
- `<Alphabet letters={view.letters} />`, with no `pick` and no `onLetter`, so it is drawn exactly as on the stage

A pause shows only in the timer line ("· parado").

`src/screens/tv/moments/bannedLetter.stories.tsx`: the TV stories.

Check: all four commands. The stories match `tv-banned-letter`.

Commit: `feat: show the banned-letter choice on the TV`.

## State

There is no new type and no new action. The task uses:

- `choosingLetter { play }` and `chooseLetter`
- `undo` (`useGame`), `setPause` and `timerExpired`
- `lastActionType`, `pauseReasons`, `heldByHost`, `isCovered`
- `PublicView.letters`, `tiles`, `prizePosition`, `turnTimer`

## Tests

There is no engine change, so there are no engine tests and `rules-tester` isn't run. These rules are already tested:

- `src/engine/cards/banned-letter.test.ts`: refusing a called, removed or banned letter; the ban lifting at the banner's seat.
- `src/engine/actions/chooseCard.test.ts`: the choice staying open after a refused letter.
- `src/engine/actions/timerExpired.test.ts`: the turn timer has no follow-up at 0.

The stories' `play` functions check the screens.

## Stories

The sample follows the frames. It is built with `makeState`, `makeRound` and `makePlayer` (`src/fixtures/index.ts`):

- Nina's turn on "aeroporto", with A, O and T called and correct, M, N and S wrong, and U banned by Bia. The star is on T and 38 s are left.
- The players are Bia, Leo, Nina, Davi (next) and Rui (out).
- Nina holds Block and a face-down Defense. Banned Letter has left her hand.
- The phase is `choosingLetter` with `play: { player: "nina", card: "banned-letter" }`, and `lastAction` is `{ type: "playCard", player: "nina", card: "banned-letter" }`.

"Live" stories reduce with `now: Date.now()` and `seed: Math.random()`, and every dispatch also goes to a `fn()` spy, as wire-card-position's stories do. Plain `reduce` overwrites `lastAction` on an accepted `setPause`, so the Cancelar checks never pause first. A refused action, such as `timerExpired` with no follow-up, leaves `lastAction` alone.

Single (`Screens/Single/BannedLetter`, renders `SingleScreen`):

- **Choosing** (`single-screen-banned-letter`), live:
  - A, M, U and the other used letters aren't buttons. U is banned by Bia.
  - The line reads "Escolha uma letra · Clique na letra ou digite · Cancelar Esc".
  - Clicking "Proibir a letra B" passes the turn to Davi. "B: proibida" then shows, there is no B button, and pressing B changes nothing.
- **Typed** (live): pressing F shows "F: proibida".
- **RemovedLetter**: K is in `round.removed` and isn't a button. Pressing K sends nothing.
- **TimeUp** (decision 113, live): the turn timer's `endsAt` is already past.
  - `useTicker` sends `timerExpired`, and the phase stays `choosingLetter` with the timer at 0.
  - Cancelar is still there.
  - Clicking "Proibir a letra B" still bans B and passes the turn.
- **Paused** (`-paused`, `pauseReasons: ["manual"]`):
  - no letter is a button, and the timer line reads "38 segundos · parado"
  - the line reads "Jogo pausado · Continuar Espaço"
  - pressing B sends nothing, and Esc sends nothing
- **SpacePauses** (live): Space pauses, then Space resumes, and Cancelar is still there.
- **Cancel**: clicking Cancelar, then pressing Esc, each call `dispatch` with `{ type: "undo" }`.
- **NoCancelAfterOtherAction**: `lastAction` is `setScreenMode`. There is no Cancelar, and Esc sends nothing.
- **MenuOpen**: with `pauseReasons: ["menu"]`, the stage is inert, and B, Esc and Space send nothing.
- **EightPlayers**.
- **LongPhrase** ("quem não tem cão caça com gato"): the word wraps to two rows above the veil.
- **TallStage**: a viewport taller than 16:9. The overlay alphabet sits exactly over the footer's alphabet; a `play` compares their bounding boxes.

Admin (`Screens/Admin/BannedLetter`, renders `AdminScreen` in split mode):

- **Choosing** (`host-panel-banned-letter`):
  - the head reads "Letra proibida: qual letra?" and "Clique numa letra livre", with a 38 s ring and Cancelar
  - "Carta de Nina" shows under the card, and the line under the alphabet names Nina
  - the sidebar reads "Desfazer · Letra proibida"
  - a `play` checks there is no `[aria-keyshortcuts]` apart from Desfazer's
- **Bans** (live): clicking "Proibir a letra B" passes the turn. Davi's turn center shows "B: proibida", and it isn't a button.
- **NoTyping**: pressing B sends nothing.
- **TimeUp** (decision 113, live): the timer's `endsAt` is already past.
  - The ring shows 0, and the pick stays.
  - Cancelar is enabled.
  - Clicking "Proibir a letra B" still bans B.
- **Paused** (no frame, from the answer): a carried manual pause.
  - The ring is grey, the alphabet is dimmed with no buttons, and Cancelar is disabled.
  - Continuar shows, and clicking it sends `setPause` with `paused: false`.
- **MenuHeld**: `pauseReasons: ["menu"]`. The alphabet has no buttons and Cancelar is disabled, but there is no Continuar, because `togglePause` can't clear the menu.
- **DetailsOpen**: `cardDetails` set to Bia's hand card 0. The pick's center isn't drawn and the details take it (screens.md).
- **Cancel**: Cancelar calls `undo`.
- **NoCancelAfterOtherAction**: `lastAction` is `playerLeaves`, and Cancelar is disabled.
- **EightPlayers**.

TV (`Screens/TV/BannedLetter`, renders `TvScreen`):

- **Choosing** (`tv-banned-letter`):
  - the veil, the card, "Nina usa Letra proibida", "Qual letra?" and the running timer
  - the word and the alphabet drawn as on the stage, with U banned
  - a `play` checks there are no buttons, no hidden letter, and no face-down defense's id or name (the `NoLeak` check in `TvScreen.stories.tsx`)
- **TimeUp** (decision 113): the timer reads 0, and the block stays. The TV never sends `timerExpired`.
- **Paused**: "38 segundos · parado".
- **AfterBan**: the same state with `round.banned` holding B by Nina, phase `turn`, and Davi to play. There is no veil, and "B: proibida" shows in the footer.
- **LongName**: "Maria Eduarda Albuquerque" bans.

## Review

- `code-reviewer`
- `product-manager`
- `design-reviewer`, with the four frames above and `*-x-ray-position*` for the values the answer leaves out

`rules-tester` doesn't run, because `src/engine` doesn't change.

Intended differences from the frames, for `design-reviewer`:

- The admin's Cancelar has no Esc chip (admin-space-pause).
- The hand's empty slot is the last one, not the middle one. See the conflicts below.

## Risks and questions

- **Rebase first.** Rebase on `main` before implementing, so `ui-x-ray-pick` and anything else merged by then is in the branch.
- **Blocked on `ui-x-ray-pick`.** See roadmap change 1. If its plan settles on other names or props, steps 2–4 use those. Nothing else changes.
- **Paint order.** The alphabet copy is lit only if the stage pick block's veil has no `z-index`. This is asked of `ui-x-ray-pick`, and `TallStage` and `Choosing` would show it failing.
- **The alphabet drawn twice.** The real footer alphabet stays under the veil, read-only and with no buttons, so a screen reader can reach both alphabets while the pick is open. The X-Ray TV has the same issue with its word. Accepted for now.
- **No pausing in split mode during the pick.** See Not included. Accepted.
- **Cancelar is `undo`.** It works because the play is always the last undo step while the choice is open (decision 89). Ctrl Z does the same.
- **For `wire-after-miss`, not this task.** Its plan (`wire-after-miss/docs/plans/wire-after-miss.md`, line 57, and around line 76) still describes this step as "{name} proíbe uma letra". The single screen now reads "Escolha uma letra" under the stage block "Nina usa Letra proibida · Qual letra?".

### Conflicts between the design answer and the scope or code

1. **The admin's Esc chip.** The frame draws "Cancelar Esc" in the admin. The roadmap's Done when and admin-space-pause allow no new admin key. The plan follows wire-card-position: Cancelar is clicked and has no chip.
2. **Wells under the free letters.** The answer says free letters "look as they do in a normal turn". The normal single-screen turn has no wells under its buttons, but this frame does, and the hover "rises out of its sunken slot". The plan follows the frame (step 1).
3. **Where the empty slot is.** The frames show Nina's hand as Block, an empty slot, then Defense: the gap is where Banned Letter was. The engine removes a played card from the `hand` array, so the footer draws Block, Defense, then the empty slot. Keeping the gap would need the hand to remember its positions. That is an engine and `StageFooter` change this task doesn't own. Default: as the code draws it. Design or the owner can ask for a follow-up.

## Decisions for the owner

1. **Can a player ban a letter someone else already banned?** The scope doesn't say. The engine refuses it today: `free` in `banned-letter.ts` leaves banned letters out. The frames agree, with U banned by Bia and dimmed.
   - (a) Refuse, as built. Recommended: one letter, one ban, easy to read.
   - (b) Allow it. The letter then stays banned until the later of the two bans lifts, which needs a small engine task.
2. **Proofreading.** Design supplied most of the wording, but AI wrote all of it, so please proofread:
   - "Escolha uma letra"
   - "Clique na letra ou digite"
   - "Letra proibida: qual letra?"
   - "Clique numa letra livre"
   - "Ninguém mais pede a letra até quando seria a vez de {name}"
   - "{name} usa Letra proibida"
   - "Qual letra?"
   - "Proibir a letra {letter}": a free letter's screen-reader name while banning, instead of "Pedir a letra B". It is built in step 1 by default.

   "Jogo pausado" is settled by decision 97.
