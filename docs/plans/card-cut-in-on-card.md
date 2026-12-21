# card-cut-in-on-card

## Goal

Once the turn player plays a card, nobody can cut in on that turn. The admin banner and the single-screen tabs disappear, and the texts say so.

## Scope

[cards.md](../scope/cards.md) (Cut In), and [owner decisions](owner-decisions.md) 64, 71, 106, 120 and 131.

## Files owned

From the roadmap: `src/engine/cards/cut-in.ts` and its tests, and `src/engine/actions/playCard.ts` (the Cut In condition).

**Not owned yet, needed:**

- `src/engine/actions/playCard.test.ts`: the test that asserts the old rule.
- `src/i18n/pt-BR/i18n-cards.ts`: `cut-in.when` only.
- `src/i18n/pt-BR/wire-cut-in.ts`: `untilFirstLetter` and `untilGuessOrPass` only.
- `src/screens/admin/moments/cutIn.tsx`: the comment above `CutIn` only.
- `src/screens/admin/moments/cutIn.stories.tsx`: two expected texts, the `AtLetterLimit` comment and one new story.
- `src/screens/single/moments/cutIn.stories.tsx`: one new story.

## Texts for the owner to approve

1. `cut-in.when`, in the card details
   - Today: "Na vez de outro jogador, antes da primeira letra."
   - Proposed: "Na vez de outro jogador, antes da primeira letra ou carta dele."
2. `untilFirstLetter`, in the admin banner
   - Today: "Só até a primeira letra de {name}"
   - Proposed: "Até a primeira letra ou carta de {name}"
3. `untilGuessOrPass`, in the admin banner when the turn player is at the wrong-letter limit
   - Today: "Até {name} chutar ou passar"
   - Proposed: "Até {name} jogar carta, chutar ou passar"

Notes:

- The third one goes stale too: a player at the limit can still play a card, and that closes the offer.
- Design checked the wording and measured the fit (`main/inbox/dev/card-cut-in-on-card.md`). The banner has about 345 px and the new texts need at most 257 px with a short name. Very long names are still cut, as today. "Quando" doesn't grow the TV band. Design already updated its frames and the `handoff.md` row on `main`.
- The texts leave out the Second Chance exception (decision 131), because it is rare and the banner has no room for it.

## Not included

- The translation keys keep their names, so `cutIn.tsx` changes only in a comment.
- Banned Letter's keys and the `CardTiming` comment belong to `banned-letter-cleanup`.

## Steps

1. **Rule.** In `src/engine/actions/playCard.ts`, the `outOfTurn` case of `inTime` also requires `state.turn.cardsPlayed === 0`. Its comment, and the header comment of `cut-in.ts`, say "first letter or card" and that Second Chance isn't counted. Change and add the tests below. Check with `pnpm test:run`.
2. **Texts and stories.** Change the three texts, the comment in `cutIn.tsx` and the stories. Check the stories in Storybook, then run the four checks in `AGENTS.md`.

## State

No new state or actions. `cardsPlayed` already goes up when a turn card is played, before its choice opens, and each new turn starts it at 0 (`turn.ts`). `hostView.cutIn` follows through `canPlayCard`.

Both screens already close by themselves: the admin banner needs `view.cutIn` to have someone, and the single screen builds its tabs and their keys from it.

## Tests

**Changed:**

- `playCard.test.ts`, "Cut In still works after the turn player played a card": becomes "no Cut In after the turn player played a card". With no letter, no guess and `cardsPlayed` 1, the state comes back unchanged.
- `cut-in.edge.test.ts`, "a missed Cut In leaves the turn player's All or Nothing and points alone, and their guess still triples": deleted. That order can't happen any more, and the `all-or-nothing` tests cover the triple.

**New, in `cut-in.edge.test.ts`,** each checking both `hostView(state).cutIn` and the refused or accepted play. Ana has the turn and Bruno holds Cut In, unless noted:

- Ana plays Double: closed. After she passes, it is open again on Bruno's turn for Carla, who also holds one.
- Ana plays Block on Carla, who has no defense: closed once the attack has landed. (While she chooses, the phase already refuses it.)
- Ana plays Curse on Carla, who holds Shield and leaves during the countdown: the card goes back to Ana's hand and the offer stays closed.
- Ana plays Double, misses the word and plays Second Chance: still closed, because Double closed it.

**Already covered:** open before any letter or card, and open after Second Chance saves a wrong guess with no card played (`cut-in.edge`, `cut-in.limit` and `playCard.test.ts`).

No existing test now passes for the wrong reason. The `double`, `all-or-nothing`, `guessWord.edge` and `view` tests that set a Cut In guess by hand over the turn player's Double or All or Nothing use a state play can't reach any more. They test scoring, so they stay.

## Stories

- **Admin `CutIn`:** `Offer` and `AtLetterLimit` expect the new texts. New `AfterCard`, with `cardsPlayed: 1`: no "Davi pode usar Fura-fila".
- **Single `CutIn`:** new `AfterCard`, the same as `AfterFirstLetter` but with `cardsPlayed: 1`: no tab.
- **`Position` and `BannedLetter`, admin and single:** no edits. Davi's offer used to come back when the pick ended, and now it doesn't. No story asserts it.

## Risks

- **Target leaves:** the attack card goes back to the turn player's hand (screens.md), and the offer stays closed. `product-manager` settled it under decision 106: she did play a card. Only an undo or Cancelar, which restore the earlier state, bring the offer back.
- **Conflict:** `ui-admin-smaller` owns the admin banner and the `cutIn` stories. Whichever merges second resolves a few lines, and checks that the new texts fit the new banner.
