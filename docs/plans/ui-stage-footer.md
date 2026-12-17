# Plan: ui-stage-footer

## Goal

The bottom of the TV and the single screen: all 26 letters on the left, a gold diagonal, and the current player's three card slots on the right on a wood background. Called letters show green or red, a banned letter shows its prohibition sign, a face-down defense shows only its back and a rare card its rounds left. On the single screen the letters and cards are clickable.

## Scope

- [technical.md](../scope/technical.md) (Footer on the TV): "a straight diagonal line separates the alphabet on the left from the current player's three card slots on the right. All 26 letters are always visible ... A banned letter is dark with a prohibition sign, and rare cards show the rounds they have left. A letter removed by a card looks like a wrong letter and can't be called or banned."
- [screens.md](../scope/screens.md) (Single-screen layout): "The alphabet in the footer is clickable". Card details: "Clicking any card opens a modal".
- [cards.md](../scope/cards.md): hands hold up to 3 cards; defenses stay face down.
- Design `tv-round` (lines 39 to 50 of the HTML: background, diagonal layers, alphabet, slots) and `single-screen` (clickable alphabet, the faded footer while a guess is typed).

## Files owned

From the roadmap: `src/components/StageFooter/`. The task creates:

- `src/components/StageFooter/StageFooter.tsx`
- `src/components/StageFooter/variants.ts`
- `src/components/StageFooter/StageFooter.stories.tsx`
- `src/i18n/pt-BR/ui-stage-footer.ts` (the slots' labels)

## Not included

- **No letter or card rules.** `Alphabet` (ui-alphabet) already draws every key state and makes only unused keys clickable. The footer passes `onLetter` through. Whether a card can be played is the control line's business (`Cartas 1 2 3` in `HostControls`); clicking a card here only opens its details.
- **No other player's hand.** The slots show the hand the caller passes, normally the current player's.
- **No animation.** A card dropping into a slot is `anim-earn-card`.

## Props

```ts
export interface StageFooterProps {
  letters: Record<Letter, LetterState>;
  /** The current player's hand; up to 3, empty slots stay visible. */
  hand: PublicCard[];
  /** Single screen: unused letters become buttons. */
  onLetter?: (letter: Letter) => void;
  /** Opens a card's details. */
  onCardClick?: (index: number) => void;
  /** Faded while another moment takes the focus, e.g. typing a guess. */
  dimmed?: boolean;
}
```

## Steps

Each step is one commit and leaves all four checks passing.

### 1. Background, diagonal and alphabet

`variants.ts`, `footer = tv({ slots })`, values from `tv-round.html` (footer top is 784 in the canvas, so `top` values below are minus 784):

- Root: `relative size-full border-t-8 border-iron-605 bg-linear-to-b from-iron-805 to-iron-895` (fills the Stage's 296 px `footer` slot).
- The diagonal: four `absolute inset-0` layers, each a `[clip-path:polygon(...)]` from the design, so the line is the same straight edge as `tv-round`:
  - `bg-ink`, `polygon(1188px 0, 1920px 0, 1920px 296px, 1127px 296px)`
  - `bg-gold-335`, the same shifted 5 px right (1193, 1132)
  - `bg-ink`, shifted 11 px (1199, 1138)
  - `bg-linear-to-b from-wood-745 to-wood-875`, shifted 16 px (1204, 1143), with an 8 px `bg-brass-420` band at its top.
- The layers start at the root's outer top (`-top-2`, over the iron border), as in the design.
- Alphabet: `absolute left-[100px] top-10 w-[1000px]`, `<Alphabet letters size="stage" onLetter />`.
- `dimmed: true`: the alphabet and the slots at `opacity-40` (check the value against the "Chute" frame in `single-screen.html`).

Check: `pnpm typecheck && pnpm lint` pass.

### 2. Card slots

- Three wells at `left-[1229px]`, `left-[1430px]`, `left-[1631px]`, `top-[26px]`, 189×252, `rounded-[26px] bg-wood-910 shadow-slot`.
- In each well, at 6,6: `<Card card={hand[i]} size="hand" className="[zoom:.95]" onClick={onCardClick && (() => onCardClick(i))} />`. A missing card leaves the well empty, with `role="img"` and "Vaga vazia" (the design's label in `single-screen`).
- The slots sit in a `role="group"` labeled "Cartas da vez".
- `hand` longer than 3 shows only the first 3 (the hand never holds more; an incoming card waits elsewhere, `ui-incoming-card`).

Check: `pnpm typecheck && pnpm lint` pass.

### 3. Stories

`StageFooter.stories.tsx`, title `Components/StageFooter`, each story in a 1920×296 box (or inside a `Stage` for `InStage`).

Check: `pnpm storybook` next to the design. All four commands pass: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Stories

- `TvRound`: the `tv-round` footer: A, O, T correct; M, N, S wrong; Block, X-Ray and a face-down defense.
- `FullHand`: three face-up cards, one rare with 2 rounds left.
- `EmptyHand`: no cards, three empty wells.
- `OneCard`: one card and two empty wells.
- `FaceDownDefense`: two face-down defenses and one face-up card: the backs show only "Defesa".
- `BannedLetter`: U banned, as in `single-screen`.
- `RemovedLetters`: three letters removed by Remove 3 Letters, drawn as wrong.
- `Clickable`: `onLetter` and `onCardClick` set (Storybook actions), as on the single screen.
- `Dimmed`: `dimmed` with the clickable alphabet, as in the guess frame.
- `InStage`: the footer in the `Stage` component's `footer` slot at 1920×1080, to check the diagonal meets the edges.

## Visual checks

- `TvRound` next to the bottom of `docs/design/screens/tv-round.html`: the diagonal's angle and its gold line, the wells, the cards at 0.95.
- `Clickable` next to the footer in `single-screen.html`.
- The DOM of `FaceDownDefense` has no defense id (inspect it).

## Risks and questions

- **CSS `zoom` on the cards.** The design scales hand cards to 0.95 with `zoom`, as other tasks do. Supported by every current browser.
- **Clip-path values.** They are geometry from the design, so they stay arbitrary values in `variants.ts`; the colors are all tokens.

## Decisions for the owner

- Assumed: clicking a footer card opens its details, on the single screen only; the TV passes no `onCardClick`. Why: screens.md says any card opens the modal, and the TV is read-only.
- Assumed: the footer can be faded with `dimmed`. Why: `single-screen` fades it while a guess is typed, and the screen that shows the guess doesn't own this component.
- Assumed: an empty slot is an empty well. Why: that is how `single-screen` draws an empty slot ("Vaga vazia").
