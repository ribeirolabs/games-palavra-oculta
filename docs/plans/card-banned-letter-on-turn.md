# card-banned-letter-on-turn

## Goal

The turn player can play Banned Letter on her own turn, before her first letter or word guess. She picks the letter and her turn goes on. The pause after a miss now offers only Second Chance.

## Scope

- [cards.md, Hand rules](../scope/cards.md#hand-rules): turn cards, with Second Chance as the only after-miss card.
- [cards.md, Card list](../scope/cards.md#card-list), Banned Letter: "Played on your turn, before any letter or word guess, like other cards (owner decision 117). Choose a letter nobody has called or banned yet (owner decision 118). No other player can call it until your next turn would start, or until the round ends."
- Owner decisions 117 (replaces the Banned Letter part of 23), 118 and 19 (a removed letter "can't be called or banned"), in [owner-decisions.md](owner-decisions.md). Decision 23 still holds for Second Chance: it isn't offered after a miss that puts the player out.

## Files owned

- `src/engine/cards/banned-letter.ts`, `banned-letter.test.ts`, `banned-letter.edge.test.ts`
- `src/engine/afterMiss.ts` and its tests (`afterMiss.test.ts`, `afterMiss.edge.test.ts`): the Banned Letter offer only
- The other engine tests that play Banned Letter after a miss: `src/engine/actions/playCard.test.ts`, `src/engine/actions/declineAfterMiss.test.ts`, `src/engine/cards/second-chance.test.ts`, `src/engine/cards/second-chance.edge.test.ts` (their Banned Letter fakes and the tests built on them only)

`afterMiss.ts` itself needs no code change: it offers only cards whose `timing` is `"afterMiss"`, so Banned Letter drops out of the pause once its timing becomes `"turn"`.

## Not included

- The card's text and the after-miss UI that still shows Banned Letter. A separate roadmap task covers them (Q2).
- The admin Jogar for Banned Letter, which belongs to wire-admin-card-play. On the single screen, Jogar picks it up on its own through `hostView(state).playable`.
- Changing when the other turn cards can be played (Q1).

## Steps

1. **Make the card a turn card.** In `banned-letter.ts`:
   - Set `timing: "turn"`.
   - In `canPlay`, also require `state.turn?.lettersCalled === 0 && state.turn.guesses === 0` (Q1).
   - In `play`, return the state with the new ban instead of `passTheTurn(next, meta.now)`, and drop the `passTheTurn` import.
   - Update the doc comment.
   - In the same commit, update the expectations in the card's two test files that break, so the suite stays green. Step 2 then rewrites those tests properly.
   - Check: `pnpm typecheck && pnpm test:run src/engine/cards/banned-letter`.
2. **The card's tests.** Rewrite `banned-letter.test.ts` and `banned-letter.edge.test.ts` as listed under Tests.
   - `choosing()` plays the card straight away, with no miss first.
   - The tests that counted on the ban passing the turn get one extra `pass`.
   - The after-miss and "holding both" tests become the new tests, or are deleted as listed.
   - Check: `pnpm test:run src/engine/cards/banned-letter`.
3. **Clean up the fake-based after-miss tests.** These still pass after step 1, because their fakes don't use the real card, but some of them describe a rule that no longer exists. Keep a fake `banned-letter` only where a rewritten test still needs that second card; delete it everywhere else.
   - `playCard.test.ts`: keep the fake, with timing `"turn"`: "Banned Letter waits for its letter" moves to a normal turn (`holding`) and still needs a `needs: "letter"` card. Delete "only the offered card" and "after Second Chance, the other after-miss card waits for the next miss".
   - `afterMiss.test.ts`: delete the fake and "offers Second Chance and Banned Letter in one pause". The real-card test in `banned-letter.test.ts` covers that rule now. "doesn't offer a card its own rule refuses" uses Second Chance alone (`allowed["second-chance"] = false` → `null`).
   - `afterMiss.edge.test.ts`: delete the fake and the three "holding both" tests (lines 121, 132 and 144). "a miss that puts a player holding both cards out opens nothing" becomes the Second Chance-only "a miss that puts the player out opens nothing". In the determinism test, the hand becomes `["second-chance"]` and the card details use index 0.
   - `declineAfterMiss.test.ts`: delete the fake. Rename "closes the pause for both cards when one is played" to "playing the card closes the pause", with a hand of `["second-chance"]` and an empty hand expected.
   - `second-chance.test.ts`: delete the fake and "holding both, the player picks one".
   - `second-chance.edge.test.ts`: delete the fake. The test "…offers nothing, even holding Banned Letter" holds only Second Chance, drops "even holding Banned Letter" from its name and expects an empty hand.
   - Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

- `bannedLetter.timing`: `"afterMiss"` becomes `"turn"`. Because of this, `playCard` counts it in `turn.cardsPlayed` and `hostView().playable` lists it on the turn.
- `bannedLetter.canPlay`: adds the "no letter or guess yet this turn" check.
- `bannedLetter.play`: no longer passes the turn.
- No new types or actions.

## Tests

All tests are in `banned-letter.test.ts` unless marked (edge). Starting state: "pão de queijo", ana's turn with `lettersCalled: 0, guesses: 0`, ana holding Banned Letter, turn timer started at 0.

**What changes**

- **Banned Letter is a turn card:** the definition has `timing: "turn"`, `needs: "letter"`, `type: "attack"`.
- **Banned Letter is played before any letter or word guess:** ana plays it → `choosingLetter`, hand empty, `cardsPlayed` 1, and `hostView().playable` listed it beforehand.
- **After the letter is chosen the turn goes on:** ana (streak 2) bans B → phase `turn`, `turn.player` ana, streak still 2, `banned` `[B:ana]`, and her `callLetter("E")` then scores.
- **Playing Banned Letter leaves the turn timer running:** play at 10 s and ban B → `turnTimer` is the same as before the card was played (id, owner ana, `endsAt` 60000). The old `passTheTurn` restarted it.
- **Banned Letter is refused after a letter:** after ana's correct E (`lettersCalled` 1) → `playCard` returns the same state and `playable` doesn't list it.
- **Banned Letter is refused after a word guess:** with `guesses: 1` → refused.
- **Banned Letter is refused after Second Chance saved a miss:** ana misses Z and plays Second Chance → `playCard(banned-letter)` is refused.
- **Banned Letter is refused outside your own turn:** bruno, holding it on ana's turn → refused.

**The pause after a miss**

- **The pause after a miss offers only Second Chance:** holding both, ana misses Z → `afterMiss` with `cards: ["second-chance"]`, and Banned Letter is refused in that pause.
- **Holding only Banned Letter, a miss opens no pause:** ana misses Z → bruno's turn, card still in hand.
- (edge) **A miss that puts the player out doesn't offer Second Chance (decision 23):** ana holds Second Chance and Banned Letter with `wrongGuesses: 1`, and her guess is judged wrong → phase `turn`, bruno's turn, no `afterMiss` pause reason, both cards still in hand. This replaces "…offers neither after-miss card".

**Who can call the banned letter, and when the ban lifts**

- **Other players can't call it:** ana bans B and passes → bruno's `callLetter("B")` returns the same state.
- **The banner can call her own banned letter the same turn:** ana bans E and calls E → revealed, scores 2 (callLetter's `b.by !== player`).
- **The ban ends when your next turn starts:** ban, then pass three times (bruno 1, carla 1, ana `[]`).
- **The ban ends when your turn would start, even if a card takes it:** the existing Block fake test, with one more pass.
- **The ban ends with the round:** the existing `newRound` test, unchanged in substance.

**Which letters can be banned**

- **An already-banned letter can't be banned again (decision 118):** with `banned: [Q:carla]`, `chooseLetter("Q")` returns the same state and the choice stays open. This renames the existing "a letter someone else banned is refused".
- **Already-called and removed letters are refused:** the existing tests. The setup sets `round.called: ["Z"]` (or `removed: ["K"]`) directly, since the card can no longer follow a letter on the same turn. Keep the removed-letter refusal (decision 19; Q3). (edge) "a letter already revealed in the word is refused" sets `called: ["E"]`, `revealed: [5, 9]` the same way.
- **Can't be played when no letter is left to ban:** the existing `canPlay` false test.
- **Defense cards can't stop it:** the existing test, minus the turn passing.

**Interactions with other cards and players (edge)**

- (edge) **Banned Letter after a Double keeps the Double waiting:** ana plays the real `double`, then Banned Letter, bans B → the Double effect is still unspent, and her next correct letter scores ×2.
- (edge) **Banned Letter after another player's missed Cut In:** a missed Cut In leaves `lettersCalled` and `guesses` at 0 → ana can still play it.
- (edge) **Two bans in one turn both lift at the banner's next turn:** ana bans B, gets a copy back in hand (state edit), bans C → `[B:ana, C:ana]`, then `[]` when ana's turn comes round.
- (edge) **Two bans by different players each lift at their own seat:** reworked with ana ban, pass, bruno ban, passes.
- (edge) **The second banner can't ban the first one's letter:** reworked the same way.
- (edge) **The host's pause refuses the card on the turn and holds the letter choice:** replaces the version that played it in the after-miss pause.

**Kept and deleted (edge)**

- (edge) These existing tests stay, with `choosing()` and the pass counts updated:
  - an out banner's seat;
  - the Block taking her turn;
  - the banner leaving;
  - leaving while choosing;
  - everyone else out (the ban lifts on the pass that comes straight back);
  - two players;
  - peeking;
  - card details and a full-hand choice holding the choice;
  - determinism.
- (edge) Delete:
  - "holding both, moving on…";
  - "holding both, Banned Letter can't be played after Second Chance…";
  - "isn't offered when the missed letter was the last free one".

  The rules they tested are gone, or are covered above.

## Risks and questions

- **Q1 (owner, open): what does "before any letter or word guess" mean for the other turn cards?** The roadmap and this plan refuse Banned Letter once the turn has called any letter, even a correct one, or made a word guess. Decision 117 quotes the owner: "before a guess at the start of your turn … the same for all other cards except the second chance." The engine reads the same scope words differently today. `playCard.ts` `inTime("turn")` and the test "a card can be played between correct letters" let every other turn card be played between correct letters (engine-play-card's plan). Two choices:
  - (a) All turn cards are start-of-turn only. Then this check belongs in `inTime` in `playCard.ts`, which this task doesn't own. That needs a new roadmap task, and this task's own check in `canPlay` would go.
  - (b) Only Banned Letter is limited. Or it should match the others and be playable between correct letters: then drop the `canPlay` check.

  The steps don't change much either way. Only where the check lives, and one or two tests, change.

- **Q2 (main session):** the main session is raising a separate roadmap task for the stale Banned Letter text and UI. These files stay out of this plan:
  - `src/i18n/pt-BR/i18n-cards.ts`: `banned-letter.short` and `.when` say "No fim da sua vez, depois de um erro.", which is now wrong.
  - `C/AfterMissPrompt/` and its stories.
  - `S/single/moments/fallbacks.stories.tsx`.
  - The stale comment in `src/engine/types.ts` (about line 72).
- **Q3 (owner): may a letter removed by Remove 1 Letter or Remove 3 Letters be banned?** Owner decision 19 already says a removed letter "can't be called or banned", and `free()` in the card cites it. So this looks answered already. The plan keeps the refusal. Only an owner reversal of decision 19 would change it.
- **Risk: the turn timer runs while the letter is picked**, as with X-Ray. Before, the card was played in a stopped pause. At zero, `passTurn` is refused while choosing, so the host picks a letter or cancels with undo (decision 110). That is the generic picker behavior, so this task adds nothing for it.
