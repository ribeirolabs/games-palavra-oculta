# Plan: double-whole-turn

## Goal

Once played, Double doubles every point the player makes until that turn ends. Points made earlier in the turn stay as they were, and the card stays lifted in the hand until the turn is over.

## Scope

- [cards.md](../scope/cards.md): the paragraph on Double's turn, and the Double and X-Ray rows. [screens.md](../scope/screens.md), "Word value". Step 2 edits both files.
- [rules.md](../scope/rules.md), Scoring, stays correct.
- [Owner decisions](owner-decisions.md) 22, 59, 105, 107, 108, 109 and 150, and the new one of 2026-12-20.
- Design: `tv-double-full-hand` and `host-panel-double-full-hand` in `docs/design/screens/`, and the progress notes in `inbox/design/round-end-double.md`.

## Files owned

- `src/engine/cards/double.ts`, `x-ray.ts`, and `src/engine/types.ts` (comments only)
- Engine tests: the four `cards/double*.test.ts`, both `cards/x-ray*.test.ts`, `cards/second-chance.edge`, `cards/all-or-nothing.edge`, `actions/callLetter.edge`, `actions/playCard.edge`, `view`, `view.edge`, `roundPoints`, `roundPoints.edge`, and any other that `pnpm test:run` flags for stating the old rule
- `src/components/StageFooter/`, `AdminTurn/`, `PlayerPanel/`, `Card/` (the name's size) and `DoubleBadge` (comment only)
- `src/animations/`: `anim-letter.tsx`, `anim-earn-card.tsx`, `anim-card-play.tsx`, `anim-ban-letter.tsx`, `anim-cancel-play.tsx`, `motion.ts`, `anim-double.tsx`, and their stories
- `src/animations/anim-remove-letters.tsx` and its story. It merged after this plan was written and, like the other played cards, has to take off from the old place. `anim-double.tsx` was comments only, but the scene of another Double played from a hand of four runs there.
- `src/screens/admin/AdminScreen.stories.tsx`: its Double story opened the card from the player's row, which no longer shows it.
- `src/animations/anim-attack-open.stories.tsx`: a story for an attack played from four places. That scene merged after this plan was written and runs in `anim-card-play.tsx`.
- `src/hooks/useBeforeLetter.ts`, `src/fixtures/anim-double.ts`
- `src/i18n/pt-BR/i18n-cards.ts` (Double only), `ui-double-waiting.ts`
- `docs/scope/cards.md`, `docs/scope/screens.md`

## Not included

- Showing Double's points at the round end (`round-end-double`). It will need the engine to record how many letter points came from Double.
- `docs/design/`, which belongs to the design session.

## Design approved by the owner

The owner approved these on 2026-12-20, see `inbox/dev/round-end-double.md`:

- the four places and the host's player row (step 1);
- the badge pop (step 3);
- `double.short`, `double.effect`, "Valendo" and the hint (step 4).

Design already settled how the places move and when the badge pops: `inbox/dev/round-end-double.md`, "How the places move between three and four" ("the motion answer" below).

## State

No type, action or save changes. A Double is still an effect on the player, and only the moment it's removed changes.

## Steps

### 1. A fourth place, in its own commit

A played Double has left the hand, so it doesn't count toward the 3 cards. Until now a letter removed it before any card was earned. Now a player with two held cards and an active Double can earn or steal a third, and the footer and `AdminTurn` draw only three places. All active Doubles share one place, so four places are the most.

- **`wells.ts`:** one helper returns the number of places: 4 with three held cards beside an active Double, otherwise 3.
- **Footer:** four places share today's 591 px, starting at the left as today, through a variant of the fixed 189 px width in `StageFooter/variants.ts`, with card names still at 26 px. This goes inside `HandSlots`, so `Before.tsx` follows.
- **`AdminTurn`:** a fourth column, with names at 14 px.
- **`PlayerPanel`:** the row shows held cards only, so an active Double leaves it when played. Delete its `placeAt` code.
- **`anim-earn-card.tsx`:** the card and the empty place covering it use the measured place, not the fixed position and scale.
- **`motion.ts`, `anim-card-play.tsx`, `anim-ban-letter.tsx`:** a card played from a hand of four flies from its old place, and the cards to its right slide from theirs. Those places are no longer drawn, so work them out from the hand's box and the old number of places.
- **Moving between three and four**, on the stage only, as the motion answer says. Cards and empty places move and change size together in 0.25 s, `io`:
  - A card earned: start as the letter lands, so the new place is open before the card arrives.
  - A card played, or another Double played from a hand of four: the others close the gap and grow in one move, with the start and length closing the gap has today.
  - Cancelar plays the opening glide (`anim-cancel-play.tsx`). Desfazer changes at once.
  - Double ends: the old hand drops or flies its Double with four places still drawn. Don't close the gap first.
  - Reduced motion and the host's panel: at once.
  - **How:** `slideHand` can't do this: it only moves cards, and it looks for old places the DOM no longer has. Write one helper in `motion.ts` that takes the old and new number of places and how far the move has got. It moves and scales each **place element** from its computed old box to its measured one, which carries the card, the empty places and the Double pile together. `anim-card-play.tsx`, `anim-ban-letter.tsx` and `anim-cancel-play.tsx` (which has its own copy of the loop) all use it.
  - **Which scene opens the fourth place:** for a letter, `anim-letter.tsx`, at `gone`, when the number of places differs between `before` and `view`. For a steal, `anim-earn-card.tsx`, which has no `before`, so the old number comes from the held cards minus those earned in this action.

Check: the new stories, and the three-card ones unchanged. If 0.25 s looks wrong, stay between 0.2 and 0.35 s and tell design the value.

### 2. The rule

**`double.ts`:**

- `spend` becomes `doubled`, which only returns the points, doubled once per active Double. `scoreLetter`, `scoreGuess` and X-Ray use it, and none of them removes a Double.
- A right guess still ends the Doubles with `doubleEnded`, `scored: true`, because the round ends there.
- `guessMissed` is deleted. All or Nothing still uses the hook itself.
- `turnStart` and `roundEnd` share one helper that removes the Doubles with one `doubleEnded`, `scored: false`. It is silent in two cases, as today: this action already has a `letterRevealed` or `letterMissed` event, whose scene shows the card leaving, or the phase is `cutInGuess`.

**`x-ray.ts`:** drop `effects: spent.effects` and the branch for scoring nothing.

**`cards.md`:** replace the sentence on decision 107 with "Double lasts from the moment it is played until that turn or the round ends. A played Double has left the hand and doesn't count toward the 3 cards." The Double row says that every point made in the rest of the turn is doubled, that a miss doesn't end it if Second Chance keeps the turn going, and that two make ×4. The X-Ray row says that active Doubles double its points and stay.

**`screens.md`:** in "Word value", "waiting Doubles" becomes "active Doubles".

Check: `pnpm test:run`.

### 3. The scenes

Merge this together with step 2, because the stories are wrong in between.

- **`anim-letter.tsx`, leaving:** the card now leaves only when the view no longer has it. A hit that completes the word still flies it to the score, so `scores` and `stays` remain. A miss that ends the turn still drops it. A Double can no longer score while the turn goes on, so delete only that case: the `part("score")` choice, the `!stays` block inside `scores`, and the score copy drawn for `scores && !stays`.
- **`anim-letter.tsx`, the pop:** when a letter or X-Ray scores and the Double stays, its badge pops once, with the first "+N". Nothing pops at 0 points. Use the real badge, measured with the other parts, because the `before` copy is hidden by then. The pop is the swell already in `flyDouble` (1 to 1.2 and back over `SCORE_POP`, 0.2 s), taken out into a helper in `motion.ts`.
- **`useBeforeLetter.ts`:** add the `DROP` wait only when the Double was active before and isn't now. Otherwise a miss with Second Chance delays its offer for nothing.

Check: the stories below, also with reduced motion.

### 4. The texts

- `double.short` and `double.effect`: "Até o fim da vez, seus pontos valem o dobro."
- `double.ifMiss`: "Se a Segunda chance salvar a sua vez, o Dobro continua."
- `double.points`: "Vale para letras, palavra e Raio-X. Os pontos de antes da carta não mudam."
- `double.limits`: "Acaba quando a vez ou a rodada acaba. Dois Dobros ativos valem ×4."
- `badge`: "Dobro ativo: ×{times}"
- `waiting`: "Valendo"
- `hint`: "Dobro vale até o fim da vez"

Check: the card details and `AdminTurn` stories fit, then `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Tests

The word is "pão de queijo": E and O are worth 2 each and the whole word 22. Ana plays.

**New, in `double.test.ts` and `double.edge.test.ts`:**

- `points made before the card stay normal`: E, Double, O, word. 2, 4 and 28.
- `one Double doubles every letter and the word`: Double, E, O, word. 4, 4 and 28.
- `each Double counts from when it was played`: Double, E, Double, O. 4, then 8.
- `an X-Ray keeps Double`: Double, X-Ray on E, O, word. 4, 4 and 28.
- `a cursed letter scores 0 and keeps Double`: Double under Curse, E, O. 0, then 4; with two Doubles, 0, then 8.
- `Second Chance after a wrong letter keeps Double`, and the same for a wrong guess: O then pays 4, or 8 with two.
- `declining Second Chance loses Double`: no event at the miss, then one `doubleEnded(false)`.
- `a missed All or Nothing with Second Chance keeps Double`: the penalty is as today, then E pays 4.
- `a Cut In miss keeps the turn player's Double`: bruno misses, then ana's E pays 4.
- `a Cut In hit isn't doubled and ends Double silently`: bruno scores 22, with no `doubleEnded`.
- `a letter that completes the word is doubled`: the round ends with no `doubleEnded`.
- `a wrong guess loses Double once, even when Block skips the next player`: carla plays, with one `doubleEnded(false)`.
- `the last player's wrong guess loses Double`: events `doubleEnded`, `roundEnded`.
- `Toll takes half of a doubled word`: Double, E, word under a Toll. The word is 36, split 18 and 18, and E's 4 stay ana's.
- `an active Double doesn't count toward the 3 cards`: two held cards and a Double, then a streak card. Three held, no discard choice, Double still active.
- `an older save's Double lasts the turn`: an effect without `slot`, then E and O. 4 and 4.

**Already covered, and must still pass unchanged:** a pass with Block on the next player, the Double's owner leaving, an X-Ray that completes the word, Double with All or Nothing (×6), and three Doubles (×8).

**Changed, because they state the old rule:**

- `double*.test.ts`: the "uses it up" cases now expect Double to stay, or to be lost only with the turn. The random walk checks that the hand alone is at most 3. Delete the missed guess with a Cut In player's own Double, which can't happen.
- `x-ray*.test.ts`: Doubles stay after scoring.
- `playCard.edge`: "doubles only the next one" becomes every later one.
- `view`: "Vale" is 44 at a miss and after Second Chance. `view.edge`: 36 after a scoring X-Ray.
- `roundPoints` (Double, A, guess) and `roundPoints.edge` ("a Double spent by an X-Ray"): word 12, letters 6, tile 4.
- `callLetter.edge`, `second-chance.edge` and `all-or-nothing.edge`: delete the fake Doubles that copy the old rule, and use the real card where the case still matters.

## Stories

- **`StageFooter`, `AdminTurn`:** three held cards beside an active Double, at ×2 and ×4, with a two-line name.
- **`PlayerPanel`:** `AdminDoubleWaiting` now shows the held cards only.
- **`anim-earn-card`:** the third card arrives beside an active Double. **`anim-card-play`:** the first and the last card of four are played. **`anim-cancel-play`:** a card goes back to a hand of four.
- **`anim-letter`:**
  - The card stays and its badge pops: `DoubleWaiting`, `DoubleHit`, `DoubleHitCrowd` (and their `Single` versions), `DoubleHitFour`, `DoubleHitStar`, `DoubleXRayScores`, `DoubleXRayScoresCursed`.
  - The card stays with no pop: `DoubleCursed`, `DoubleXRayScoresNothing`.
  - The card stays and the offer isn't late: `DoubleMissWithOffer` and its `Single`.
  - Unchanged: `DoubleMiss`, `DoubleHitCompletes`, `DoubleXRayEndsRound`.
  - New: a second letter after a hit.
- **`anim-double`:** no drop in `WordMissWithOffer` and its `Single`. New: the card drops when Second Chance is declined.

## For the coordinator

**`owner-decisions.md`**, from the next free number:

- Double doubles every point from when it's played until that turn ends (owner, 2026-12-20). It replaces 22 and makes 1 moot.
- Derived: Second Chance keeps Double after a miss.
- Derived: a played Double doesn't count toward the 3 cards, so the hand can show four.

Reword these to match: 105 (two Doubles multiply everything while both are active), 107 (lost when the turn or round ends, not "before its letter or guess"), 108 (the card stays until then), 109 and 150 ("active", not "waiting").

**Roadmap:** add `double-whole-turn` with the goal and files above, and make `round-end-double` depend on it.

## Risks

Likely conflicts: `motion.ts` with `anim-attack-open` and `anim-remove-letters`; `anim-card-play.tsx` with `anim-attack-open`; `anim-ban-letter.tsx`, `types.ts` and `AdminTurn/` with `anim-remove-letters`; perhaps `AdminTurn/` with `wire-admin-shortcuts`. `sound-map` has no plan to check yet.
