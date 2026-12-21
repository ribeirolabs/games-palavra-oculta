# Plan: ui-value-icons

## Goal

A played Tudo ou nada or Dobro puts its icon to the right of "Palavra vale" and of the host panel's "Vale". A played bet also gets Double's badge, reading "×3". This task has the still states only; [anim-word-value](anim-word-value.md) and [anim-all-or-nothing](anim-all-or-nothing.md) move them.

## Scope

- [screens.md](../scope/screens.md): Word value, All or Nothing closed, Card details. [cards.md](../scope/cards.md): All or Nothing, Double.
- Design: the "Look" lists in `inbox/dev/anim-all-or-nothing.md`, 2026-12-21 00:13 and 00:33, and points 6 and 7 of 00:46. Stills: `all-or-nothing-closed` (case 2), `tv-double-waiting`, `tv-double-waiting-two`, `tv-double-full-hand`, `host-panel-double-*`, `host-panel-responsive-double`.
- [Owner decision](owner-decisions.md) 109: a Cut In guess shows the cutter's value.

## Files owned

Stories beside a file are included.

- `C/ValueIcons/` (new)
- `C/RoundInfo/`, `C/StageView/` (`StageInfo` only), `C/StageFooter/`, `C/DoubleBadge/`, `C/AdminTurn/`
- `S/single/SingleScreen.tsx`, `S/admin/moments/turn.tsx` (the new props only)
- `S/single/moments/betWaiting.stories.tsx`, `S/tv/TvScreen.stories.tsx`
- `src/i18n/pt-BR/ui-value-icons.ts` (new), `src/theme/colors.css` (only if a color is missing)
- `src/fixtures/anim-double.ts` (`stageWorth`)
- `AN/anim-all-or-nothing.*` (deleted)
- `docs/scope/screens.md`

**Depends on:** nothing open.

## Not included

- Any motion. Until anim-word-value's first commit, a played bet lifts at once.
- The line moving left on a narrow stage. `useFit` never makes the stage narrower than 1920 px: a 4:3 window gets a taller one. The longest line with both icons ends 669 px from the center, and the line's own box has 860. Design agrees (00:46).
- An engine change.

## Steps

One commit each, with the checks in AGENTS.md.

### 1. The stage

- **Remove the old "Joga".** Commit eb173f0's scene, path, path test and stories go, because the owner refused that motion. The queue skips an event with no file. `vite.config.ts` keeps its `src/animations` test path.
- **Which icons show** comes from one pure helper in `C/ValueIcons/`, given the public view. It reads `view.effects`, which is already public and in the order played, for the turn player's Doubles and bet. All Doubles are one icon, in the first one's place, with `waitingDouble.times`. The bet takes `closed` from `waitingAllOrNothing`. It returns none during `cutInGuess` and with no turn.
- **`ValueIcons`** draws that list at stage (44 px) or panel (24 px) size, from `CardArt` with the dark shape behind it, gold or, for a closed bet, grey. "×4" uses the digit path drawn in the still. From "×8" the digit is SVG text in the UI font, squeezed to the same width, so any number works.
- **`RoundInfo`** puts the number and the icons in one `inline-block` wrapper (`data-part="worth"`). The number has its own box inside it (`data-part="worth-number"`), with only its text. The wrapper is where the next task sets a CSS variable, `--grow` (1 when nothing sets it), so both children read it: only the number's box scales by it, and the icons hang from the wrapper's right edge times it. So a growing number never touches them. They take no width in the line. The "◆" stays.
- **The bet's badge.** `DoubleBadge` takes the card for its label. `HandSlots` puts "×3" on the bet, in Double's place and sizes. A closed bet keeps it invisible and hidden from screen readers, so the scene that closes it can take it away.
- **Clicks.** An icon is a button exactly when the card in the hand is: `StageInfo` takes the footer's `onCardClick`, so not on the TV and not while a guess is typed. The click area is 64 px, except between two icons, where each stops halfway; the outer sides and the height keep it. Its label is "Dobro valendo: ×2", "Tudo ou nada valendo: ×3" or "Tudo ou nada: vale normal", so it never shares a name with its card.
- **Check:** the stills side by side, then the whole `pnpm test:stories`, since many stories draw these components.

### 2. The host panel

- `AdminTurn` gets the icons as a prop, to the right of "Vale" and 8 px apart. They replace the "×2" on its left. "Letra vale" keeps its "×2".
- The bet's card gets "×3" while open, and no badge with "Vale normal".
- A click opens the card's details, in a 32 px target.
- The Cut In judging panel doesn't change, because the value there is the cutter's.
- `screens.md` gets the text below.
- **Check:** `AdminTurn` and `AdminScreen` stories, then the whole `pnpm test:stories`.

## Scope text to change

In `screens.md`:

- **Word value** gains: "Each played Double or All or Nothing shows its card's icon to the right of the value, on every screen, in the order played, until the word guess or the end of the turn. An All or Nothing that stopped counting keeps its icon, in grey. Several Doubles share one icon, which reads ×4 for two. A click opens the card's details, where the card itself can be clicked. A Cut In guess shows no icons."
- **All or Nothing closed:** the lifted card "has a ×3 badge". Once half or less is hidden, "it loses the badge, drops and greys, and its icon greys".

anim-word-value adds the count-down.

## Stories

- **`ValueIcons`** (new): Double ×2, ×4, ×8 and ×16, the bet open and closed, both in each order, both sizes, clickable and not. One clicks between two icons and gets the nearer card.
- **`RoundInfo`:** each icon, and both with the longest hint and 168.
- **`StageView`:** the bet played before the Double and after it, two Doubles around the bet (one icon, in the first one's place), a Cut In guess with none.
- **`TvScreen`:** the longest line with both icons, not clickable, in a 4:3 window.
- **`BetWaiting`:** the icon opens the bet's details, open and closed. While a guess is typed it does nothing.

**Stories that must change**

- `StageFooter/BetWaiting` expects no badge, and `FivePlacesTwoDoubles` and `DoubleWaitingDimmed` take the first badge on the page. They must look inside the right card.
- `AdminTurn/TwoDoublesWaiting` and `FourPlaces` count three badges: now two. `BetWaiting` expects no "×".
- `BetWaiting/BesideDouble` says that only the Double has a badge.

## Risks and questions

- **Scope against design:** `screens.md` says nothing of a badge or icons, and design's log says the owner's "no badge" pick is replaced. The text above settles it.
- No open questions.
