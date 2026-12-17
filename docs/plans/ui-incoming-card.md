# Plan: ui-incoming-card

## Goal

When a player earns a card, everyone first sees it big in the middle of the stage, with who got it and why. If their hand is already full, their three cards then rise in their footer slots and every card, the new one included, gets a red mark: "Qual carta sai? Nina já tem três cartas". A face-down defense comes in as its back, so nobody learns which one it is.

## Scope

- [cards.md](../scope/cards.md) (Hand rules): "A player with a full hand who earns a card sees it first, then chooses which of the four to discard. They can give up the new card and keep their hand." Hidden defense cards: dealt face down.
- [getting-cards.md](../scope/getting-cards.md): the sources that can reach a full hand (streak, prize position, last place).
- Design `animations` ("Ganha uma carta", "Ganha com a mão cheia"): the earned card at x 746, y 240 at 2.3× hand size over a 0.82 veil; for a full hand a 0.93 veil, the hand at x 1235, 1436, 1637, y 804 with a mark on each, the new card's mark, and the "Qual carta sai?" text block at left 1129, top 568, 791 wide.
- AGENTS.md: the TV never shows which defense a face-down card is.

## Files owned

From the roadmap: `src/components/IncomingCard/`. The task creates:

- `src/components/IncomingCard/IncomingCard.tsx`
- `src/components/IncomingCard/variants.ts`
- `src/components/IncomingCard/IncomingCard.stories.tsx`
- `src/i18n/pt-BR/ui-incoming-card.ts` (the roadmap's per-task translation file)

## Not included

- **No motion.** The flip, the rise and the discarded card falling away are `anim-earn-card`, which reuses this component's two steps as its frames.
- **No step timing.** The caller decides when "reveal" turns into "choose" (`wire-incoming-card`).
- **No shop discard.** A purchase with a full hand is `ui-shop`'s step 2.
- **No queue.** With several cards waiting, the caller passes the first; no "1 de 2" counter.
- **No admin center.** The admin's version of this choice has no design; see Risks.

## Props

```ts
export interface IncomingCardProps {
  playerName: string;
  /** The earned card; masked by the view when it is a face-down defense. */
  card: PublicCard;
  source: CardSource;
  /** The player's hand, from `view.players`. */
  hand: PublicCard[];
  /** "reveal": the card alone. "choose": the full-hand discard. */
  step: "reveal" | "choose";
  /** Single screen and admin: matches `resolveIncomingCard.discard`. */
  onDiscard?: (discard: number | "new") => void;
  /** Open a card's details: the new card or a hand index. */
  onOpenCard?: (which: number | "new") => void;
}
```

## Steps

### 1. Translations and variants

- `src/i18n/pt-BR/ui-incoming-card.ts`:
  - `earned: "{name} ganhou uma carta"`.
  - Sources: `streak: "Completou a sequência"`, `prize: "Achou a estrela"`, `lastPlace: "Carta do último lugar"`, `other: ""` for the sources that never reach this screen.
  - `ask: "Qual carta sai?"`, `fullHand: "{name} já tem três cartas"`.
  - `discard: "Tirar {card} da mão"`, `refuse: "Recusar a carta nova"`, `region: "Carta nova"`.
  - The face-down line reuses `i18n-cards` `faceDown.nobodyKnows` and `faceDown.reveal`.
- `variants.ts`: `incoming = tv({ slots: { root, veil, newCard, caption, hand, handCard, mark, ask } })` with `step: { reveal, choose }` (veil 0.82 or 0.93, from `ink` or `black`). The mark is the design's red circle with a white cross (`wrong-*` tokens), 52 px, at each card's top-right corner.
- Check: `pnpm typecheck && pnpm lint`.

### 2. The component

`IncomingCard.tsx`, a 1920×1080 block for `Stage`'s `overlay` slot:

- **Reveal:** the veil, the new card (`Card` hand size with `[zoom:2.3]`, `onClick` when `onOpenCard`) at the design's place, and beside it the caption: "Nina ganhou uma carta", the source line, and for a face-down card the two `faceDown` lines.
- **Choose:** the same new card and the veil at 0.93; the hand's cards (`Card` hand size, `[zoom:0.95]`) at the three footer slots; the ask block. Each card gets its mark. With `onDiscard`, each mark is a `<button type="button">` labeled `discard` with the card's name (or `refuse` on the new card) calling `onDiscard(index)` or `onDiscard("new")`; without it the marks are `aria-hidden` decoration, so the TV stays read-only. A face-down hand card is named "Defesa" in its label, never its id.
- Card clicks open details, mark clicks discard: two separate targets, so details never discard by mistake.
- Check: `pnpm typecheck && pnpm lint`.

### 3. Stories

`IncomingCard.stories.tsx`, title `Components/IncomingCard`, at 1920×1080 over `texture-stone`. Hands come from `publicView(makeState(...))`, so face-down cards are masked by the engine.

- Check: all four commands; `pnpm storybook` beside `docs/design/animations/index.html` paused at "Vira" and at "Qual carta sai?".

## Stories

- **Earned card:** Nina gets X-Ray from her streak, step "reveal".
- **Prize card** and **last-place card**: the other two source lines.
- **Rare card coming in:** All or Nothing with 3 rounds left (the pips show).
- **Face-down defense coming in:** last place gives Rui a defense; the defense back and the two "Ninguém sabe" lines.
- **Full hand:** Nina holds Block, X-Ray and a face-down defense and earns Double; step "choose", four marks.
- **Full hand, face-down incoming:** the new card is a defense back in step "choose".
- **Full hand, read-only:** no `onDiscard`; marks are decoration (TV).
- **Long name:** "Maria Eduarda Albuquerque já tem três cartas".
- **Clicks:** a `play` presses the new card's mark and one hand mark and checks `onDiscard("new")` and `onDiscard(1)`; a card click calls `onOpenCard`, not `onDiscard`.

## Visual checks

- Against the reference animation's frames: card size and place, veil darkness, hand positions lining up with the footer slots of `tv-round`, mark size and position, ask block.
- Inspect the face-down stories' DOM: no defense id anywhere.

## Risks and questions

- **Footer alignment.** The hand sits where `StageFooter` (`ui-stage-footer`, same wave) draws its slots. The positions come from the design, not from that component; a mismatch shows when `wire-incoming-card` composes both.
- **Admin has no design.** In split mode the host chooses in the admin, which has no board for this. `wire-incoming-card` would build it inline, or a roadmap task for the admin's choice centers (also needed by the countdown and the shop) covers it.
- **Source text for the starting hand, capture, steal and shop.** They never wait for a full-hand choice (cards.md, getting-cards.md), so they get an empty line; the reveal step for `anim-earn-card` uses only streak, prize and last place.

## Decisions for the owner

- Assumed: the reveal shows "Nina ganhou uma carta" and a source line ("Completou a sequência", "Achou a estrela", "Carta do último lugar"). Why: the animation shows the card with no text; on the TV, a last-place card at round start otherwise has no visible owner.
- Assumed: giving up the new card is the mark on the new card, with no separate "Ficar com a mão" button. Why: the animation marks the new card like the others.
- Assumed: a face-down card coming in shows "Ninguém sabe qual é, nem o dono. Ela se revela quando o dono é atacado." Why: it reuses the approved `i18n-cards` lines and needs no gendered "atacada".
