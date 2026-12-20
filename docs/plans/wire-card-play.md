# Plan: wire-card-play

## Goal

On the single screen, the host opens a card with Cartas or a click, reads it with the time stopped, and plays it with the gold "Jogar". Cards that need a choice then open their own pick.

## Scope

- [cards.md](../scope/cards.md): hand rules, card list.
- [screens.md](../scope/screens.md): card details, "Disabled, not hidden", single-screen layout.
- Design: `single-screen` "Carta aberta, antes de jogar", and `single-screen-control-line`.

## Decision: change `cardDetails.tsx`, no `cardPlay.tsx`

The design draws no Cartas panel, only the card details with "Jogar" in the control line. Those details are the engine's `cardDetails`, the only state that stops the timer for an open card. A separate view in `cardPlay.tsx` would leave the timer running, or sit on top of the details with a second "Fechar" and Esc handler.

So the details moment gets Jogar, and Cartas opens the details. Cards opened from the footer get Jogar too.

This already meets the Cut In requirement: while details are open, `view.cutIn` is empty and `isCovered` is true, so the tabs and keys 4 to 9 are off. The `"cardPlay"` panel value has no use left.

## Files owned

- `src/screens/single/moments/turn.tsx` (what the Cartas action opens, only)
- `src/screens/single/moments/cardDetails.tsx` (exists, not on the roadmap's list)
- `src/screens/single/TurnControls.tsx` (exists, not on the list; only removes the comment that promises digit chips)
- `src/screens/moment.ts` (exists, not on the list; remove `"cardPlay"` from `Panel`)
- `src/screens/single/moments/cardPlay.stories.tsx` (new)

No other wave-7 task lists these files. The roadmap also names `S/single/moments/cardPlay.tsx`, which is never created. Once the plan is approved, the session in `main/` updates the task's Goal, files and "Done when" ("with a card open" instead of "with Cartas open", and no digit chips), and removes the "Jogar on an open card" follow-up.

## Not included

- **New keyboard shortcuts or key hints** (owner, 2026-12-20): no 1 to 3 for the cards and no Enter for Jogar, even where the design draws them. Keys that already work, such as Esc for Fechar, stay.
- Engine changes or new text. "Jogar" reuses `ui-admin-turn-controls.play`.
- "Usar" for Second Chance: Jogar shows only in the `turn` phase.
- Jogar on another player's card. Cut In keeps its tabs.
- The defense countdown (`wire-reaction`).
- `HeldControls` in `SingleScreen.tsx`: it keeps passing a no-op `onCards`, so that prop doesn't change.

## Steps

### 1. Jogar on an open card

`cardDetails.tsx`:

- **Shown** when the phase is `turn` and the open card is a face-up hand card of the turn player. A face-down defense gets no Jogar, as in `AdminTurn`.
- **Enabled** when the card was playable just before it opened and no `heldByHost` reason is on. Otherwise it is disabled.
- **What was playable:** `view.playable` is empty while details are open, and engine tests pin that. `CardDetailsMoment` is always mounted, so it keeps the last `view.playable` seen with `cardDetails === null`, set during render as `useBeforeLetter` does.
- **Playing** dispatches `closeCardDetails`, then `playCard`, because the engine refuses `playCard` while details are open. Closing adds no history entry, so one undo, or Cancelar in a pick, takes the card back.
- **Look:** "Jogar" is `gold`, before "Fechar", which becomes `neutral` (grey frame). The status drops `tone: "quiet"`, so the card's name is large, as in the reference.

Check: in `pnpm dev`, click a footer card, then Jogar. The card plays, and Ctrl Z gives it back.

### 2. Cartas

- **`turn.tsx`:** Cartas calls `onCardClick` with the turn player's first playable slot, instead of `setPanel("cardPlay")`. The other cards open with a click in the footer.
- **`TurnControls.tsx`:** Cartas keeps its look and disabled rule, with no chips. Remove the comment that points to this task.
- **`moment.ts`:** `Panel` becomes `"guess" | null`.

Check: in `pnpm dev`, Cartas opens a card before the first letter, and is disabled after it.

## Tests

No rule changes, so no new engine tests. `view.test.ts` already covers the empty `playable` while details are open. The stories' `play` functions check the wiring.

## Stories

New `Screens/Single/CardPlay`. Every action goes through `reduce`, and each story starts with no card open, because Jogar relies on what was playable before the card opened. The file has one small harness for this: the state in `useState`, and a `dispatch` that runs `reduce` with a fixed `now` and seed and also records the actions. `SingleScreen.stories.tsx` has a similar one to follow (line 529).

`pnpm test:run` doesn't run these `play` functions. The implementer runs them in Storybook and reports the result.

- **FaceDownDefense:** a footer click opens it. It has no Jogar, and its id isn't in the DOM.
- **CartasClick:** Cut In, then Double. Cartas opens Double, and has no chips.
- **PlaysAtOnce:** Double, Extra Life, All or Nothing (1 round point, over half the word hidden) and Pressure, one story each. Jogar plays the card and it leaves the hand.
- **RemoveLetters:** both cards. One and three more letters show as removed on the alphabet.
- **OpensPick:** Block, X-Ray and Card Steal, one story each. Each opens its pick, and finishing it applies the card.
- **NotPlayable:** the turn player's own Cut In, next to a Double. Jogar is disabled.
- **AfterALetter** and **Paused:** Cartas is disabled. A footer click opens the card, with Jogar disabled.
- **TimeAtZero:** no Cartas.
- **OtherPlayersCard:** no Jogar.
- **CutInHidden:** Davi holds Cut In. With a card open, his tab is gone and 4 to 9 send nothing. After Esc, the tab is back and 4 works.
- **UnderMenu:** with the menu over the open card, Jogar can't be used.

Attacked players hold no defense. The existing `CardDetails`, `CutIn` and `Single` stories must still pass.

## Risks and questions

- **Reload with a card open.** The remembered list starts empty, so Jogar stays grey until the host closes and reopens the card. A full fix needs a new `HostView` field, which is a separate types task.
- **Two dispatches.** `useGame` runs them as two queued transactions. Stories don't use Dexie, so check by hand in `pnpm dev`: Jogar plays the card, one Ctrl Z returns it to the hand with no card open, and the time runs again.
- **Attacks on a player with a defense** reach a countdown the single screen doesn't draw until `wire-reaction` merges.
- **Time at zero.** The line has no Cartas, as designed, but a card opened from the footer can still be played. This follows rules.md: at zero nothing happens by itself, and the host passes the turn. Decision 71 says the same for Cut In.
- **Only defenses in the hand.** Cartas is disabled, as with any hand that can't be played. A footer click still opens a card.
- **Paused.** `ui-single-paused` removes Cartas from the paused line, so it will change the Paused story.

**Cartas (owner, 2026-12-20):** the scope and design don't say what clicking it does. It opens the first card that can be played now. The owner was shown this choice and the alternative (a panel to choose a card) and asked only for the shortcuts to go.
