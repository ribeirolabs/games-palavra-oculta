# Plan: fix-last-place-card-wait

## Goal

The last-place card stays on screen, with its short rule, until the host presses Continuar. The shop or the next round starts only then.

Today `nextRound` gives the card and starts the round in one action, so the turn clock runs under the reveal.

## Scope

- [getting-cards.md](../scope/getting-cards.md), Last place, and [owner decision 173](owner-decisions.md). Decisions 132 (a manual pause doesn't block the next round) and 133 (disable, don't hide) also apply.
- Look: `docs/design/screens/last-place-card.html` and `host-panel-last-place-card.html`, on `main` since `88b2356`. Answer: `inbox/dev/fix-last-place-card-wait.md`. The design session reports the owner approved both on 2026-12-20.

## Behavior

| Who gets a card                 | What happens                                                                                                                                   |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Nobody                          | As today: the shop or the round starts at once                                                                                                 |
| One player with room            | The card is held until Continuar                                                                                                               |
| One player with a full hand     | As today: the reveal, then "Qual carta sai?", which already waits. No Continuar                                                                |
| Tied players                    | All cards on one screen, one Continuar. Then each full hand gets "Qual carta sai?", with no second reveal                                      |
| A shown player leaves           | Their card goes. If no card is left to show or choose, the shop or round starts, as when a player with a waiting full-hand choice leaves today |
| Undo from the hold              | Back to the round end. Undo after Continuar goes back to the hold, with Continuar ready                                                        |
| Manual pause during the hold    | Continuar still works, and the round starts paused                                                                                             |
| Menu, word peek or card details | Continuar waits until they close                                                                                                               |

## Files owned

New:

- `src/components/LastPlaceCards/` (component, `variants.ts`, stories)
- `src/animations/anim-last-place.tsx`, `.timing.ts`, `.stories.tsx`
- `src/screens/{single,admin,tv}/moments/lastPlaceCards.tsx` and their stories
- `src/i18n/pt-BR/fix-last-place-card-wait.ts`
- `src/engine/actions/closeLastPlaceCards.ts`
- `src/engine/lastPlaceHold.test.ts`, `lastPlaceHold.edge.test.ts`

Changed, with the open branches that touch the same file:

| File                                                                      | Change                                                  | Also in                                                                                          |
| ------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `src/engine/types.ts`                                                     | one `HeldBack` kind, two events, one `PublicView` field | fix-round-end-toll, anim-ban-letter; likely cards-mid-turn, fix-toll-mark, card-pressure-anytime |
| `src/engine/view.ts`                                                      | `lastPlaceCards`; `pendingCards` empty during the hold  | fix-deflect-attacker                                                                             |
| `src/hooks/useRevealing.ts`                                               | the hold's length                                       | fix-round-end-toll (another case of the switch)                                                  |
| `src/animations/index.tsx`                                                | two `fileFor` lines                                     | anim-ban-letter, anim-cancel-play                                                                |
| `src/engine/actions/nextRound.ts`, `resume.ts`                            | the hold                                                | none                                                                                             |
| `src/engine/actions/resolveIncomingCard.ts`, `src/engine/winners.ts`      | refuse during the hold; clear it at the podium          | none                                                                                             |
| `src/engine/reduce.ts`, `src/screens/undo.ts`                             | the new action's entries                                | none                                                                                             |
| `src/animations/anim-earn-card.tsx`                                       | skip the cards the hold shows                           | none                                                                                             |
| `src/screens/single/covered.ts`, `src/screens/admin/moments/roundEnd.tsx` | the hold covers the round end                           | none                                                                                             |
| `docs/scope/getting-cards.md`, `screens.md`, `cards.md`                   | the rule (step 1)                                       | fix-deflect-attacker (`cards.md`, another line)                                                  |
| Engine tests that reach a turn through `nextRound`                        | press Continuar when someone is in last place           | `view.test.ts`: anim-ban-letter, fix-deflect-attacker                                            |

The shared edits are small and on different lines. Whichever branch merges second rebases.

## Not included

- No change to who gets a card or which one.
- No hold for streak or prize cards.
- `wire-shop` isn't touched: the shop opens after Continuar.

## Steps

### 1. Scope

Merge `main` first, for the design pages.

- **getting-cards.md**, Last place: the cards are shown until the host continues; tied players' cards are shown together; the shop and the round wait; if a shown player leaves and no card is left, the game carries on; a lone player with a full hand goes to the discard choice instead.
- **cards.md**, Hand rules: in a tie for last, a player with a full hand first sees their card with the others', then chooses.
- **screens.md**, Round end and podium: Continuar can't be pressed until the cards have appeared.

### 2. Engine

- **`types.ts`**
  - `HeldBack` gains `{ kind: "lastPlaceCards"; players: PlayerId[] }`.
  - `GameEvent` gains `lastPlaceShown` and `lastPlaceClosed`, with no data.
  - `PublicView` gains `lastPlaceCards: { player: PlayerId; card: PublicCard; at: CardDetails }[] | null`.
- **`nextRound`**
  - After `lastPlaceCard`, read who got a card from the new `cardEarned` events.
  - More than one player, or one with room: return with `heldBack: [..., lastPlaceCards, shopOrRoundStart]` and the `lastPlaceShown` event. Nobody, or one with a full hand: as today.
  - Refused during the hold, as while a card waits. A fast second press on Próxima rodada can reach the engine before the screen changes, and it must not skip the cards.
- **`closeLastPlaceCards`**, in its own file, is Continuar
  - Accepted only at a round end with the hold and no card details open: drop the `lastPlaceCards` entry and add `lastPlaceClosed`.
  - The host's pause doesn't refuse it (decision 132). Desfazer calls it "rodada nova", like `nextRound`.
- **`resume.ts`**
  - `settleIncoming` counts the hold as waiting, like a pending card. When nothing waits any more, `resumeHeldBack` runs as it does now. So Continuar, the last full-hand choice and a leaver all take one path.
  - `resumeHeldBack` stops at a `lastPlaceCards` entry.
  - Leavers are dropped from `players`, and an empty entry is removed.
  - The `incomingCard` pause still follows pending cards only.
- **`resolveIncomingCard`** refuses during the hold.
- **`toPodium`** (`winners.ts`) also empties `heldBack`. Otherwise ending the game during the hold leaves the cards over the podium.
- **`view.ts`**
  - `lastPlaceCards` lists the players in turn order. Each card is their pending last-place card, or else the last card in their hand, through `publicCard`, so a defense stays face down on every screen.
  - `pendingCards` is empty during the hold. That keeps all three "Qual carta sai?" moments closed until Continuar.

- **`src/animations/index.tsx`:** add the two `fileFor` lines here, or the types don't compile. A missing animation file is skipped.

Check: `pnpm typecheck && pnpm test:run`.

### 3. Component

`LastPlaceCards` takes `cards` (player name and `PublicCard`), `layout: "stage" | "admin"` and `onOpenCard`.

- **Stage, one card:** "Davi ganhou uma carta", "Carta do último lugar", then `Card size="detail"` at zoom 1.5.
- **Stage, two or three:** "Cartas do último lugar", with each gold name above its card at zoom 1.2.
- **Stage, four to seven:** two columns of rows with the small card, name, card name and short text.
- **Admin:** the same rows, one or two columns by width. The list scrolls; Continuar doesn't move.
- A face-down card shows "Ninguém sabe qual é, nem o dono." and is named "Defesa" (`cardName`).

Check: stories against the design pages.

### 4. Animation

`anim-last-place` draws `LastPlaceCards` over the stage.

- **`lastPlaceShown`:** the veil fades in, then each card pops in at its place, 0.25 s apart. The last frame is still, and the moment takes over under it.
- **`lastPlaceClosed`:** the cards and the veil fade out together in 0.3 s, from the `before` view frozen at mount. With no `before` (the TV reloaded), it ends at once. Nothing flies to the hand. A leaver who ends the hold sends no event, so the cards go without a fade.
- `anim-earn-card` draws nothing for a last-place card while `view.lastPlaceCards` is set. A lone full hand keeps its scene.
- The timings live in `anim-last-place.timing.ts`, with the length as a function of the number of cards. The length includes `HANDOVER`, which `revealSeconds` subtracts, so Continuar never turns on before the last card has landed. `useRevealing` reads it for `lastPlaceShown`, and counts 0 for the cards `anim-earn-card` skips and for `lastPlaceClosed`.
- **Reduced motion:** no scene, and Continuar is ready at once.

### 5. Moments

All three call `useRevealing` before any return, as `incomingCard.tsx` does.

- **TV:** the cards, once revealed.
- **Single:** the cards over the round's results, with the control line in gold: Continuar (Enter), Desfazer and the menu. Continuar is disabled and Enter does nothing until the reveal ends. The line is there from the start. Clicking a card opens its details.
- **Admin:** title, subtitle, Continuar where Próxima rodada was, then the list. Clicks only. A tie's subtitle is "Leo e Davi empataram".
- The single moment can't use `isCovered` for itself, or it would lock its own Continuar. It checks only the layers above it, as `incomingCard.tsx` does.
- As at the round end today, a manual pause shows no "Jogo pausado" on this line.
- `isCovered` and the admin's round end also check `view.lastPlaceCards`, so Próxima rodada and its Enter are off underneath.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`, then play a round end in the browser in both setups: one card, a tie, and a tie with a full hand.

## Tests

In `lastPlaceHold.test.ts`, all through `reduce`:

- `the round doesn't start until Continuar after a last-place card`: round end, no turn timer, letters and cards refused; Continuar starts the round with a full clock.
- `a second press on the next round doesn't skip the last-place cards`
- `Continuar does nothing when no last-place card is shown`
- `tied players' cards wait for one Continuar`
- `the shop opens only after Continuar`, with its full 15 seconds
- `nobody in last place: the round starts at once`
- `a lone full hand gets the discard choice and no Continuar`
- `in a tie, a full hand chooses after Continuar`: the choice is refused before it and not in the view
- `two full hands in a tie choose one after the other, then the round starts once`
- `rare cards count down once across the hold`
- `a shown player who leaves drops off, and the last one leaving starts the round`
- `a tied full hand leaving during the hold doesn't start the round`
- `a player who joins during the hold plays the next round`
- `Continuar works under the host's pause, and the round starts paused`
- `under the host's pause, a tied full hand's choice waits for the resume`
- `Continuar is refused while card details are open`
- `ending the game during the hold clears it`
- `the held cards don't tell which defense came`, in `publicView` and `hostView`

Undo has no engine test: it restores the saved state whole, with no events, so nothing replays. Check it in the browser.

Existing tests that cross a round end with someone in last place gain one `closeLastPlaceCards`. Their expectations otherwise stay the same.

## Stories

- **`LastPlaceCards`:** one card, a face-down defense, the longest name and text, two, three, four and seven cards; the admin list with one, two and seven at 1440 and 960 px.
- **Moments:** held, still revealing (Continuar disabled), back from an undo (no replay, Continuar ready), paused by the host, card details open, and a face-down defense's details.
- **Animation:** one card, three, seven, and closing.

## Open questions

None.

## Risks

- Design hasn't played the motion, so the owner should watch the animation stories before the merge.
- With the shop on and nobody able to buy, the 0.3 s fade plays before the notice, so the first turn's clock starts about 0.3 s before the notice ends.
