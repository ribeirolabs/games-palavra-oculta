# Plan: ui-steal-picker

## Goal

When Card Steal reaches the choosing step, everyone sees whose card is about to be taken: Card Steal on the left and the target's hand on the right. On the single screen and in the admin the host clicks the card to take; a face-down card reads "Virada" and a card the thief already holds reads "Nina já tem", and neither can be clicked. The TV shows the same choice with nothing clickable.

## Scope

- [cards.md](../scope/cards.md), Card Steal: take a face-up card you don't already hold, keeping its rounds left; Hidden defense cards (a face-down card can't be taken, and nobody learns which it is); Hand rules (no two copies of a card).
- [screens.md](../scope/screens.md), Choosing a target: "a split view like the attack countdown, with the attack card on the left and the players listed on the right" (the model for this view).
- [AGENTS.md](../../AGENTS.md): no screen shows which defense a face-down card is.
- Owner decision 24 (the Card Steal played leaves room: no full-hand choice).

## Files owned

From the roadmap: `src/components/StealPicker/`. The task creates `StealPicker.tsx`, `variants.ts`, `StealPicker.stories.tsx` and `src/i18n/pt-BR/ui-steal-picker.ts`. It reuses `TargetPicker`'s `stage` variants (`C/TargetPicker/variants.ts`) and `AttackBand` without changing them.

## Not included

- **No rules.** Which cards can be taken is the `pickable` prop; `wire-card-steal` builds it (face-up, not held by the thief) and `card-steal` refuses the rest.
- **No choosing the target.** The target comes from the play; this view only shows that player's hand.
- **No wiring and no keys:** `wire-card-steal`. Chips are labels with `aria-keyshortcuts`.

## Props

```ts
export interface StealPickerProps {
  /** Who played Card Steal. */
  thief: PlayerId;
  /** Whose hand is shown: the `on` of the `card-steal` effect in `view.effects`. */
  target: PlayerId;
  /** `view.players`: names, and the target's masked hand. */
  players: PublicPlayer[];
  /** Face-up cards the thief can take. Absent on the TV: nothing is clickable or labelled. */
  pickable?: CardId[];
  onPick?: (card: CardId) => void;
  /** Cancelar, as in `TargetPicker`. Absent on the TV. */
  onCancel?: () => void;
  layout?: "stage" | "admin";
  /** Stage only: the word band. */
  tiles?: (string | null)[];
  prizePosition?: number | null;
}
```

`onPick` gets the card id, because `chooseSteal` takes `{ from, card }` and a hand never holds two copies.

## Steps

### 1. Translations, variants and the stage layout

- `src/i18n/pt-BR/ui-steal-picker.ts`: `steals: "rouba"`, `which: "Qual carta de {name}?"`, `take: "Pegar {card}"` (button label), `faceDown: "Virada"`, `held: "{name} já tem"`, `nothing: "{name} não tem carta para roubar"`, `region: "Escolha da carta roubada"`. Cancelar, Esc and "Carta de {name}" reuse `ui-target-picker`.
- `variants.ts`: `steal = tv({ slots: { hand, slot, chip, label }, variants: { pickable, dim } })` for the right side only; the backdrop halves, diagonal, headline, tilted card and caption come from `TargetPicker`'s `stage()`.
- `StealPicker.tsx`, `layout="stage"` (a 1920×1080 block for `Stage`'s overlay):
  - The `tv-attack` split: "{thief} rouba" and "Qual carta de {target}?" as headlines, Card Steal tilted on the left with its `short`, `AttackBand` with the word at the bottom, Cancelar in the band when `onCancel`.
  - The right: the target's cards side by side (up to `config.handSize`) at the defense-countdown zoom. A card in `pickable` is a button labelled `take`, with a chip numbered in hand order among the pickable ones. With `pickable` given, a face-down card is dimmed with `faceDown` and a face-up card not in `pickable` is dimmed with `held` and the thief's name. Without `pickable`, every card is drawn plain.
  - With `pickable` empty: `nothing` instead of chips.
- Check: `pnpm typecheck && pnpm lint`.

### 2. The admin layout

`layout="admin"`, for `AdminCenter`, after `TargetPicker`'s admin layout: Cancelar on the top right, Card Steal with "Carta de {thief}" on the left, and the target's cards as tiles on the right (card, then the chip or the dimming label under it), shrunk to fit like the target tiles.

- Check: `pnpm typecheck && pnpm lint`.

### 3. Stories

`StealPicker.stories.tsx`, title `Components/StealPicker`, callbacks from `fn()`. Stage stories in a 1920×1080 box over `texture-stone`; admin stories at the center's 1000 px. Players from `publicView(makeState(…))`.

- Check: all four commands; `pnpm storybook` beside `docs/design/screens/tv-attack.html` for the split.

## Stories

- `FaceDownDefense`: Davi holds Block, a face-down defense and X-Ray; Block and X-Ray pickable; the defense "Virada". No defense id in the DOM.
- `AlreadyHeld`: Nina holds X-Ray, so Davi's X-Ray reads "Nina já tem".
- `RareCard`: Toll with 2 rounds left, pickable, its pips shown.
- `EmptyChoice`: only a face-down card and a card Nina holds: "Davi não tem carta para roubar".
- `TvViewOnly`: no `pickable`, `onPick` or `onCancel`: no buttons, chips or labels.
- `Admin`, `AdminAlreadyHeld`, `AdminEmptyChoice`: the same in the admin layout.
- `LongNames`: "Maria Eduarda Albuquerque" as thief and target.
- `Clicks`: a `play` takes Block (`onPick("block")`) and presses Cancelar; the dimmed cards aren't buttons.

## Risks and questions

- **The view has no stealable list.** `HostView.targets` covers players, not cards; `wire-card-steal` builds `pickable` from the hands, or a small engine task adds it to the view.
- **Whose hand.** `choosingSteal` holds only the play. The victim is the `on` of the `card-steal` effect in `view.effects`, which `wire-card-steal` passes as `target`. The component only needs the id.

## Decisions for the owner

- Chosen (review), owner to confirm: the steal choice reuses the `tv-attack` look of the target picker's split, with the target's cards on the right. Why: no design draws it; screens.md describes the target choice that way and Card Steal follows it.
- Assumed: an unavailable card stays visible, dimmed with "Virada" or "Nina já tem". Why: hiding it would show the hand's size wrong, and the label tells the room why it can't be taken without naming the defense.
