# engine-turn-cards-first

**Goal:** A player can play cards only before their first letter or word guess of the turn. After any guess, even a correct letter or one saved by Second Chance, the admin's Jogar buttons and the single screen's Cartas button turn grey until their next turn.

**Scope:** [cards.md, Hand rules](../scope/cards.md#hand-rules), owner decisions 120, 117, 106 and 64 in [owner-decisions.md](owner-decisions.md), and the [roadmap task](roadmap/wave-6.md#engine-turn-cards-first).

## Files owned

- `src/engine/actions/playCard.ts` and `playCard.test.ts`
- `src/engine/view.test.ts`
- `src/engine/cards/extra-life.edge.test.ts`
- Found by this plan, as the roadmap allows for tests: `src/engine/cards/all-or-nothing.edge.test.ts` and `src/engine/cards/banned-letter.edge.test.ts`

- `src/screens/single/TurnControls.tsx` (the `cards` action only), for step 4, approved by the owner with this plan

**Also owned, for the base turn's `lettersCalled` only (step 1):** 12 story files and one story fixture. They set up a turn with `lettersCalled: 1` and then need a playable turn card. Storybook isn't part of the checks, so no command would report the break.

## Not included

- Closing Cut In once the turn player plays a card. That is `card-cut-in-on-card`.
- Banned Letter's outdated card text and the outdated `CardTiming` comment in `types.ts`. Both belong to `banned-letter-cleanup`.
- `banned-letter.test.ts` stays untouched, because `engine-ban-everyone` is editing it.

## Steps

### 1. Start the stories before the first letter

In each file below, change the base turn's `lettersCalled: 1` to `0`. This is valid under the old rule too, so the stories work before and after step 2.

- These play a turn card through `reduce`, and their pick would no longer open:
  - `bannedLetter.stories.tsx`, `position.stories.tsx` and `target.stories.tsx`, each in `src/screens/admin/moments/`, `src/screens/single/moments/` and `src/screens/tv/moments/`
  - `src/fixtures/wire-card-steal.ts`, used by the three `steal` stories
  - `src/screens/admin/AdminScreen.stories.tsx`, for `PlayBlock` to `PlayBannedLetter`
- These would only lose the Cartas button, and no check would fail. They are worth fixing but optional:
  - `src/screens/single/SingleScreen.stories.tsx`
  - `src/screens/single/moments/undo.stories.tsx`, whose `LongLabel` checks that the fullest control line fits

Leave every other story at `1`. The `cardDetails` and admin `undo` stories don't need a playable card, and at `0` Davi's Cut In offer would appear in them.

**Check:** open every story in these files and the three `steal` files. Their interactions pass and the picks open.

### 2. Change the rule

In `inTime`, case `"turn"` also requires `lettersCalled === 0` and `guesses === 0` on the turn. Replace its comment, which states the old rule. `hostView.playable` follows through `canPlayCard`. Update the eight tests that fail, as listed under Tests.

**Check:** `pnpm test:run` passes.

### 3. Repair the tests that stopped proving their rule, and add the new cases

Some refusals still pass, but only because a letter or guess came first. They are in `all-or-nothing.edge.test.ts` and in the `playCard.test.ts` case to delete.

**Check:** `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`. Then remove each half of the condition in turn and confirm that a test fails each time.

### 4. Grey out Cartas instead of hiding it

Owner, approving this plan: something present but not available is disabled, not hidden, because hiding it says you don't have it anymore. So in `TurnControls.tsx` Cartas shows whenever the turn player's hand isn't empty, face-down defenses included. It is disabled while the game is locked (as today) or when no card in the hand is playable. With an empty hand it stays hidden. The line at time zero is unchanged: it has no Cartas today.

Design answer (decisions 35 and 133): in `src/components/HostControls/variants.ts`, every disabled text button gets `opacity-60` too, as `single-screen-control-line.html` draws in "Cartas indisponível".

**Check:** the stories below, and the line still fits with the longest labels (`LongLabel`).

## State

No new types, actions or state. `TurnState` already counts both: `lettersCalled` goes up on right and wrong letters, and `guesses` on the turn player's word guesses. A Cut In miss changes neither, and neither does an X-Ray. No `canPlay` becomes dead code: All or Nothing's "only one at a time" check still matters for a second copy stolen before the first guess.

## Tests

`playCard.test.ts`

- "a card can be played between correct letters" becomes "no turn card after a correct letter": with `lettersCalled: 2`, Double returns the same state.
- "cards can be played again after Second Chance keeps the turn" becomes "no turn card after Second Chance keeps the turn". After a saved wrong letter (`lettersCalled: 1`), Double is refused. After a saved wrong word guess (`lettersCalled: 0, guesses: 1`), it is refused too. The second case is the one that proves the `guesses` half.
- "canPlayCard agrees with the action": the `lettersCalled: 2` state moves to the refused list, and a `guesses: 1` state joins it.
- Delete "a card played between letters doesn't reopen Cut In". The card is now refused, so what is left repeats "no Cut In after the first letter".
- The Cut In tests stay as they are, including the one for decision 64.

`view.test.ts`

- "cards stay playable between correct letters" becomes "no turn card is playable after a letter or a word guess": `playable` is empty with `lettersCalled: 2`, and with `guesses: 1`.

`extra-life.edge.test.ts` (real cards)

- "can be played between correct letters" becomes "can't be played after a correct letter, and can again on the next turn". After A, Extra Life isn't in `playable` and playing it returns the same state. After the turn goes all the way round the table (three passes, with `aroundTheTable(pass(s))`), it is playable and raises her limit to 3.
- New, "an X-Ray doesn't count as a letter": ana holds X-Ray and Extra Life, and plays X-Ray on a hidden position. `lettersCalled` is still 0 and Extra Life can still be played.

`banned-letter.edge.test.ts` (its last owner, `card-banned-letter-on-turn`, has merged). Each new case first asserts that Banned Letter is playable in the same state before the guess, and keeps a hidden letter to ban.

- New, "can't be played after a correct letter": ana calls E. Banned Letter isn't in `hostView(...).playable`, and playing it returns the same state.
- New, "can't be played after a wrong word guess saved by Second Chance": ana holds both cards, misses a guess that isn't her last allowed one and plays Second Chance. It is still her turn, and Banned Letter is refused in the same two ways.
- Playing it before the first guess is already covered by "is played on your turn", and after another player's missed Cut In by its own test in this file.

`all-or-nothing.edge.test.ts`

- "on a 7-letter word…": build two fresh turns on "abacate" instead of calling letters. With A shown and 3 round points, the card is playable, and a correct guess still adds 24. With A and B shown and 4 round points, it is refused by the half-hidden limit.
- "in a phrase…": do the same on "pão de queijo". With O, E and A shown and 5 round points it is playable, and the unaccented guess still adds 36. With P shown too, it is refused.
- "a second copy…" becomes "a second copy can be played on a later turn, once a point is earned again". After the miss and Second Chance, give her the second copy and set a fresh turn for ana, as `anaAgain` does in `all-or-nothing.test.ts`. It is refused with 0 round points and playable with 1, set directly on the player, since calling a letter would now refuse the card.

Two assertions now have a second reason to pass and need no change, because another test proves their rule at `lettersCalled: 0`: Double during a waiting full-hand choice in `resume.test.ts`, and Banned Letter during the pause after a miss in `banned-letter.test.ts`.

## Stories

In `SingleScreen.stories.tsx`: one story after a correct letter, with playable-type cards in hand. Its play finds Cartas and checks that it is disabled. If an existing story already has an empty hand, check there that Cartas is absent; otherwise add it to the new story's file.

## Risks

- **Merge conflicts:** `ui-admin-smaller` edits the admin screen and position stories, and `banned-letter-cleanup` may edit the admin Banned Letter stories. Each edit here is one digit, so conflicts are small.
- **Cut In in four stories:** Davi holds Cut In in the admin and single `position` and `bannedLetter` stories. With no letter called, his Cut In offer shows once the pick ends and the turn resumes. That is correct today, and `card-cut-in-on-card` will remove it.
