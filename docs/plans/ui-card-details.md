# Plan: ui-card-details

## Goal

When the host opens a card, the whole stage goes dark and a band rises at the bottom: the big card on the left, and on the right whose card it is, its rules in columns and, for a rare card, how many rounds it has left. A face-down defense opens as "a defense": the four defenses it could be, never which one. The admin gets the same information in its center column, with a "Fechar na TV" button.

## Scope

- [screens.md](../scope/screens.md) (Card details): "a band at the bottom of the screen: the large card on the left, and its owner, rules and expiry on the right." "A dark backdrop covers everything else, including the word and all the players". The host closes it from the admin panel, with a button or Esc.
- [cards.md](../scope/cards.md) (Hidden defenses): "clicking a face-down card only explains that it is one of the defense cards." "the admin panel also shows it face down".
- Design `tv-card-details` (the Cut In band, X-Ray "the longest text", the face-down defense), `single-screen` ("Carta aberta, antes de jogar"), `host-panel` ("Carta aberta na TV").
- AGENTS.md: the TV never shows which defense a face-down card is, and neither may the admin panel.

## Files owned

From the roadmap: `src/components/CardDetails/`. The task creates:

- `src/components/CardDetails/CardDetails.tsx`
- `src/components/CardDetails/variants.ts`
- `src/components/CardDetails/CardDetails.stories.tsx`
- `src/i18n/pt-BR/ui-card-details.ts` (owner, expiry and dialog labels; card texts are in `i18n-cards.ts`)

## Not included

- **No opening, closing or pausing.** `openCardDetails`, `closeCardDetails` and the pause are engine actions (engine-card-details); Esc and the button's dispatch are `wire-card-details`.
- **No finding the card.** The caller turns `PublicView.cardDetails` into a `PublicCard` and an owner name (a hand card, a waiting card or the attack card, after engine-choice-types). The component never reads `CardDetails`, so that type can change without touching it.
- **No Jogar button.** On the single screen, "Jogar" and "Fechar" are in the control line (`HostControls`), as in `single-screen`.
- **No admin header.** The ring and "Fura-fila aberta na TV" title above the admin layout are the admin moment's (`wire-card-details`), like every other admin moment header.

## Props

```ts
export interface CardDetailsProps {
  card: PublicCard;
  /** The owner's name: "Carta de Davi". */
  owner: string;
  /** stage (default): the full-stage overlay on TV and single screen. admin: the center column block. */
  layout?: "stage" | "admin";
  /** Admin only: the "Fechar na TV" button. */
  onClose?: () => void;
}
```

## Steps

Each step is one commit and leaves all four checks passing.

### 1. The text block

A `Info` part used by both layouts:

- **Face up.** Owner "Carta de {owner}" in `font-title font-medium text-[46px]/14 text-cream-130`. When `roundsLeft !== null`, on the same line, right-aligned: the hourglass (path from `tv-card-details.html`, `fill-gold-260`, 38 px), "Expira em {n} rodadas" (or "Expira no fim desta rodada" at 1) in `font-ui font-bold text-4xl/11 text-gold-260`, and three 40×16 pips: filled `rounded-[5px] bg-linear-to-b from-gold-260 to-gold-510 ring-2 ring-rare-ring-edge`, empty `bg-iron-910 shadow-socket`, `role="img"` "2 de 3 rodadas restantes" (total from `config.rareExpiryRounds`).
- Rule columns: the card's non-empty texts among `when`, `effect`, `ifMiss`, `points`, `limits` (`i18n-cards.<id>.*`), in that order, each `flex-1 min-w-0 border-l-3 border-brass-470 pl-[22px]`, title `section.*` in `text-[34px]/[42px] font-bold text-brass-300`, text `mt-1.5 text-[34px]/[42px] text-cream-65`. No card has more than three.
- **Face down.** Owner on the left and "Defesa virada para baixo" (`faceDown.title`) on the right; "É uma destas quatro." in bold `text-gold-260` followed by "Ninguém sabe qual é, nem o dono."; then the four defenses from `defenses` (`src/engine/deck.ts`) in four columns, each `CardArt` 30 px, the name in bold and its `effect` text; and "Ela se revela quando o dono é atacado." under them. All from `i18n-cards.faceDown.*`. Nothing depends on which defense the card is: `PublicCard` has no id when face down.

Check: `pnpm typecheck && pnpm lint` pass.

### 2. Stage layout

`layout: "stage"` fills the Stage's `overlay` slot (1920×1080), values from `tv-card-details.html` line 47:

- Backdrop: `absolute inset-0 bg-iron-975/96`.
- Band: `role="dialog"` "Detalhes da carta", `absolute inset-x-0 bottom-0 h-[404px] border-t-8 border-brass-420 shadow-floor`, `texture-wood` with `[--wood-y:30%] [--wood-stop:85%]` (the design's `ellipse at 50% 30%`, 85%).
- Text block: `absolute left-[684px] right-[100px] inset-y-0 py-3.5 pb-5 flex flex-col justify-center gap-[22px]`.
- Card: `absolute left-[100px] top-[296px]`, `<Card card={...} size="detail" className="[zoom:1.5]" />`, so it rises above the band. A face-up rare card is passed with `roundsLeft: null`, so its pips show once, in the band, not also on the card's edge.

Check: `pnpm typecheck && pnpm lint` pass.

### 3. Admin layout

`layout: "admin"`, values from the "Carta aberta na TV" frame of `host-panel.html` (read the HTML; the jpg is only a guide):

- No backdrop. A row: the card at detail size (`[zoom:.45]` or the design's value) on the left, the text block on the right at the admin's small sizes (owner and expiry in one line, the sections stacked as label and text, `text-sm`).
- `onClose` given: a gold button "Fechar na TV" with an "Esc" key chip, the `HostControls` gold look (copy the classes from `src/components/HostControls/variants.ts`'s `gold` tone, since that file isn't owned here).
- `variants.ts` holds both layouts as a `layout` variant of one `tv()`.

Check: `pnpm typecheck && pnpm lint` pass.

### 4. Stories

`CardDetails.stories.tsx`, title `Components/CardDetails`. Stage stories render inside the `Stage` component's `overlay` slot over a sample stage (placeholder panels and a `WordBoard`), so the backdrop is checked over real content.

Check: `pnpm storybook` next to the design. All four commands pass: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Stories

- `Attack`: Block, "Carta de Nina", two columns.
- `RareWithRoundsLeft`: Cut In with 2 rounds left, as in `tv-card-details`.
- `LastRound`: All or Nothing with 1 round left ("Expira no fim desta rodada").
- `LongestText`: X-Ray (three long columns).
- `LineBreak`: Second Chance (its short text has a line break).
- `FaceDownDefense`: a face-down card, "Carta de Davi", with the four defenses.
- `LongOwnerName`: "Carta de Maria Eduarda Albuquerque" next to the expiry line, which must not wrap.
- `AdminAttack`, `AdminRare`, `AdminFaceDown`: the admin layout, with `onClose` (Storybook action).

## Visual checks

- `RareWithRoundsLeft` next to `docs/design/screens/tv-card-details.html` at 1920×1080: the band height, the card at 1.5 rising above it, the pips.
- `FaceDownDefense` next to the "Defesa virada para baixo" frame; its DOM has no defense id other than the four listed for everyone (inspect it).
- `AdminRare` next to "Carta aberta na TV" in `host-panel.html`.

## Risks and questions

- **A long owner name with the expiry line.** Both are `whitespace-nowrap` in the design; the owner gets `truncate` so the expiry always shows.
- **Column count.** Every card has two or three non-empty sections today. A fourth, if one is added to `i18n-cards.ts`, would squeeze the columns at 34 px; the X-Ray story is the widest check.
- **Admin button look.** Copying the gold button classes duplicates a few lines of `HostControls`; a later cleanup can share them.

## Decisions for the owner

- Assumed: a rare card's rounds left show once, in the band, and not also as pips on the big card. Why: the design draws them only in the band; showing both would repeat the same count side by side.
- Assumed: one round left reads "Expira no fim desta rodada", two or more "Expira em N rodadas". Why: the card is removed at the end of the round where its count reaches zero, and "Expira em 1 rodada" can be read as "next round".
- Assumed: the face-down explanation lists the four defenses with their effect texts. Why: that is what `tv-card-details` draws, and it is the same for every face-down card, so it leaks nothing.
- Assumed: the admin layout is part of this task, without the moment header. Why: screens.md has the host open and close the card in the admin panel, `host-panel` draws it there, and no other task draws it.
