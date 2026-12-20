# Plan: cards-mid-turn

## Goal

Players can play advantages at any point of their turn, and Cut In at any point of another player's turn. Attacks still close at the turn's first letter or word guess, and are then greyed out.

## Scope

- [cards.md](../scope/cards.md): Hand rules, Banned Letter, Cut In.
- [Owner decisions](owner-decisions.md) 156 to 159, with 107, 109, 112, 117 and 133.

## Files owned

The roadmap leaves the list to this plan. `E/` is `src/engine/`, `S/` is `src/screens/`.

- **Code:** `E/actions/playCard.ts`, `S/admin/moments/cutIn.tsx`.
- **Comments only:** `E/types.ts`, `E/cards/cut-in.ts`, `S/single/moments/cutIn.tsx`.
- **Texts:** `i18n-cards.ts` and `wire-cut-in.ts` in `src/i18n/pt-BR/`.
- **Layout:** `CardDetails` and its stories in `src/components/CardDetails/`, for four sections.
- **Tests:** `E/view.test.ts`, `E/actions/playCard{,.edge}.test.ts`, and in `E/cards/`: `cut-in{,.edge,.limit}.test.ts`, `second-chance.edge.test.ts`, `extra-life.edge.test.ts`.
- **Stories:** `cutIn.stories.tsx` in `S/single/moments/` and `S/admin/moments/`, `S/single/moments/cardPlay.stories.tsx`, `S/admin/AdminScreen.stories.tsx`, `S/single/SingleScreen.stories.tsx`.

### Shared with other branches

| Branch                 | Shared files                                                                                                                                                        | Order                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `anim-ban-letter`      | `playCard.ts`, `playCard.test.ts`, `view.test.ts`, `types.ts`                                                                                                       | Step 1 waits for its merge |
| `anim-cancel-play`     | None                                                                                                                                                                | No wait                    |
| `fix-round-end-behind` | Unknown, it has no plan yet. Possibly `S/single/moments/cutIn.tsx` (we change comments), `S/single/SingleScreen.stories.tsx` and the stories in `S/single/moments/` | Second to merge rebases    |

Steps 2 and 3 need step 1, so the whole task starts after `anim-ban-letter`.

## Not included

- **Removing `turn.cardsPlayed`.** Nothing reads it after this task, but it is in about 60 fixtures, tests and stories, many of them in open branches. I recommend a later mechanical task, `drop-cards-played`.
- **"Quando" for advantages.** It would say only "na sua vez", and a fourth column would overflow All or Nothing and X-Ray.
- **Animation changes.** See Risks.

## Steps

### 1. The rule

- `inTime` in `playCard.ts`, case `turn`: the `lettersCalled` and `guesses` checks apply only when `definition.type === "attack"`. Case `outOfTurn`: remove the `lettersCalled` and `cardsPlayed` checks.
- `hostView.playable` and `hostView.cutIn` already use this function, so both screens follow it.
- Correct the comments that state the old rule: `inTime`, in `types.ts` `CardTiming`, the turn fields and the view's `turn` (line 576, "e.g. `lettersCalled` for Cut In"), and the header of `cut-in.ts`.
- Change the tests below, and the stories that expect a closed offer or a disabled Double (`AfterFirstLetter`, `AfterCard`, `AfterALetter`, `CardsAfterALetter`).
- **Check:** `pnpm test:run`, and those stories.

### 2. Texts and the admin banner

| Key                                                             | New text                                                  |
| --------------------------------------------------------------- | --------------------------------------------------------- |
| `cut-in.short`                                                  | Chute a palavra na vez de outro jogador.                  |
| `cut-in.when`                                                   | Na vez de outro jogador, mesmo depois de letras e cartas. |
| `wire-cut-in.untilTurnEnds`                                     | Até a vez de {name} acabar                                |
| `when` of `block`, `toll`, `pressure`, `card-steal` and `curse` | Na sua vez, antes de pedir uma letra ou chutar a palavra. |

- `untilTurnEnds` replaces `untilFirstLetter` and `untilGuessOrPass`. `Offer` in the admin's `cutIn.tsx` loses `atLimit` and always uses it.
- The five attacks get the sentence `banned-letter.when` already has. Without it, the details show a greyed Jogar and no reason. Curse then has four columns: check its details on the admin, single and TV screens, and ask design if it doesn't fit.
- Correct the comments in both `cutIn.tsx` files. The single screen's says anim-letter hides the tab "until a wrong letter passes the turn"; it is until the letter's result shows.
- **Check:** the admin `Offer` story with the new text. Searching `src` for "primeira letra ou carta" finds nothing.

### 3. Stories for the new moments

- Add the stories below, then run the four checks in [AGENTS.md](../../AGENTS.md).
- **Check:** in `pnpm dev`, in both modes, play Double after a letter, then cut in.

## State

No type or action changes.

## Tests

### Changed

`playCard.test.ts` (its fake cards are all advantages, so block, card-steal and banned-letter become attacks):

- "no turn card after a correct letter" becomes "an advantage can be played after a correct letter" and "no attack after a correct letter or a word guess".
- "canPlayCard agrees with the action": after letters or a guess, Double is accepted and an attack refused.
- "no turn card after Second Chance keeps the turn" becomes "after Second Chance, advantages but no attacks", for a letter and for a guess.
- Cut In "after the turn player played a card", "after the first letter" and "after Second Chance on a wrong letter" are now accepted.

`playCard.edge.test.ts`:

- The describe becomes "attacks only before the first letter or word guess".
- The streak card taken through a full-hand choice: an earned advantage is playable at once and Curse isn't. Fix the seed so the card is an advantage.
- Second Chance won mid-turn: Double is playable after each save, an attack isn't.
- The two other cases that use Double for "closed" use an attack.

`cut-in.test.ts` and `cut-in.limit.test.ts`: the refusals after a letter or a card become accepted, and the host view after a letter lists `bruno`.

`cut-in.edge.test.ts`:

- The offer stays open after a Double, and after Double, a miss and Second Chance.
- It is closed while an attack's target is chosen and during the countdown, and open once the attack lands or its target leaves.
- A second holder can cut in after the turn player's card.
- Delete the case at line 477, which no longer tests anything of its own. Drop "with no letter yet" from the name at line 68.

Others:

- `second-chance.edge`: after a saved wrong letter, Cut In is open.
- `extra-life.edge`: it can be played after a correct letter. "An X-Ray doesn't count as a letter" checks an attack instead.
- `view.test.ts`: "after a letter or a word guess only advantages are playable", with a fake attack in the hand.

The `banned-letter.edge` cases already pin the attack rule and stay.

### New

In `playCard.edge.test.ts`, with the real reducer:

- **Double after correct letters doubles only the next one.** Passing instead loses it, with `doubleEnded` not scored.
- **All or Nothing after points won this turn.** A miss wipes them too; a hit triples the word.
- **All or Nothing after a letter leaves half or less hidden** is refused.
- **X-Ray after a letter, finishing the word,** ends the round.
- **Remove 1 Letter and Remove 3 Letters after a correct letter** both work, and the turn goes on (the owner asked for both by name).
- **X-Ray only, then an attack:** the attack is accepted.
- **At timer zero after a letter,** an advantage and a Cut In are accepted.
- **At the wrong-letter limit after Second Chance,** an advantage is accepted.

In `cut-in.edge.test.ts`:

- **Cut In after a letter, missed:** the turn, its time, and a waiting Double and All or Nothing are unchanged.
- **Cut In after a letter, right:** the cutter scores without the turn player's multipliers, and `wordValue` showed that score.
- **Cut In in a Pressure turn after a letter and a card:** the remaining time resumes.
- **Cut In after a letter waits for an open choice:** one table-driven case (X-Ray pick, countdown, pause after a miss, full-hand choice).
- **A missed Cut In before the turn player's first letter** doesn't close their attacks.

Undo restores a whole earlier state, so it needs no engine case.

## Stories

- **Single `CutIn`:** `AfterFirstLetter` and `AfterCard` show Davi's tab, and 4 plays it.
- **Single `cardPlay`:** `AfterALetter` plays Double. New `AttackAfterALetter`: only an attack in hand, Cartas disabled, and Jogar disabled in its details. New `AttackAndAdvantageAfterALetter`: Cartas opens the advantage.
- **Single screen:** `CardsAfterALetter` expects Cartas enabled, since Nina holds Double.
- **Admin `CutIn`:** `AfterCard` shows the banner. New `AfterFirstLetter`. `AtLetterLimit` keeps only its disabled alphabet and the enabled Cut In button.
- **Admin screen:** new `AfterALetter`, with the advantage's Jogar enabled and the attack's disabled.
- **Recheck,** since an offer may now appear: both `undo`, `position` and `bannedLetter` stories, `SingleScreen`, and every `Animations/*` story on the single screen, including the ones the two animation branches add. `src/fixtures/anim-double.ts` gives Rui a Cut In with `cardsPlayed: 1`, so his tab now shows in all the stories built on it. The tab must not flash over a scene.

## Risks and questions

- **The tab during a letter.** Every called letter hides it until the result shows, right or wrong. I keep that: a tab that stayed only for right letters would give the result away. It comes back after a right letter, and 4 to 9 work meanwhile.
- **Layout and keys,** read from the code, not run. The tabs sit between the panels and the word, where they already are before the first letter. The admin banner has its own row, and `SevenHolders960x600` covers the tightest case. No other key in a turn uses 4 to 9.
- **A card or Cut In played during a scene cuts it short,** as a second letter does today. The earned card is already in the hand, so nothing is lost but the rest of the scene.
- **Design, answered 2026-12-20.** The banner and the tab keep their look, and must not pulse or animate in again after each letter or card. The design pages have the new texts.
- **Maldição's four sections**, approved by the owner in the design session on 2026-12-20, as in `tv-card-details-four-sections`. On the TV and single screen, only when a card has four sections: four equal columns, title and text 28/34 px instead of 34/42, gap 24 px instead of 28. The host panel stacks them and doesn't change.
- **Pressão.** `card-pressure-anytime` (owner decision 162) comes later and replaces its timing and its "Quando". Use another attack in the new tests, so that task doesn't have to rewrite them.
- **Texts and plan approved by the owner on 2026-12-20.**
