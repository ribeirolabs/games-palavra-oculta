# Plan: fix-jogar-after-reload

## Goal

After a reload with a card's details open, Jogar is enabled when the card can be played, instead of grey until the card is reopened.

## Scope

- [screens.md](../scope/screens.md), Card details. [Owner decision](owner-decisions.md) 133: Jogar is greyed only while the card can't be played.
- [Roadmap task](roadmap/wave-9.md). No look, text or rule changes.

## Cause

The engine refuses every card while details are open, so `view.playable` is empty then. `useCardPlay` keeps the list from just before the details opened in React state, which a reload loses.

## Files owned

`src/engine/types.ts`, `src/engine/view.ts`, `src/engine/view.test.ts`, `src/screens/cardPlay.ts`, `src/screens/single/moments/cardDetails.stories.tsx`, `src/screens/admin/moments/cardDetails.stories.tsx`.

## Steps

1. **The field.** Add `HostView.openCardPlayable: boolean`: the open card is a face-up card in the turn player's hand, and they could play it now if its details were closed. It is filled in `hostView`, by asking `canPlayCard` about the same state with `cardDetails: null`. It is `false` when:
   - nothing is open;
   - the open card is waiting (a played Double or All or Nothing), pending or an attack;
   - the card is face down, so the field never hints at a defense;
   - the card is another player's, even a Cut In or Pressure they could play now;
   - the phase isn't `turn`.

   `playable` stays empty while details are open, as today. `publicView` doesn't get the field.

2. **`useCardPlay`.** Remove its state. `disabled` becomes `!view.openCardPlayable` or a host pause (`heldByHost`), which stays checked here. The field already covers a played card and a closed All or Nothing. When the button shows, `closedReason` and `play` don't change. Update the comment, which asks for a moment that stays mounted.
3. **Stories.** One in each card details file, mounted with a playable All or Nothing already open (`betGame`), finds Jogar enabled.

One difference: the answer is now read live, not remembered from when the details opened. Nothing the host can do with details open makes a card playable or not, apart from closing them, so this isn't visible.

## Tests

In `view.test.ts`, `describe("the open card can be played")`:

- when it could be with its details closed, while `playable` is empty;
- not with nothing open;
- not a played Double, even with another in hand;
- not a closed All or Nothing;
- not another player's card, with a Cut In and a Pressure they could play now;
- not a face-down card;
- not while another card waits for a full-hand choice;
- the answer is the same after the state goes through JSON, as a reload does.

## Checks

`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`, then `pnpm test:stories` on the two story files. Then code-reviewer, product-manager and rules-tester, in parallel.
