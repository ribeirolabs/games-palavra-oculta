# Plan: ui-shop

## Goal

During the shopping round, the TV and the single screen show whose turn it is to buy, their points, the four mystery options with their price and the score left after buying, their hand, Pular and the 15-second ring. An option they can't afford is dimmed with "Falta 1". With a full hand, buying asks which card leaves. After a purchase, the bought card shows big with the new score, and a bought defense arrives face down.

## Scope

- [getting-cards.md](../scope/getting-cards.md) (Card shop): cost, timer, screen ("a full-screen view with the four options, the price on each card, the score left after buying, the player's hand and a Skip label"), full hand, prices, mystery.
- Design `tv-shop`: the main board, "Comprou uma Incomum: 17 vira 13", "Davi tem 6: a Rara fica fora de alcance. Últimos segundos", "Mão cheia, passo 1" and "passo 2", "Comprou uma Defesa: chega virada".
- AGENTS.md: a face-down card never shows which defense it is.

## Files owned

From the roadmap: `src/components/Shop/`. The task creates:

- `src/components/Shop/Shop.tsx` (exports `Shop` and `ShopBought`)
- `src/components/Shop/variants.ts`
- `src/components/Shop/Shop.stories.tsx`
- `src/i18n/pt-BR/ui-shop.ts` (the roadmap's per-task translation file)

## Not included

- **No admin center.** The admin's "Loja antes da rodada 4" and "Qual carta sai? … Sai Bloqueio / Troca pela Incomum" (`host-panel`) are a different layout with no roadmap owner; see Risks.
- **No player panel changes.** "Painel da vez com a loja: sem a bandeja de sequência" is `ui-player-panel`.
- **No motion.** Buying, the full hand, the defense and skipping animate in `anim-shop`, which uses `ShopBought` as the end frame.
- **No rules.** The component never refuses a purchase; dimming an option the player can't afford is display, and `shop-buy` refuses it in the engine.

## Props

```ts
export interface ShopProps {
  /** The buyer: `view.players` at `phase.order[phase.index]`. */
  player: PublicPlayer;
  /** `view.settings.shopPrices`. */
  prices: Record<ShopOption, number>;
  /** `phase.option`: set once a full-hand buyer has chosen (step 2). */
  option: ShopOption | null;
  /** `view.countdown`, the shop timer. */
  timer: PublicTimer | null;
  now: number;
  /** Single screen: the options, the discard marks and Pular are buttons. */
  onChoose?: (option: ShopOption) => void;
  onDiscard?: (handIndex: number) => void;
  /** The design's Voltar at the discard step; the caller sends `shopChoose(null)`. */
  onBack?: () => void;
  onSkip?: () => void;
  onOpenCard?: (handIndex: number) => void;
}

export interface ShopBoughtProps {
  playerName: string;
  option: ShopOption;
  /** `card` of the `cardEarned` event with `source: "shop"` (a `PublicGameEvent`, so a defense is already masked). */
  card: PublicCard;
  /** Score after paying, and the price paid. */
  score: number;
  price: number;
  /** The round about to start, for "já vale na rodada 4". */
  nextRound: number;
}
```

## Steps

### 1. Translations and variants

- `src/i18n/pt-BR/ui-shop.ts`:
  - `ask: "{name}, quer comprar uma carta?"`, `points: "Você tem {n} pontos"`, `pointsOne: "Você tem 1 ponto"`.
  - `price: "−{n}"`, `keeps: "fica com"`, `short: "Falta {n}"`, `skip: "Pular"`.
  - `fullHand: "Mão cheia"`, `fullHandHint: "Se comprar, uma carta sai"`, `whichLeaves: "Qual carta sai?"`, `onlyIfBuy: "Ela só sai se você comprar"`, `discard: "Tirar {card} da mão"`, `back: "Voltar"`.
  - `bought: "{name} comprou uma {option}"`, `toHand: "Vai para a mão"`, `toHandRound: "e já vale na rodada {round}."`, `toHandFaceDown: "Vai virada para a mão"`.
  - Option names come from `i18n-cards` (`type.defense`, `rarity.*`), so no new names.
- `variants.ts`: `shop = tv({ slots: { root, backdrop, header, ring, options, option, tag, keeps, hand, slot, skip, note } })` with `affordable`, `chosen` and `dimmed` on `option`. Values from `tv-shop.html`: header Frank Ruhl, options as `Card` backs at the design zoom with the corner price tag (`text-price-text` on the tag tone), "fica com" small and the number large, the empty hand slot as a dark well, Pular in gold with the skip icon. `ShopBought` slots: the detail card, the line "Nina comprou uma Incomum", the score with the red price delta.
- Check: `pnpm typecheck && pnpm lint`.

### 2. The component

`Shop.tsx`, a 1920×1080 block for `Stage`'s `overlay` slot over a dark backdrop (the stage shows faintly behind, as in `tv-shop`):

- **Header:** ask, points, and `CountdownRing size="sm"` in the top right when `timer` is set.
- **Options:** the four backs in order defense, common, uncommon, rare (`Card` with `{ faceDown: true, back }`). Each shows its price tag and, under it, "fica com {score − price}" or, when the price is above the score, the option dimmed (`disabled`) and "Falta {price − score}". With `onChoose`, an affordable option is a button.
- **Hand:** the player's cards (`Card` hand size at the design zoom, `onClick` when `onOpenCard`) and an empty well for each free slot up to `config.handSize`.
- **Full hand:** when the hand is full and `option` is null, the note "Mão cheia / Se comprar, uma carta sai". When `option` is set, the other options dim, the chosen one stays lit, each hand card gets the red discard mark (a button calling `onDiscard(index)` when given, decoration otherwise) and the note reads "Qual carta sai? / Ela só sai se você comprar". With `onBack`, a Voltar button (the design's, from `host-panel`'s shop board, at the stage's size) next to Pular returns to the four options; on the TV there is no `onBack`, so no Voltar.
- **Pular:** a button when `onSkip`, otherwise a label (the TV).
- **`ShopBought`:** the bought card at detail size (face up: name, text, type and rarity; face down: the defense back), "Nina comprou uma {option}", the new score with "−{price}", and "Vai para a mão e já vale na rodada {nextRound}." or, face down, the two `i18n-cards` `faceDown` lines and "Vai virada para a mão".
- Check: `pnpm typecheck && pnpm lint`.

### 3. Stories

`Shop.stories.tsx`, title `Components/Shop`, `now = 0`, at 1920×1080 over `texture-stone`. Players come from `publicView(makeState(...))`.

- Check: all four commands; `pnpm storybook` beside `docs/design/screens/tv-shop.html`.

## Stories

- **Main:** Nina, 17 points, Block and Double in hand, ring at 12 (the main board).
- **Can't afford:** Davi, 6 points, ring at 4 in red; Rara dimmed with "Falta 1".
- **Nothing affordable:** Rui, 1 point; every option dimmed, only Pular.
- **Full hand, step 1:** Nina holds Block, X-Ray and a face-down defense; "Mão cheia".
- **Full hand, step 2:** `option: "uncommon"`; the others dimmed, three discard marks, "Qual carta sai?", Voltar shown (`onBack`).
- **Bought:** `ShopBought` for an uncommon X-Ray, 17 becomes 13, "já vale na rodada 4".
- **Bought rare:** Toll with 3 rounds left (pips).
- **Defense coming in face down:** `ShopBought` with the defense back, 17 becomes 15, "Vai virada para a mão".
- **Empty hand:** three empty wells.
- **Changed prices:** prices 3, 3, 5, 9 from More options.
- **Long name:** "Maria Eduarda Albuquerque, quer comprar uma carta?".
- **Read-only:** no handlers (TV): options, marks and Pular are not buttons, and no Voltar.
- **Clicks:** a `play` chooses Incomum, presses a discard mark, Voltar and Pular, checking each callback once; a dimmed option isn't a button.

## Visual checks

- Each board of `tv-shop.html`: option zoom and gaps, tag corner, "fica com" sizes, the dimmed look and "Falta 1", the hand row and empty well, Pular, ring place, the bought card and its delta.
- Inspect the face-down stories' DOM: no defense id.

## Risks and questions

- **Admin center has no owner.** The admin's shop moment (ring xs, "Nina quer comprar?", four option buttons with keys, "Voltar", and the "Sai Bloqueio / Troca pela Incomum" row) is drawn in `host-panel`, but no `ui-*` task covers it. Suggest one roadmap task for the admin's choice centers (shop, countdown, incoming card).
- **Going back from step 2.** Voltar only calls `onBack`; `shop-buy` accepts `shopChoose(null)` to clear the option, and `wire-shop` sends it.
- **Where the bought card comes from.** After `shopBuy` the phase moves to the next buyer; `anim-shop` and `wire-shop` pass `ShopBought` the `card` of the `cardEarned` event with `source: "shop"` and the option from `shopBought`.

## Decisions for the owner

- Assumed: an option the player can't afford is dimmed and reads "Falta {n}"; with nothing affordable, only Pular stays. Why: the design shows "Falta 1" on one option; getting-cards.md says a player can't spend more points than they have (owner decision 4 keeps their 15 s turn).
- Assumed: the bought line names the option with the level's own word ("uma Incomum", "uma Defesa", "uma Comum", "uma Rara"). Why: as drawn; all four words are feminine with "carta" implied.
- Assumed: the bought face-down defense uses the approved `i18n-cards` lines ("Ninguém sabe qual é, nem o dono. Ela se revela quando o dono é atacado.") instead of "quando Nina for atacada". Why: no gender is known for players.
- Assumed: the shop is an overlay over a dimmed stage, not a separate screen. Why: `tv-shop` shows the scoreboard faintly behind it.
