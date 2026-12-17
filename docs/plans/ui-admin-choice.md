# Plan: ui-admin-choice

## Goal

The host's panel gets three more centers, all built from the same big option button as the pause after a miss: the defense countdown ("Davi vai se defender?", one button per defense and Deixar passar), the shop ("Nina quer comprar?", the four options with price and what's left, Pular, and with a full hand "Qual carta sai?" with Voltar), and the full-hand choice for an earned card ("Qual carta sai?", one button per hand card and Recusar). The after-miss prompt keeps its look.

## Scope

- [screens.md](../scope/screens.md), Admin layout: "The center changes with each moment and shows only the actions that are valid then, such as choosing a target, answering an attack or buying a card."
- [cards.md](../scope/cards.md): Hidden defense cards (the countdown, nothing happens at zero until the host acts), Hand rules (the full-hand choice).
- [getting-cards.md](../scope/getting-cards.md), Card shop: cost, timer, full hand, prices, mystery.
- Design `host-panel`: "Ataque esperando a defesa", "Rodada de compras", "Compra com a mão cheia", "Pausa depois de um erro".
- Owner decisions 4 (a player who can't afford anything still gets the turn), 33 (the full-hand discard is built from the after-miss buttons).

## Files owned

From the roadmap: `src/components/AdminChoice/` and `src/components/AfterMissPrompt/` (the option button moves out). The task creates:

- `src/components/AdminChoice/ChoiceOption.tsx`, `AdminChoice.tsx` (exports `AdminCountdown`, `AdminShop`, `AdminDiscard`), `variants.ts`, `AdminChoice.stories.tsx`
- `src/i18n/pt-BR/ui-admin-choice.ts`

and edits `src/components/AfterMissPrompt/AfterMissPrompt.tsx` and `variants.ts`.

## Not included

- **No wiring.** `wire-reaction`, `wire-shop` and `wire-incoming-card` place these in `AdminCenter` and dispatch.
- **No Deflect target list.** "Desvio para quem?" is `TargetPicker`'s admin layout (`wire-reaction`).
- **No keys.** Chips are labels with `aria-keyshortcuts`; the moments bind them.
- **No rules.** Which defenses can be played comes from `HostView.playable`; what the player can afford is display, as in `Shop` (`shop-buy` refuses in the engine).
- **No player-row notes** ("Compra agora", "Pulou"): `PlayerPanel`'s `note`, set by the screen.

## Props

```ts
// ChoiceOption.tsx: the big button lifted from AfterMissPrompt's admin layout.
export interface ChoiceOptionProps {
  /** use: gold edge; decline: grey edge. */
  tone: "use" | "decline";
  /** What sits above the label: a card, or an icon. */
  art: ReactNode;
  label: string;
  detail?: string;
  /** Chip text and `aria-keyshortcuts`: "1" / "1", "Esc" / "Escape". */
  keyLabel?: string;
  shortcut?: string;
  disabled?: boolean;
  /** Without it the option is a plain box (the chosen shop option). */
  onClick?: () => void;
}

export interface AdminCountdownProps {
  /** `phase.attack` while `phase.kind === "reaction"`. */
  attack: Attack;
  /** `view.players`: names and the target's revealed defenses. */
  players: PublicPlayer[];
  /** `view.countdown`. */
  countdown: PublicTimer;
  /** `view.turnTimer`, for "45 vez em pausa". */
  turnTimer: PublicTimer | null;
  now: number;
  /** `HostView.playable`: the defenses the target can play now. */
  playable: CardId[];
  /** Pause, menu or peek: every option disabled. */
  locked?: boolean;
  onDefend: (card: DefenseCardId) => void;
  onLetThrough: () => void;
  onOpenAttack?: () => void;
}

export interface AdminShopProps {
  /** The buyer: `view.players` at `phase.order[phase.index]`. */
  player: PublicPlayer;
  prices: Record<ShopOption, number>;
  /** `phase.option`: set once a full-hand buyer has chosen. */
  option: ShopOption | null;
  /** `view.countdown`, the shop timer. */
  timer: PublicTimer | null;
  now: number;
  /** The round about to start: `view.roundNumber + 1`. */
  nextRound: number;
  locked?: boolean;
  onChoose: (option: ShopOption) => void;
  onDiscard: (handIndex: number) => void;
  /** Voltar: the caller sends `shopChoose(null)`. */
  onBack: () => void;
  onSkip: () => void;
  onOpenCard?: (handIndex: number) => void;
}

export interface AdminDiscardProps {
  playerName: string;
  /** The waiting card, masked by the view when it is a face-down defense. */
  card: PublicCard;
  source: CardSource;
  hand: PublicCard[];
  locked?: boolean;
  /** Matches `resolveIncomingCard.discard`. */
  onDiscard: (discard: number | "new") => void;
  onOpenCard?: (which: number | "new") => void;
}
```

## Steps

### 1. Lift the option button

- `C/AdminChoice/variants.ts`: `choice = tv({ slots: { option, label, detail, key }, variants: { tone: { use, decline }, disabled } })`, the classes moved as they are from `prompt`'s `option`, `optionLabel`, `optionDetail` and `key` (admin layout), plus `disabled` (flat, greyed, 60% opacity, as decision 35 for the admin's Passar a vez). The head classes shared by the three centers (`head`, `title`, `subtitle`, `aside`) are copied from `prompt`'s admin `row`, `title` and `ask`.
- `ChoiceOption.tsx`: a `<button type="button">` with the art, label, detail and chip, as `AfterMissPrompt` draws today; a `<div>` without `onClick`.
- `AfterMissPrompt.tsx` (admin layout): each card option and Não usar become `ChoiceOption`s (`tone="use"` with the card, `tone="decline"` with the skip icon and Esc). The four slots leave `prompt`.
- Check: `pnpm typecheck && pnpm lint`; every `Components/AfterMissPrompt` admin story looks the same as on main, and its `Clicks` story passes.

### 2. The defense countdown

`src/i18n/pt-BR/ui-admin-choice.ts` (with the `declare module` block): `willDefend: "{name} vai se defender?"`, `played: "{from} jogou {card} em {target}"`, `reversed: "{by} devolveu o ataque para {target}"`, `deflected: "{by} desviou o ataque para {target}"`, `attackOf: "Ataque de {name}"`, `letThrough: "Deixar passar"`.

`AdminCountdown`:

- **Head:** `CountdownRing size="xs"`, title `willDefend` with the target's name, subtitle `played` (or `reversed` / `deflected` from the last chain link), and on the right the pause icon with "{n} vez em pausa" (`ui-after-miss-prompt.turnPaused`) when `turnTimer` is set.
- **Body:** the attack card on the left (`Card`, clickable with `onOpenAttack`) with `attackOf` the sender; then a `ChoiceOption tone="use"` per face-up defense in the target's hand, in hand order: the card, `Usar {card}` (`ui-after-miss-prompt.use`), the defense's `short`, chip `1`, `2`…, disabled when not in `playable` or `locked`; then `ChoiceOption tone="decline"`: `letThrough`, the attack's `short`, Esc.
- Face-down cards are never drawn (the engine turns the target's defenses face up for the countdown). At zero only the ring changes.
- Check: `pnpm typecheck && pnpm lint`; the countdown stories beside `host-panel.html`.

### 3. The shop

Add `shopTitle: "Loja antes da rodada {n}"`, `shopHint: "A palavra nova aparece quando todos decidirem"`, `wantsToBuy: "{name} quer comprar?"`, `hasPoints: "Tem {n} pontos"`, `hasOnePoint: "Tem 1 ponto"`, `priceKeeps: "−{price}, fica com {left}"`, `fullHandHint: "Mão cheia: ela só sai se a compra for feita"`, `leaves: "Sai {card}"`, `swapFor: "Troca pela {option}"`.

`AdminShop`:

- **Head:** ring `xs` when `timer` is set, `shopTitle` and `shopHint`. Under it: `wantsToBuy`, `hasPoints`, and Pular (Esc) on the right; with `option` set, Voltar before Pular (`ui-shop.back`, `ui-shop.skip`).
- **Options step** (`option === null`): four `ChoiceOption tone="use"` in the order defense, common, uncommon, rare: the option's back (`Card` with `{ faceDown: true, back }`), its name (`i18n-cards` type and rarity names), `priceKeeps`, chips `1` to `4`. Above the score: disabled, detail "Falta {n}" (`ui-shop.short`).
- **Discard step** (`option` set): "Qual carta sai?" (`ui-shop.whichLeaves`) and `fullHandHint`; the chosen option as a plain `ChoiceOption` (no `onClick`) with `priceKeeps`; then one `ChoiceOption` per hand card: the card, `leaves` (a face-down card reads "Sai Defesa"), `swapFor` the option's name, chips `1` to `3`.
- `locked` disables every option, Voltar and Pular.
- Check: `pnpm typecheck && pnpm lint`; the shop stories beside `host-panel.html`.

### 4. The full-hand choice and the stories

Add `fullHandTitle: "Qual carta sai?"`, `keepsNew: "Fica com {card}"`, `keepHand: "Fica com a mão"`.

`AdminDiscard`:

- **Head:** `fullHandTitle`, then `ui-incoming-card.fullHand` with the name and, when not empty, the source line (`ui-incoming-card.streak`, `.prize`, `.lastPlace`). No ring: every countdown is paused while the choice waits.
- **Body:** the new card on the left (clickable with `onOpenCard("new")`); one `ChoiceOption tone="use"` per hand card: the card, `leaves`, `keepsNew` with the new card's name ("Defesa" when face down), chip `1` to `3`; then `ChoiceOption tone="decline"`: "Recusar a carta nova" (`ui-incoming-card.refuse`), `keepHand`, Esc.

`AdminChoice.stories.tsx`, title `Components/AdminChoice`, `now = 0`, callbacks from `fn()`, at the center's width (1000 px) over `texture-stone`. Players from `publicView(makeState(…))`.

- Check: all four commands; `pnpm storybook` beside `host-panel.html`.

## Stories

- `CountdownOneDefense`: Nina's Block on Davi, Reverso shown, ring at 4, "45 vez em pausa" (the design board).
- `CountdownTwoDefenses`: Shield and Capture under the host's pause (`locked`): both options and "Deixar passar" dimmed and disabled. This replaces a separate locked story.
- `CountdownAtZero`: ring at 0 in red; every button still works.
- `CountdownChained`: after a Reverse: "Davi devolveu o ataque para Nina".
- `ShopOptions`: Nina, 17 points, ring at 12 (the design board).
- `ShopCantAfford`: Davi with 6: Rara disabled with "Falta 1".
- `ShopNothingAffordable`: only Pular.
- `ShopFullHandChosen`: Incomum chosen: "Sai Bloqueio / Troca pela Incomum" ×3 with a face-down "Sai Defesa", Voltar shown.
- `Discard`: a streak X-Ray into Block, Double, Shield.
- `DiscardFaceDownIncoming`: a defense waiting face down: "Fica com Defesa", no defense id in the DOM.
- `LongName`: "Maria Eduarda Albuquerque" in each head.
- `Clicks`: a `play` presses each kind of option and checks its callback once; a disabled option calls nothing.

The `Components/AfterMissPrompt` stories stay as they are and show the after-miss prompt with the shared button.

## Risks and questions

- **The full-hand discard has no design.** Owner decision 33 settles it; this plan takes the shop's discard step ("Sai X / Troca pela Y") as the model.
- **Defense list from the view.** Shown defenses are the target's face-up defenses; `playable` decides which are enabled. While card details are open `playable` is empty, so all are disabled, which matches `playDefense` refusing then.

## Decisions for the owner

- Assumed: the countdown's subtitle reads "Nina jogou Bloqueio em Davi", and the detail under Deixar passar is the attack's short text ("O alvo perde a próxima vez."). Why: the design's "Davi perde a próxima vez" / "Davi fica bloqueado" need one sentence per card, which `i18n-cards` doesn't have.
- Assumed: a chained attack reads "Davi devolveu o ataque para Nina" / "desviou o ataque para Bia", not "devolveu o Bloqueio". Why: card names take "o" or "a", which the text can't know.
- Assumed: "Tem 17 pontos" instead of the design's "Ela tem 17 pontos". Why: the game doesn't know players' genders.
- Assumed: the full-hand choice reads "Sai Bloqueio / Fica com Raio-X" and "Recusar a carta nova / Fica com a mão". Why: decision 33, worded like the shop's discard step.
