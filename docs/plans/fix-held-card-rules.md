# fix-held-card-rules

Owner decisions 221, 222 and 223. A held card is a streak or prize card with room in the hand (`isHeldCard`), shown until the host presses Continuar (`resolveIncomingCard` into the empty slot).

## Changes

1. **Last round waits (221).** `src/engine/actions/nextRound.ts`: move the `gameIsOver` check below the pending-card check, so the podium is refused while any card waits: a held card until Continuar, and a full-hand discard choice until it is made (cards.md, Hand rules: the choice waits and nothing else happens; product-manager's reading of 221, no last-round exception). Then the next `nextRound` shows the podium. Ending the game early still drops a waiting card (rules.md).
2. **Join waits (222).** `src/engine/actions/playerJoins.ts`: refuse while any card waits (`pendingCards` not empty) or the last-place cards are shown (`lastPlaceHold`), by the same "nothing else can happen".
3. **Rename (223).** `cardEarned.fullHand` becomes `waits` in `src/engine/types.ts`, `giveCard` (`src/engine/hand.ts`), `card-steal.ts`, `nextRound.ts` and every reader: `src/hooks/useRevealing.ts`, `src/animations/anim-earn-card.tsx` (its scene's own `fullHand`, which means "the discard choice", becomes `choice`), `src/animations/index.tsx`, the fixtures, tests and stories that build or check the event, and the plan docs that name the event field (`engine-incoming-card`, `getting-prize`, `foundation`, `getting-starting-hand`, `card-steal`, `anim-earn-card`, `engine-duplicate-defenses`). Done when `rg '\.fullHand\b|fullHand:|fullHand\?|\{ fullHand' src docs/plans/*.md docs/scope` finds only the hand constants below. Not renamed, since they mean a hand of three cards and not the event: the `ui-*.fullHand*` translation keys and local `fullHand` hand constants in tests, stories and fixtures. `docs/plans/roadmap*` and `owner-decisions.md` are the coordinator's.
4. **Scope.** `docs/scope/getting-cards.md`: in the held-card paragraph, on the last round the podium comes after Continuar or the discard choice, and a player joining at the round end waits for it; in the last-place paragraph, a join waits for its Continuar too.

The game menu's "Adicionar jogador" is disabled while a card waits or the last-place cards are shown, with the note "Só depois de Continuar" (`ui-game-menu.addCard`, `addBlocked: "card"` from `src/screens/gameMenu.ts`), and a `GameMenu` story for it. Seven older tests that joined during a hold or reached the podium past a waiting card now check the refusal.

## Tests

In `src/engine/getting/streak.hold.edge.test.ts`:

- "on the last round the podium waits for Continuar on a held card": last round, ana's last letter completes the word and her streak → `nextRound` refused; after Continuar the card is in her hand and `nextRound` gives the podium.
- "on the last round the podium waits for a full-hand choice": same with a full hand → `nextRound` refused until the choice is made.
- "a player joining at the round end waits for Continuar on a held card": round end with a held card → `playerJoins` refused; after Continuar it is allowed.
- "on the last round the podium waits for Continuar on a held prize card".
- "on the last round a letter that earns a streak and a prize card gives two Continuars before the podium".
- "a player joining at the round end waits for a full-hand choice", and "a player joining waits for Continuar on the last-place cards".

Every refusal is checked as the same `state` (`toBe`).

Existing tests that check `fullHand` now check `waits`.

## Checks

`pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`, and `pnpm test:stories` with the changed story files only that build the event or import the changed fixture `src/fixtures/fix-last-place-card-wait.ts`: `src/animations/{anim-earn-card,index,anim-shop,anim-discard,anim-last-place,turn-slide}.stories.tsx`, `src/components/idle.stories.tsx`, `src/components/LastPlaceCards/LastPlaceCards.stories.tsx`, `src/screens/{admin,single,tv}/moments/lastPlaceCards.stories.tsx`, `src/screens/single/moments/{incomingCard,roundEnd}.stories.tsx`. The engine guards change no screen: the admin and TV already show a waiting card at the round end.
