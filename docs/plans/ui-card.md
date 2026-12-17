# Plan: ui-card

## Goal

Every card looks as it does in the design: brown attacks, the blue reaction, grey defenses and gold advantages, with the gold frame, rays and ring for rare cards. A face-down defense shows only the defense back, and the shop's common, uncommon and rare backs show their diamonds. Each card comes in three sizes (mini in the player panels, hand in the footer, detail with its short text), can be dimmed, and a rare card shows the rounds it has left.

## Scope

- Design `cards-table` (every card at hand size, the defense back), `tv-round` (mini and hand cards, dimmed cards of a player who is out), `tv-shop` (the four backs), `tv-card-details` (the detail size, the expiry bar).
- [technical.md](../scope/technical.md) (Styling): "a card has a type, a rarity, a size and a face-down state". Footer on the TV: "rare cards show the rounds they have left".
- [cards.md](../scope/cards.md) (Hidden defenses, rarity, hand rules).
- AGENTS.md: the TV never shows which defense a face-down card is.

## Files owned

From the roadmap: `src/components/Card/`. The task creates:

- `src/components/Card/Card.tsx`
- `src/components/Card/variants.ts`
- `src/components/Card/Card.stories.tsx`
- `src/i18n/pt-BR/ui-card.ts` (only the expiry label; card names and texts are in `i18n-cards.ts`).

## Not included

- **No price tag, no shop states.** The −2 tag, "fica com" and the discard cross are `ui-shop` and `ui-incoming-card`.
- **No details band.** Owner, rule columns and the big expiry line are `ui-card-details`. This task only draws the card itself at detail size.
- **No other sizes.** The design scales cards with CSS `zoom` (the shop, the attack screen, `tv-card-details` at 1.5). Callers do the same with a `className` such as `[zoom:1.5]`.
- **No rules.** The card never decides if it can be played. Callers pass `disabled`.

## Props

```ts
type CardFace =
  | PublicCard
  /** A shop option's back; `{ faceDown: true }` alone is the defense back. */
  | { faceDown: true; back: ShopOption };

interface CardProps {
  card: CardFace;
  size?: "mini" | "hand" | "detail";
  disabled?: boolean;
  /** When given, the card is a button (open the card details). */
  onClick?: () => void;
  className?: string;
}
```

`PublicCard` (`src/engine/types.ts`) has no card id when face down, so a face-down defense can't leak through this component.

## Steps

### 1. Look of each card

`variants.ts` exports `card = tv({ slots: { frame, medallion, icon, label, rays, ornament }, variants: { look, rare, size, disabled } })`:

- `look`: `attack`, `reaction`, `defense`, `advantage`, `backDefense`, `backCommon`, `backUncommon`, `backRare`. Frame gradient and icon color from the role tokens (`from-attack-from to-attack-to`, `text-attack-icon`, and so on; `back-*-from/to`, `back-*-mark`).
- `rare: true`: the 5 px gradient border (`rare-frame-from`, `-via`, `-to`, at 165°, as `border-transparent` plus a `border-box` background), the darker gradient (`attack-rare-*`, `advantage-rare-*`; reaction keeps its own), the medallion ring (`shadow-medallion-rare`, `-lg` at detail size), `texture-rays` behind the medallion, `RareFrame` in `text-rare-ornament`, and the label in `text-card-label-rare`.
- `size`, with the design's pixel values:
  - `mini`: 45×76, `border-3 border-brass-305 rounded-lg shadow-card-mini`, icon 34 px, no label, no medallion (`tv-round` panels). Rare: 5 px gradient border.
  - `hand`: 186×252, `border-7 border-card-border outline-3 outline-ink rounded-[22px] shadow-card`, medallion 106×128 at 33,18 (`rounded-[53px] bg-linear-to-b from-black/26 to-black/46 shadow-medallion`), icon 76 px, label `font-ui font-bold` 32/33 `text-card-label` in a 72 px box at top 151, `text-balance` (`cards-table`, `tv-round` footer).
  - `detail`: 360×500, border 9 (rare 12), `rounded-[30px]`, the bigger medallion, the name, the card's `short` text and a footer line with the type and the rarity diamonds (`tv-card-details` lines 47 and 88).
- Backs: `CardHatch` over the frame (`text-defense-hatch opacity-30` for the defense back, `text-back-common-hatch` / `text-back-uncommon-hatch` at `opacity-20`, none on the rare back), and a medallion with `border-3 border-card-border` and `from-back-medallion-from to-back-medallion-to` (defense: `from-defense-medallion-from to-defense-medallion-to`). The rare back adds the rays, the gold border and `RareFrame`.
- `disabled: true`: `opacity-32` and `border-brass-700`, as the out player's cards in `tv-round`.

Check: `pnpm typecheck && pnpm lint` pass.

### 2. Component

`Card.tsx`:

- **Look.** Face up: `defenses.includes(card)` gives `defense`, otherwise `cardType[card]` (both from `src/engine/deck.ts`). Face down: `back ?? "defense"` gives the back look.
- **Rarity.** A module-level map built once from `config.rarity` (`src/engine/config.ts`), so `toll`, `cut-in`, `all-or-nothing` and `remove-3-letters` are rare today and follow `config` if it changes. Backs: only `rare` is rare.
- **Art.** `CardArt` for a face-up card, `CardBackArt` for a back (`C/CardArt`).
- **Text.** Name `t("i18n-cards.<id>.name")`, detail text `<id>.short` (`whitespace-pre-line`, since Second Chance has a line break), footer `type.<look>` and `rarity.<level>` with 1, 2 or 3 diamonds. Backs: "Defesa" (`type.defense`), "Comum", "Incomum", "Rara" (`rarity.*`). A face-down card's `aria-label` is `faceDown.label` ("Verso da carta de defesa"), a face-up card's is its name.
- **Rounds left.** When a face-up card has `roundsLeft !== null`, three pips sit centered on the bottom edge: `rounded-[5px]`, filled ones `from-gold-260 to-gold-510` with a 2 px `rare-ring-edge` ring, empty ones `bg-ink`. Sizes: 40×16 at detail, 26×10 at hand, 9×4 at mini. The row is `role="img"` labeled "2 de 3 rodadas restantes" from `ui-card.ts`, with the total from `config.rareExpiryRounds`.
- **Click.** With `onClick`, the root is a `<button type="button">`; otherwise a `<div role="group">`. `disabled` keeps the button clickable, because the card details open for any card.

Check: `pnpm typecheck && pnpm lint` pass.

### 3. Stories

`Card.stories.tsx`, title `Components/Card`.

Check: `pnpm storybook` next to the design. All four commands pass: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Stories

- `AllCards`: the 18 cards at hand size, in the `cards-table` rows (Ataque, Reação, Defesa, Vantagem) plus the face-down defense, labeled by `CardId`.
- `Backs`: defense, common, uncommon and rare backs at hand size, as in `tv-shop`.
- `FaceDown`: `{ faceDown: true }` at all three sizes.
- `Sizes`: Block (common look), Toll (rare attack) and Cut In (rare reaction) at mini, hand and detail.
- `Detail`: X-Ray (the longest short text) and Second Chance (the line break) at detail size.
- `Expiring`: All or Nothing with 3, 2 and 1 rounds left, at each size.
- `Disabled`: a mini hand of three dimmed cards, as Rui's in `tv-round`, and one dimmed hand card.
- `Clickable`: one card with `onClick` (Storybook action).
- `FullHandMini`: three mini cards side by side in a 96 px well, as a player panel shows them.

## Visual checks

- `AllCards` next to `docs/design/screens/cards-table.html`, card by card (border, medallion, icon size, label wrap on "Letra proibida", "Roubo de carta", "Tudo ou nada").
- `Backs` next to `tv-shop.html`; `FaceDown` mini next to Bia's first card in `tv-round.html`.
- `Detail` at `[zoom:1.5]` next to `tv-card-details.html`.
- The face-down story's DOM has no card id anywhere (inspect it).

## Risks and questions

- **Label fit.** "Eliminar 3 letras" and "Segunda chance" wrap to two lines in 72 px; check them with the real fonts after `fonts` merges.
- **Rare border.** The gradient border needs the two-background trick (`padding-box` and `border-box`). If Tailwind can't express it cleanly, a single inline `style` with `var(--color-rare-frame-*)` is acceptable, since the colors stay tokens.
- **Opacity token.** `opacity-32` is not a default step in Tailwind; it compiles as a bare value in v4 (`opacity-32` → `opacity: 32%`).

## Decisions for the owner

- Assumed: a rare card shows its rounds left as three small gold pips on its bottom edge, at every size. Why: technical.md says rare cards show their rounds left in the footer, the design only draws them in the details band (`tv-card-details`), and the pips reuse that look. (confirmed by product-manager)
- Assumed: the four defenses use the grey "Defesa" look even though their engine type is `reaction`. Why: `cards-table` draws them in a Defesa row, and only Cut In is blue. (confirmed by product-manager)
- Assumed: the detail size (360×500 with the short text and the type and rarity line) belongs here, not in `ui-card-details`. Why: the same big card shows in the card details, the single screen's "Carta aberta" and the shop's bought card. (confirmed by product-manager)
- Assumed: a dimmed card stays clickable for its details. Why: screens.md (Card details) says "Clicking any card opens a modal", and dimming only marks a player who is out. (confirmed by product-manager)
