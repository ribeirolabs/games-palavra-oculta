# Plan: ui-double-waiting

## Goal

A played Double stays in the turn player's hand, lifted, with a gold "×2" or "×4", until it scores or is lost. The TV, the single screen and the host panel show it.

## Scope

- [cards.md](../scope/cards.md): Double. [screens.md](../scope/screens.md): "Clicking any card opens a modal".
- [Owner decisions](owner-decisions.md) 105 to 108, 133 and 136.
- Design: `tv-double-waiting`, `tv-double-waiting-two` and, for the host panel, `host-panel-responsive-double`. It replaces the sizes and layout of `host-panel-double-waiting`. The answers are in `inbox/dev/ui-double-waiting.md`.

The state comes from [engine-double-waiting](engine-double-waiting.md): `PublicPlayer.waitingDouble`, the `waiting` card details and `PublicView.lastCard`.

## Files owned

Stories beside a file are included. `C/`, `S/` and `AN/` are the roadmap's abbreviations.

- **Stage:** `C/DoubleBadge/` (new), `C/StageFooter/`, `S/moment.ts`, `S/single/SingleScreen.tsx` (not its stories), `S/single/moments/cardDetails.tsx` (Jogar only), `S/single/moments/cardPlay.stories.tsx` (`PlaysDouble` only), `S/single/moments/doubleWaiting.stories.tsx` (new), `S/tv/TvScreen.tsx`
- **Old-hand copy and wells:** `AN/anim-letter.tsx` (its `Before` copy only), `AN/anim-earn-card.tsx` (the landing well only), `AN/index.tsx` (`useHiddenCards` only)
- **Host panel:** `C/AdminTurn/`, `C/PlayerPanel/`, `S/admin/moments/turn.tsx`, `S/admin/AdminScreen.tsx` (`onCardClick` only), `S/undo.ts`, `src/i18n/pt-BR/ui-double-waiting.ts` (new)

**Depends on:** engine-double-waiting, wire-card-play, ui-admin-smaller, wire-game-menu.

**Overlaps:** `ui-single-paused` asks for `cardPlay.stories.tsx` too, but for its `Paused` story. `anim-shop-skip` edits another line of `AN/index.tsx`. Neither blocks.

## Not included

- **Movement**, which is `anim-double`. Until it merges, the card appears already lifted when played, and disappears without flying or dropping when used or lost. A right word guess goes straight to the round end.
- The target and steal pickers and the countdown, where design adds nothing.

## Steps

### 1. Stage

- **`DoubleBadge`** takes `times` and has a stage and a panel size, with the theme's golds (`gold-260` to `gold-510`, text `gold-890`). On the stage it is an 84×56 px pill with a 3 px ink border and `shadow-drop-4`, in Share 700 at 38 px.
- **`HandSlots`** gets `waiting`. The Double stays in well `slot`, lifted 28 px with the empty well under it. The badge sits at right −22, top −22, outside the card's overflow. Held cards fill the other wells in order.
- **Two waiting** draw a second card behind, 16 px right and 14 px up, with one "×4". Three, after two steals, still draw one card behind, with "×8".
- **One helper**, `wells.ts` in `C/StageFooter/`, maps a hand index to its well. `anim-earn-card` uses it, so a stolen card lands in the right well. `useHiddenCards` skips the waiting card, which may be the last one in the footer.
- **For `anim-double`:** the pile and `DoubleBadge` each get a `data-part` name, like the other parts animations look for.
- **Old hand:** `anim-letter`'s `Before` copy passes `waiting` too, or the card would jump during a letter.
- **Clicks:** `onCardClick` takes an index or `"waiting"`, so held cards keep their own index. One helper in `moment.ts` turns either into `CardDetails`.
- **Jogar** on the waiting card's details is shown but always disabled (decision 133), even when another Dobro in hand could be played.
- **Typing a word guess:** the waiting card and its badge stay lit above the scrim and the held cards darken. Raise it only while `dimmed`: in the position and letter picks it stays under the backdrop with the rest.
- **The TV's side panels don't change.** Only the turn player can have a Double waiting, and their hand is in the footer.
- **Check:** both TV frames at 1920×1080, and the single screen at 1440×900.

### 2. Host panel

- **`AdminTurn`** draws the waiting card in its slot among the held ones, raised 8 px, with a disabled "Esperando" button. The row gets a 14 px top margin. It shows even when no card is held. A second Double only changes the badge.
- **The panel badge** is 24 px tall, with 8 px side padding, a 2 px border and Share 700 at 16 px. It sits on the card at right −8, top −10, and also before "Vale N".
- **The letters' title row** reads "Pediu uma letra", "Letra vale" (15 px) with its badge, then the legend at the right edge. When they don't fit, only the legend drops to a second line, still at the right.
- **The hint** becomes "Dobro vale na próxima letra ou palavra", the same with two, while one waits.
- **The player's row** draws it as a plain card in its slot, with no badge, and a click opens its details.
- **Undo** reads "Desfazer · Dobro": `undoDetail` names `lastCard` after a `playCard`. This also names the other cards that resolve at once, as [wire-undo](wire-undo.md) Q1 settled.
- **Check:** the host frame at 1440×900, and the center at 460 and 640 px wide.

After each step, run the four checks in AGENTS.md.

## Stories

- **`DoubleBadge`:** both sizes, with ×2, ×4 and ×8.
- **`StageFooter`:** one, two, the middle slot, no other card, beside a second Dobro in hand, and while typing. Clicks send the right index, or `"waiting"`.
- **`TvScreen` and `doubleWaiting` (single):** one and two waiting, and under the position pick. On the single screen, its details show Jogar disabled, also with a second Dobro in hand.
- **`PlaysDouble`:** after Jogar the footer still has Dobro, lifted with "×2". The shared `plays()` check that the card left doesn't apply to it.
- **`AdminTurn`:** one, two, with no other card, paused, and narrow with the legend on its second line.
- **`AdminScreen`:** the player's row, its click, and "Desfazer · Dobro".
- **`PlayerPanel`:** the admin row with a waiting Double.
- **`Animations/Letter`:** the old hand keeps the waiting card until the letter shows its result.
- **`Animations/EarnCard`:** a stolen card lands in its well beside a waiting Double in the first and the last slot.

## Risks and questions

- The owner approved the host text and the page `host-panel-responsive-double` (2026-12-20).
- **The lifted card may be covered.** Its top and badge leave the well, so check that the footer's diagonal and the Cut In tabs don't hide them.
- No open questions.
