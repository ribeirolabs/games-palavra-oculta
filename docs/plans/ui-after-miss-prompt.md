# Plan: ui-after-miss-prompt

## Goal

After a miss by a player who holds Second Chance or Banned Letter, everyone sees the 5-second pause: "Nina errou a letra B, quer usar a Segunda chance?" with the card and its countdown. On the TV and the single screen it covers the stage; in the admin it is the center's choice between using the card and moving on. A player holding both cards sees both in the same pause.

## Scope

- [cards.md](../scope/cards.md) (Hand rules; Second Chance; Banned Letter): played right after a miss, never automatically, a 5-second pause, at zero it waits for the host; both cards are offered in the same pause and the player picks one.
- Design `single-screen` ("Pausa depois de um erro") and `host-panel` ("Pausa depois de um erro").
- [screens.md](../scope/screens.md) (Admin layout): the center shows only the actions valid now.

## Files owned

From the roadmap: `src/components/AfterMissPrompt/`. The task creates:

- `src/components/AfterMissPrompt/AfterMissPrompt.tsx`
- `src/components/AfterMissPrompt/variants.ts`
- `src/components/AfterMissPrompt/AfterMissPrompt.stories.tsx`
- `src/i18n/pt-BR/ui-after-miss-prompt.ts` (the roadmap's per-task translation file)

## Not included

- **No single-screen buttons.** "Usar [1]" and "Não usar [Esc]" are the `HostControls` line, built by `wire-after-miss`.
- **No letter choice.** Banned Letter's letter step is `wire-card-letter`.
- **No rules.** Which cards are offered comes from `phase.cards`; the component never checks whether a miss put the player out.
- **No keyboard.** The admin buttons show their key chips; `wire-admin-shortcuts` or `wire-after-miss` binds them.

## Props

```ts
export type Miss = { kind: "letter"; letter: Letter } | { kind: "guess" };

export interface AfterMissPromptProps {
  /** "stage": over the TV and single screen. "admin": the admin's center. */
  layout: "stage" | "admin";
  playerName: string;
  /** `phase.cards`: Second Chance, Banned Letter or both. */
  cards: CardId[];
  /** The `afterMiss` phase's optional `missed`; without it, "Nina errou". */
  miss?: Miss;
  /** `view.countdown`, the after-miss timer. */
  countdown: PublicTimer;
  now: number;
  /** Admin: `view.turnTimer`, for "45 vez em pausa". */
  turnTimer?: PublicTimer | null;
  /** Admin: the name under "Não usar" ("A vez passa para Davi"). */
  nextPlayerName?: string | null;
  /** Admin only: the choice buttons. */
  onUse?: (card: CardId) => void;
  onDecline?: () => void;
  /** Stage layout on the single screen: open a card's details. */
  onOpenCard?: (card: CardId) => void;
}
```

## Steps

### 1. Translations and variants

- `src/i18n/pt-BR/ui-after-miss-prompt.ts`:
  - `missedLetter: "{name} errou a letra {letter}"`, `missedGuess: "{name} errou o chute"`, `missed: "{name} errou"`.
  - `askOne: "Quer usar a {card}?"`, `askBoth: "Quer usar uma carta?"`.
  - Admin buttons: `use: "Usar {card}"`, `secondChanceDetail: "{name} continua a vez"`, `bannedLetterDetail: "Escolhe uma letra para proibir"`, `decline: "Não usar"`, `declineDetail: "A vez passa para {name}"`, `declineDetailNoName: "A vez passa"`.
  - `turnPaused: "vez em pausa"`, `keyEsc: "Esc"`, `region: "Pausa depois de um erro"`.
- `variants.ts`: `prompt = tv({ slots: { root, veil, row, card, title, ask, options, option, optionLabel, optionDetail, key } })` with `layout: { stage, admin }`. Values from the HTML:
  - Stage (`single-screen.html` line 282): veil `rgba(9,10,10,0.96)` over 1920×1080, a centered row 504 px tall at top 400 with 70 px gaps; the card with a 5 px gold ring (`shadow` or `ring-5 ring-gold-260`), title Frank Ruhl 92/110, ask `font-ui` 42/52.
  - Admin (`host-panel.html` lines 24 and 26): ring xs, title 42/50, ask 20/25, the right-hand "⏸ 45 vez em pausa"; option buttons with the card, a 28/35 bold label, a 20/25 detail and a key chip.
- Check: `pnpm typecheck && pnpm lint`.

### 2. The component

- **Title:** from `miss`: the letter, the guess, or the generic line. **Ask:** `askOne` with the card's name (`t("i18n-cards.<id>.name")`) for one card, `askBoth` for two.
- **Stage layout:** the veil, then the row: the offered cards (`Card` hand size with the zoom from the HTML, ringed in gold; `onClick` when `onOpenCard`), the title and ask, and `CountdownRing size="md"`. No buttons, so the TV stays read-only.
- **Admin layout:** a header row with `CountdownRing size="xs"`, the title and ask, and the turn timer's "vez em pausa" on the right when `turnTimer` is given. Below, one button per offered card ("Usar Segunda chance", detail, chip `1`, then `2` for the second card) and "Não usar" (skip icon from the design, detail, chip `Esc`). Buttons are `<button type="button">` with `aria-keyshortcuts`; the card inside a button is plain, so `onOpenCard` is not used in this layout (see Risks).
- Check: `pnpm typecheck && pnpm lint`.

### 3. Stories

`AfterMissPrompt.stories.tsx`, title `Components/AfterMissPrompt`, `now = 0`. Stage stories render at 1920×1080 over `texture-stone`; admin stories at the center's width in `host-panel` (about 900 px).

- Check: all four commands; `pnpm storybook` beside `single-screen.html` and `host-panel.html`.

## Stories

- **Second Chance, stage:** "Nina errou a letra B", ring at 4 (the single-screen board).
- **Banned Letter, stage:** "Quer usar a Letra proibida?".
- **Both cards, stage:** both cards side by side, "Quer usar uma carta?".
- **Wrong guess, stage:** "Nina errou o chute".
- **No miss given:** "Nina errou".
- **Zero, stage:** ring at 0 in red, nothing else changes.
- **Paused, stage:** ring grey (host pause).
- **Second Chance, admin:** the host-panel board with "Usar Segunda chance / Nina continua a vez [1]" and "Não usar / A vez passa para Davi [Esc]".
- **Banned Letter, admin**, and **Both cards, admin** with chips `1` and `2`.
- **Long name:** "Maria Eduarda Albuquerque errou a letra W" in both layouts.
- **Clicks:** a `play` presses each admin button once and checks `onUse` gets the card id and `onDecline` is called.

## Visual checks

- Stage stories beside the "Pausa depois de um erro" board of `single-screen.html`; admin stories beside the same board of `host-panel.html`.

## Risks and questions

- **The missed letter.** The engine adds an optional `missed` to the `afterMiss` phase; the caller passes it as `miss`. If its shape differs from `Miss`, the caller maps it; the prop stays optional, and without it the title falls back to "Nina errou".
- **Card details inside a button.** A clickable card nested in a button is invalid HTML. In the admin, the whole option is the "use" button and the card is plain; details open from the stage layout only. Acceptable because the host-panel design shows no details click here, and the host can still open the card from the player's panel.
- **Shared admin option.** The admin's big option button also appears in the countdown, the shop and the full-hand discard (`host-panel`). It stays local here; if a roadmap task for the admin's choice centers is added, it can lift this piece.

## Decisions for the owner

- Assumed: with both cards held, one pause shows both, with "Quer usar uma carta?" and one button per card. Why: cards.md says both are offered in the same pause; the design draws only Second Chance.
- Assumed: a wrong guess reads "Nina errou o chute". Why: the design shows only a wrong letter.
- Assumed: the detail under "Usar Letra proibida" is "Escolhe uma letra para proibir". Why: no design for it.
- Assumed: at zero only the ring changes (0, red). Why: cards.md says it waits for the host; no zero board exists.
- Assumed: the stage layout has no buttons, the single screen's are in its control line. Why: the single-screen design puts "Usar" and "Não usar" there, and the TV is read-only.
