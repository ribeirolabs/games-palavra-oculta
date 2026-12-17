# Plan: ui-attack-countdown

## Goal

When an attack hits a player who holds a defense, the TV and the single screen show the duel as in the design: the attack card on one side of a gold diagonal, the target's revealed defenses on the other, the big round countdown in the middle and the word along the bottom. A reversed or deflected attack shows the new duel, with the card that sent it back beside the attack.

## Scope

- [cards.md](../scope/cards.md) (Hidden defense cards): countdown screen, countdown at zero, chaining, Reverse after Deflect, details modal.
- Design `tv-attack`: the main countdown ("Nina ataca", "vai se defender? Davi"), "Alvo com três defesas", "Reverso: o ataque volta".
- [screens.md](../scope/screens.md) (Single-screen layout): the single screen is the TV view plus a line of controls, so the same overlay serves both.
- AGENTS.md: the TV never shows the hidden word or which defense a face-down card is.

## Files owned

From the roadmap: `src/components/AttackCountdown/`. The task creates:

- `src/components/AttackCountdown/AttackCountdown.tsx`
- `src/components/AttackCountdown/variants.ts`
- `src/components/AttackCountdown/AttackCountdown.stories.tsx`
- `src/i18n/pt-BR/ui-attack-countdown.ts` (the roadmap's per-task translation file)

## Not included

- **No outcomes.** "Ninguém defendeu" (Davi bloqueado!), a Shield or Capture landing and the attack flying back are `anim-attack-defend` and `anim-attack-redirect`.
- **No target choice.** "Quem?" and the Deflect target list are `ui-target-picker`.
- **No buttons.** "Usar Reverso" and "Deixar passar" sit in the single screen's `HostControls` line, built by `wire-reaction`.
- **No admin center.** The admin's "Davi vai se defender?" moment (`host-panel`, "Ataque esperando a defesa") is a different, compact layout. No roadmap task owns it; see Risks.
- **No rules.** The component never decides which defense can be played; it shows the target's face-up defenses and dims those missing from the caller's `playable`.

## Props

```ts
export interface AttackCountdownProps {
  /** `phase.attack` while `phase.kind === "reaction"`. */
  attack: Attack;
  /** `view.players`: names, and the target's revealed defenses. */
  players: PublicPlayer[];
  /** `view.countdown`, the defense countdown. */
  countdown: PublicTimer;
  /** `view.turnTimer`, for "45 vez em pausa" in the word band. */
  turnTimer: PublicTimer | null;
  now: number;
  /** `view.tiles` and `view.prizePosition`, for the word band. */
  tiles: (string | null)[];
  prizePosition: number | null;
  /** Single screen: open the attack card's details. Absent on the TV. */
  onOpenAttack?: () => void;
  /** Single screen: open a defense's details, by its hand index. */
  onOpenDefense?: (handIndex: number) => void;
  /** Single screen only: `HostView.playable`. A shown defense not in it is dimmed. Absent on the TV: nothing dims. */
  playable?: CardId[];
}
```

What the component works out, display only:

- **Sender:** the last chain link's `by`, else `attack.from`. **Used defense:** the last link's `defense`, if any.
- **Defenses shown:** the target's hand entries that are face up and in `defenses` (`src/engine/deck.ts`), with their hand index. A face-down entry is never drawn, so no id can leak.
- **Sides:** with no chain, the attack is on the left and the defense on the right (`tv-attack` main board). In a chain, the new target's defenses take the left and the sender's attack the right, as in "Reverso: o ataque volta".

## Steps

### 1. Translations and variants

- `src/i18n/pt-BR/ui-attack-countdown.ts`:
  - Headlines: `attacks: "ataca"`, `willDefend: "vai se defender?"`, `reversed: "devolveu!"`, `deflected: "desviou!"`.
  - No caption keys: each card's caption is its `short` text from `i18n-cards` (`t("i18n-cards.<id>.short")`), the same text `ui-target-picker` shows under the attack card.
  - Word band: `seconds: "segundos"`, `turnPaused: "vez em pausa"`.
  - `region: "Contagem da defesa"` for the overlay's `aria-label`.
- `variants.ts`: `countdown = tv({ slots: { root, half, diagonal, headline, name, verb, cardArea, caption, band, bandTimer } })` with `side: { attack, defense }` (the brown and slate halves) and `defenses: { 1, 2, 3 }` (card zoom: one big card, two medium, three small with captions under each, as "Alvo com três defesas"). Values from `tv-attack.html`: names `font-ui` 112 px white with the drop shadow, verbs 50 px (`ataca` and `devolveu!` in the salmon tone, `vai se defender?` in gold), captions 40 px, the 784 px top area and the 296 px band. Colors from the theme (`rust-*`, `iron-*`, `gold-*`); a design color with no token uses the nearest one and is listed in the PR.
- Check: `pnpm typecheck && pnpm lint`.

### 2. The component

`AttackCountdown.tsx`, a 1920×1080 block meant for `Stage`'s `overlay` slot:

- Two halves split by the gold diagonal (an absolutely placed skewed bar, or a `clip-path` polygon on each half, as the HTML draws it).
- Each half: headline (name plus verb, order as in the design), the card area and the captions. Attack card: `Card` at hand size with a `[zoom:…]` class taken from the HTML; with `onOpenAttack` it gets `onClick`. In a chain, the used defense shows small and tilted beside the attack card, read-only.
- Defense cards: `Card` with `card = { faceDown: false, card, roundsLeft }` from the hand; with `onOpenDefense` each gets `onClick={() => onOpenDefense(index)}`. When `playable` is given and a defense isn't in it, the card is `disabled` (dimmed) and its caption takes the dim tone; it can still open its details.
- Center: `CountdownRing` `size="lg"` with the `countdown` and `now` (gold, red at 4 or less, grey when paused, 0 at zero).
- Band: on the left, the turn timer's seconds (`Math.ceil(timeLeft(turnTimer, now) / 1000)`) with "segundos", or the pause icon and "vez em pausa" when `turnTimer.endsAt === null`; nothing when `turnTimer` is null. In the middle, `WordBoard look="stage"` inside a wrapper zoomed to the band's height (the band word in `tv-attack` is about half the stage size).
- Root: `role="region"` with the `aria-label`; names truncate with an ellipsis inside their half.
- Check: `pnpm typecheck && pnpm lint`.

### 3. Stories

`AttackCountdown.stories.tsx`, title `Components/AttackCountdown`, `now = 0`, rendered at 1920×1080 over `texture-stone`. Players come from `publicView(makeState(...))` (`src/engine/view.ts`, `src/fixtures`), so the masking is the engine's own.

- Check: all four commands; `pnpm storybook` beside `docs/design/screens/tv-attack.html`.

## Stories

- **One defense:** Nina attacks Davi with Block, Davi holds Reverse, ring at 3 (the main board).
- **Two defenses:** Davi holds Shield and Deflect, ring at 4.
- **Three defenses:** Shield, Deflect and Capture with their captions ("Alvo com três defesas").
- **Zero:** ring at 0, red; nothing else changes (the attack waits for the host).
- **Paused:** host pause on, ring grey at 3, band "vez em pausa".
- **Chained, Reverse:** Davi reversed Block back to Nina, Nina holds Shield, ring at 5; Nina's defense on the left, "devolveu! Davi" on the right with the small Reverse.
- **Chained, Deflect:** Davi deflected to Bia; "desviou! Davi".
- **Rare attack:** Toll (rare look) on a target with Capture.
- **Target holds other cards:** Davi holds Reverse and Double, and Bia holds a face-down defense; only Reverse shows, and nothing of Bia's.
- **Long names and phrase:** "Maria Eduarda Albuquerque" attacks "Ana Beatriz Figueiredo", word "pão de queijo com café".
- **Not playable:** single screen, Davi holds Shield and Capture with `playable` listing only Shield: Capture dimmed.
- **Clickable:** `onOpenAttack` and `onOpenDefense` from `fn()`; a `play` clicks each card once.

## Visual checks

- Main board and the two lower boards of `tv-attack.html`: diagonal angle and width, half colors, name and verb sizes, card zoom for one and three defenses, ring position, band height and word size.
- Inspect a story's DOM: no card id for any card outside the attack and the target's revealed defenses, and no hidden letter in the band.

## Risks and questions

- **Admin center has no owner.** The admin's countdown moment (ring xs, "Davi vai se defender?", attack card, an arrow, one big button per defense and "Deixar passar") is drawn in `host-panel` but no `ui-*` task covers it, so `wire-reaction` would have to build it inline. Suggest a roadmap task for the admin's choice centers (countdown, shop, incoming card).
- **Band word size.** `WordBoard` scales by width only; the band needs a height-driven zoom. A wrapper `[zoom:…]` works for the design's 9-letter word; a long phrase may need `maxWidth` too. Checked in the long-phrase story.
- **Theme gaps.** The half gradients may not all have tokens; `theme-tokens` is done, so missing ones become a small follow-up instead of arbitrary values here.

## Decisions for the owner

- Assumed: in a chain, the new target's defenses move to the left and the sender's attack to the right, for Deflect as well as Reverse. Why: `tv-attack` draws Reverse that way; Deflect has no board, and one rule is easier to follow on screen.
- Assumed: Deflect's verb is "desviou!". Why: only "devolveu!" (Reverse) is drawn.
- Assumed: each caption is the card's `short` text from `i18n-cards`, shared with `ui-target-picker`, not new captions. Why: one text per card keeps the screens from drifting from the card list; the design's captions ("Perde a próxima vez") are a little shorter than `short` ("O alvo perde a próxima vez."), checked for fit in the three-defenses story.
- Assumed: dimming a defense that can't be played is on the single screen only. Why: the TV has no `HostView.playable`, and the host reads the full list anyway.
- Assumed: at zero the screen only shows the ring at 0 in red. Why: cards.md says the attack waits for the host; the design has no zero board.
- Assumed: long names truncate with an ellipsis. Why: the design names are short; a 112 px name can't fit half the screen.
