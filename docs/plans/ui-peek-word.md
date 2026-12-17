# Plan: ui-peek-word

## Goal

In single-screen mode the host can check the word without the players seeing it: a dark warning screen asks everyone to look away, and the word shows only while the host holds the button (or Enter), with the letters already on the table set apart from the hidden ones. Letting go hides it again. `wire-peek-word` puts it on screen.

## Scope

- [screens.md](../scope/screens.md) (Seeing the word): "it is in the game menu, behind a warning screen, and shows only while the host holds the button." The single-screen view "never shows anything that would help a player unless the host presses the button."
- [rules.md](../scope/rules.md) (Turns): the turn timer and every countdown pause while the host looks at the word (the `peek` pause reason, set by `engine-host-pause`).
- Design `single-screen`: "Ver a palavra: primeiro o aviso" and "Ver a palavra: só enquanto segura".

## Files owned

From the roadmap: `src/components/PeekWord/`. The task creates:

- `src/components/PeekWord/PeekWord.tsx`
- `src/components/PeekWord/variants.ts`
- `src/components/PeekWord/PeekWord.stories.tsx`

It also needs `src/i18n/pt-BR/ui-peek-word.ts` (its own translation file, per the roadmap's translations rule).

## Not included

- **No pause and no state.** Setting and clearing the `peek` pause reason, and keeping `showing` while held, are `wire-peek-word`'s. The component is controlled.
- **No menu item.** "Ver a palavra" in the Partida menu is `ui-game-menu` (`onPeek`).
- **No reuse of `ui-word`'s tiles.** The design draws small 52×60 tiles here that show hidden letters too, which `WordBoard` never does. They are a few lines in this component.

## Steps

Each step is one commit.

### 1. The component

```ts
export interface PeekWordProps {
  /** `HostView.word`. */
  word: string;
  /** `HostView.tiles`: `null` marks a hidden position. */
  tiles: (string | null)[];
  prizePosition: number | null;
  /** True only while the host holds the button. */
  showing: boolean;
  onHoldChange: (holding: boolean) => void;
  onClose: () => void;
}
```

Layout, from `single-screen.html` (at the notebook's 1440×900, not zoomed):

- Root: `fixed inset-0 z-50 texture-stone`, with a `bg-iron-975/96` scrim, `role="dialog"` and `aria-label` "Ver a palavra". It covers the Stage and the control line.
- Center column, from 190 px down, `flex flex-col items-center gap-2.5`:
  - Title "Só o host olha agora": `font-title` 500, 64 px, `cream-65`.
  - "Todo mundo vira o rosto, inclusive da TV": 28 px, `cream-300`.
  - A 64 px tall middle row: the hint "A palavra só aparece enquanto você segura" (22 px, `brass-305`) when `showing` is false, the tiles when it is true. **The word is rendered only when `showing` is true**, so it is never in the DOM behind the warning.
  - One hold button, 430×78 px, `rounded-[10px]`, 28 px bold, icon 31 px and an "Enter" key badge (16 px, `border border-current rounded-[5px] px-[7px] opacity-80`):
    - not showing: "Segure para ver", gold (`border-2 border-gold-175`, `bg-linear-to-b from-gold-260 to-gold-465`, `shadow-drop-3`, `text-wood-900`), eye icon.
    - showing: "Solte para esconder", iron (`border-2 border-iron-570`, `bg-linear-to-b from-iron-740 to-iron-840`, `shadow-field-soft`, `text-cream-100`), crossed eye icon.
    - It stays **the same element** in both looks, so it keeps the pointer capture and the focus.
- Tiles: one per character of `word`, upper-cased with `toLocaleUpperCase("pt-BR")` (accents kept), 52×60, `rounded-[11px] border-3`, `font-letter` 800, 34 px, `gap-1.5`:
  - on the table (`tiles[i] !== null`): `border-brass-420`, `bg-linear-to-b from-tile-50 from-60% to-tile-200`, text `iron-750`. At `prizePosition`, `from-prize-55 from-55% to-prize-235`, text `prize-700`.
  - hidden: `border-dashed border-brass-535`, `bg-linear-to-b from-iron-685 to-iron-845`, text `iron-200`.
  - Space: a 26 px gap, no tile. Hyphen: the "-" character in `cream-300`, no tile.
  - Each word of a phrase is one `flex` group that doesn't break, and the groups wrap (`flex-wrap justify-center gap-y-2`), so long phrases go to a second line instead of overflowing.
  - Each tile has `aria-label` "{letter}, na mesa" or "{letter}, escondida".
- Bottom line: 90 px, `bg-iron-940 border-t-3 border-iron-750`, `pl-[75px] pr-5`: "O tempo está parado" (24 px, `brass-305`) on the left; on the right, only while not showing, a text button "Fechar" with an "Esc" badge (20 px, `iron-320`).

Holding:

- Pointer: `onPointerDown` → `setPointerCapture` and `onHoldChange(true)`; `onPointerUp`, `onPointerCancel` and `onLostPointerCapture` → `onHoldChange(false)`.
- Keyboard: the hold button has `autoFocus`. `onKeyDown` with Enter or Space (not `repeat`) → `onHoldChange(true)` and `preventDefault` (no click); `onKeyUp` → `onHoldChange(false)`.
- `onBlur` → `onHoldChange(false)`, so switching windows never leaves the word showing.
- Escape on the root (`onKeyDown`) → `onClose()`, only while not showing.

`variants.ts` holds one `tv()` with slots `root`, `title`, `subtitle`, `hint`, `button`, `key`, `tile`, `footer` and variants `showing` (button look) and `tile: revealed | hidden | prize`.

`src/i18n/pt-BR/ui-peek-word.ts`: `{ label: "Ver a palavra", title: "Só o host olha agora", subtitle: "Todo mundo vira o rosto, inclusive da TV", hint: "A palavra só aparece enquanto você segura", hold: "Segure para ver", release: "Solte para esconder", paused: "O tempo está parado", close: "Fechar", enter: "Enter", esc: "Esc", tileShown: "{letter}, na mesa", tileHidden: "{letter}, escondida" }`.

Check: `pnpm typecheck && pnpm lint` pass.

### 2. Stories

`src/components/PeekWord/PeekWord.stories.tsx`, title `Components/PeekWord`, `layout: "fullscreen"`. `onHoldChange` and `onClose` are Storybook `fn()`s. One `Interactive` story keeps `showing` in story state (`useState` in `render`), so holding can be tried by hand.

Check: `pnpm storybook`, compared with the two "Ver a palavra" frames of `single-screen.html`. All four commands pass.

## Stories

- `Warning`: "aeroporto", `showing: false`. The DOM has no letter of the word.
- `Showing`: "aeroporto" with A, O, T revealed and the prize on position 8 (index 7), `showing: true`, as in the design.
- `Interactive`: hold the button or Enter and the word shows; let go or switch window and it hides.
- `LongPhrase`: "pão de queijo com café coado", wrapping to two lines.
- `Hyphen`: "bem-te-vi".
- `AllHidden`: start of a round, every tile dashed.
- `PrizeHidden`: the prize position still hidden (drawn as hidden).

AGENTS hard states: long phrases are covered. Full hand, cursed, blocked, out of the round and eight players don't reach this screen.

## Visual checks

- `Warning` and `Showing` next to the design: title sizes, the gold and iron buttons, the tile colors.
- In `Warning`, search the DOM (browser tools) for the letters: none of the hidden word is there.
- In `Interactive`, the word never stays visible after letting go.

## Risks and questions

- **Never leaks.** The test for the rule "only while held" is manual (no component tests). The plan renders the tiles only when `showing` is true, so a reviewer checks one condition.
- **Enter key.** The hold works with Enter only while the button has focus (`autoFocus`). If `wire-peek-word` opens it in a way that loses focus, it adds its own keydown/keyup listener there; `useShortcuts` only listens to keydown.
- **Esc while showing.** Ignored, so a slip doesn't close mid-look; letting go first then Esc closes.

## Decisions for the owner

- Assumed: the peek shows the whole word, with the letters already on the table in white and the hidden ones in dark dashed tiles, and the prize tile purple only once revealed. Why: the design shows exactly this for "aeroporto"; it doesn't show a hidden prize position, and drawing it as hidden matches how the TV treats it. (confirmed by product-manager)
- Assumed: long phrases wrap by word onto a second line. Why: the design has only a short word, and 52 px tiles fit about 24 characters across a notebook. (confirmed by product-manager)
- Assumed: Esc closes only while the word is hidden, and losing window focus hides the word. Why: the design's "Fechar Esc" appears only on the warning screen, and screens.md says the word shows only while the button is held. (confirmed by product-manager)
