# Plan: ui-admin-moments-smaller

## Goal

Every admin moment besides the turn gets the smaller panel's look: a head that stays (ring, title, subtitle, buttons) and a body that scrolls. From 960×600 up, nothing is cut and nothing scrolls sideways. The TV and the single screen don't change.

## Scope

- [screens.md](../scope/screens.md) (Admin layout, Admin keyboard, Key hints, Disabled, not hidden) and [technical.md](../scope/technical.md) (Screen sizes).
- Design: `host-panel-responsive`, `-full`, `-target`, `host-panel-after-miss-locked` and `host-panel-round-end`. Every other moment takes its content from its old `host-panel-*` frame at × 0.72.
- Builds on [ui-admin-smaller](ui-admin-smaller.md) (`AdminMoment`, `NamedText`, `adminButton`, `keyChip`, `expectPage`) and on banned-letter-cleanup (Second Chance is the only card after a miss, and "until" has no name).

## Sizes

Copied from design's note to ui-admin-smaller, which will be deleted:

- **Rule:** the old drawing × 0.72, rounded. Text is 14 px or more, and click targets are 32 px or more.
- **Head:** buttons are 40 px high with 17 px text. Acertou and Errou are 54 px high with 21 px text.
- **Cards:** a lead card is 134×181 with a 23 px name. A card inside an option is 104×141 with a 17 px name.
- **Options and targets:** label 19, detail 14, target score 34.
- **Key hints:** only for keys the scope binds.
- **Names:** in a title, only the name is cut, never the sentence.

## Files owned

These come from [the roadmap](roadmap/wave-6.md). **Add to the block:** `src/fixtures/ui-admin-moments-smaller.ts`, which holds eight players with long names and full hands for the stories.

**Roadmap change:** the block's "Cancelar shows exactly when it does today" gives way to decision 133. Cancelar always shows, and is disabled when it can't undo the play (the coordinator edits the line).

## Not included

- The stage layouts and the `lg`, `md` and `sm` rings stay.
- No new keys or chips: only card details (Esc) and Cut In judging keep theirs.
- `AdminCountdown` and `AdminShop` get sizes but no moment, which is left to wire-reaction and wire-shop.
- The rest of the judging redesign is left to ui-cut-in-judging.

## Before starting

Build only once banned-letter-cleanup is in main and merged into this branch. Then check:

- `AfterMissPrompt` offers only Second Chance, and the "until" line has no name.
- `afterMiss.tsx` uses `locked`.
- `TargetPicker`'s `owner` wraps (fix-long-owner-name).
- Whether `S/admin/moments/podium.tsx` exists.

## Shared pieces (step 1)

- **`CountdownRing` `xs`:**
  - 66 px. Its box comes from `--ring` (default 66 px) instead of an inline width, and its number from `calc(var(--ring) * 0.44)` in `variants.ts`: 29 px at 66, 23 at 52.
  - `AdminMoment` sets 52 px at 700 px high or less, and its ring `zoom` goes.
  - Cut In judging's `[zoom:0.53]` becomes a `--ring`, as below. Fix the "xs 92" comment.
- **`AdminMoment`:**
  - The title is an `h2`. The subtitle is a `p`, left out when null.
  - A `paused` subtitle tone draws it in `iron-440`, beside `late`.
  - `label` makes the root a `section` with that `aria-label`, because stories find regions.
  - `banner` sits above the head, for the shop's round title.
  - `opaque` keeps today's solid background for card details and the waiting card.
- **`AdminMoment/variants.ts`:**
  - `adminButton` gets a `gold` tone, and a `wide` size for the round end: 54 px high, at least 240 px wide, 24 px side padding, 21 px text.
  - `leadCard`: a hand card zoomed to 134×181, or 96×130 under 680 px of center.
  - `optionCard`: 104×141.

## Per moment

Cancelar always shows, disabled when it can't undo the play or while a host hold is on. Under the host's pause, Continuar shows. Rings with the turn timer turn red at 15 s.

- **`position`, `bannedLetter` (`AdminPick`):**
  - `AdminPick` renders `AdminMoment`, with the hint as subtitle (the `paused` tone while paused).
  - Body, as design `.pick`: the lead card with "Carta de Nina" under it, and the children beside it, 28 px apart (16 px under 680).
  - `XRayRules` labels are 14/18 and their text 16/20. The banned-letter alphabet and its "until" line (16/20) sit beside the card.
- **`target`:**
  - `target.tsx` draws the head: the title, and the card's `short` without its period.
  - Under a host hold the tiles are disabled buttons, since the engine refuses the pick.
  - `TargetPicker` admin is only the body: the lead card, then tiles in `repeat(auto-fit, minmax(124px, 1fr))`, 10 px apart. A tile is at least 130 px high, with name 20/24 (`data-cut`) and label 14/18.
  - Its Cancelar, absolute positions and `tilesZoom` go. `onCancel` stays for the stage.
- **`steal`:**
  - The title is "Qual carta de {name}?" through `NamedText`, and the subtitle is Card Steal's `short`.
  - Under the menu or a peek, Cancelar stays, disabled.
  - `StealPicker` admin is only the body: the lead card, then the hand in a wrapping row of 134×181 cards, with two-line reasons at 14/18.
- **`afterMiss`:**
  - `AfterMissPrompt` admin renders `AdminMoment`. The ring is the countdown, the title is "Nina errou a letra C" through `NamedText`, and the question is the subtitle.
  - `TurnPaused` goes into the actions, styled with its own class in `AdminChoice.tsx`, as design's `.held`: pause icon 16 px, 8 px gap, brass. This replaces `choice().aside()`.
  - Body: two options in two columns 16 px apart, each at least 226 px high with 14 px padding. Each has an `optionCard`, a 19/24 label at the bottom, a 14/18 detail and a 52 px `SkipArt`. The empty key-chip space goes.
  - `locked` disables both with decision 35's look, which is design's locked look.
- **`incomingCard`:**
  - `AdminDiscard` renders an opaque `AdminMoment` with no ring, both subtitle lines, and Continuar in its actions.
  - Body: the lead card (name 17, caption 14), a 35 px arrow, then the options, which wrap to two rows instead of shrinking, so card names stay at 14 px or more.
  - `cramped` goes.
  - `AdminCountdown` and `AdminShop` are converted the same way. The shop's title goes in `banner`, Pular is an `adminButton`, and Voltar is 40 px high.
  - `AdminChoice` uses `C/CardDetails/cardName.ts`.
- **`cardDetails`:**
  - An opaque `AdminMoment` with the owner line through `NamedText`.
  - Fechar na TV is a `gold` `adminButton` with `keyChip` Esc.
  - The card is drawn at 228×317, 48 px from the text. Text is 17/23, labels and defense texts 14/18, and the text wraps under the card when narrow.
- **`cutIn` (judging):**
  - No ring on the left. The title is "{name} fura a fila!" through `NamedText`, and the subtitle is `missHint`.
  - Actions: the stopped ring, with `--ring` at 37 px (number 16) or 52 px (see the question), and its two 14 px lines.
  - Body: the lead card with "Carta de {name}", then "chutou a palavra" (22/26) and "Vale N" (24). Acertou and Errou are `adminButton` `lg` (54 px, 21 px), with 14 px key hints under them.
- **`roundEnd`:**
  - No ring. Only a `guessed` end with a known name uses `t("ui-round-end.guessed", { name: "{name}" })` in `NamedText`. Other ends keep `roundEndLines`' title.
  - The subtitle is `last ?? detail`.
  - The body holds the `gold` `wide` button, disabled with decision 35's look when covered.
- **`podium`:** no design exists, and the plan invents none. If wire-podium merges first, ask design for a frame (AGENTS.md, Design questions) before converting it. Otherwise it is wire-podium's.

**Removed:** `AdminCenter`, `adminTurn`, `choice`'s head slots (`root`, `head`, `title`, `subtitle`, `aside`) and `cramped`, and every ring `zoom`. A grep finds no users left.

## Steps

Each step ends with the four checks from AGENTS.md, with every admin, TV and single story passing.

1. **Shared pieces** (`CountdownRing`, `AdminMoment`, the Cut In ring, the fixture). The turn looks the same. Commit: `feat: prepare the admin moment pieces`.
2. **Picks** (`XRayPick`, `TargetPicker`, `StealPicker`, `position`, `bannedLetter`, `target`, `steal`). Commit: `feat: shrink the admin card picks`.
3. **Choices** (`AdminChoice`, `AfterMissPrompt`, `afterMiss`, `incomingCard`). Commit: `feat: shrink the admin choices`.
4. **Card details, Cut In judging, round end**, then remove `AdminCenter` and `adminTurn`. Commit: `feat: shrink the last admin moments`.

## Stories

Every moment's stories file gets `Page1024x768`, `Page1440x900` and `Page960x600`, using the fixture and passing `expectPage`. On top of those:

- **Picks** (`position`, `bannedLetter`, `target`, `steal`):
  - Paused: Continuar, with Cancelar and the picks disabled.
  - Under the menu: everything disabled, nothing dispatched.
  - After another action: Cancelar disabled.
  - Ring red at 15 s and gold at 16 s.
  - Seven target tiles, and a long steal name cut in the title.
- **`afterMiss`:** under a pause, the menu and a peek, both options are disabled and a click dispatches nothing.
- **`incomingCard`:** four options wrapping at 960×600, and paused with Continuar.
- **`cardDetails`:** a rare card with its expiry and a face-down card at 960×600. Esc closes.
- **`cutIn`:** judging with long names, locked, and with Shift + Enter.
- **`roundEnd`:** today's stories still pass, and `LastPlaceTie` runs at all three sizes. A long guesser name ends in "…" with the full name in `title`.

Each admin component (`AdminPick`, every `AdminChoice` export, `AfterMissPrompt`, `TargetPicker`, `StealPicker`, `CardDetails`) gets 640 and 460 px boxes. `CountdownRing` `xs` shows at 66, 52 and 37 px. The stage stories don't change.

## Question for the owner

The stopped turn ring in Cut In judging is either 37 px (old × 0.72, with a 16 px number) or 52 px, as wave-7's ui-cut-in-judging says (with a 23 px number). The plan works either way, since only `--ring` changes. I recommend 37 px, and changing ui-cut-in-judging's block to match.
