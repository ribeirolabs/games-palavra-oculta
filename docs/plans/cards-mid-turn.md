# Plan: cards-mid-turn

Approved by the owner on 2026-12-20, then widened the same day to attacks.

## Goal

Players can play any card, attacks included, at any point of their own turn, and Cut In at any point of another player's turn. Second Chance stays right after a miss, and defenses stay in the countdown.

## Scope

- [cards.md](../scope/cards.md): Hand rules, Banned Letter, Cut In. Another session is updating the attack rule there and in decisions 156 and 158.
- [Owner decisions](owner-decisions.md) 156 to 159, with 107, 109, 112, 117 and 133.

## Files owned

The roadmap leaves the list to this plan. `E/` is `src/engine/`, `S/` is `src/screens/`.

- **Code:** `E/actions/playCard.ts`, `S/admin/moments/cutIn.tsx`.
- **Comments only:** `E/types.ts`, `E/cards/cut-in.ts`, `S/single/moments/cutIn.tsx`.
- **Texts:** `i18n-cards.ts` and `wire-cut-in.ts` in `src/i18n/pt-BR/`.
- **Tests:** `E/view.test.ts`, `E/actions/playCard{,.edge}.test.ts`, and in `E/cards/`: `cut-in{,.edge,.limit}.test.ts`, `second-chance.edge.test.ts`, `extra-life.edge.test.ts`, `banned-letter.edge.test.ts`.
- **Stories:** `cutIn.stories.tsx` in `S/single/moments/` and `S/admin/moments/`, `S/single/moments/cardPlay.stories.tsx`, `S/admin/AdminScreen.stories.tsx`, `S/single/SingleScreen.stories.tsx`.

### Shared with other branches

- **`anim-ban-letter`:** `playCard.ts`, `playCard.test.ts`, `view.test.ts` and `types.ts`. The whole task starts after its merge, since steps 2 and 3 need step 1.
- **`anim-cancel-play`:** nothing, no wait.
- **`fix-round-end-behind`:** unknown, it has no plan yet. Possibly `S/single/moments/cutIn.tsx`, `S/single/SingleScreen.stories.tsx` and the stories in `S/single/moments/`. Second to merge rebases.

## Not included

- **Removing the turn's counters.** After this task no production code reads `lettersCalled`, `guesses` or `cardsPlayed`; they are only written. They are in many fixtures, tests and stories, some in open branches, so I recommend one later mechanical task, `drop-turn-counters`.
- **Pressure outside your own turn.** That is `card-pressure-anytime`.
- **Animation changes.** See Risks.

## Steps

### 1. The rule

- `inTime` in `playCard.ts`, case `turn`: only phase `turn` and the player's own turn. Case `outOfTurn`: phase `turn` and another player's turn. No counter is checked in either.
- `hostView.playable` and `hostView.cutIn` already use this function, so both screens follow it.
- Correct the comments that state the old rule: `inTime`, in `types.ts` `CardTiming`, the turn fields and the view's `turn` ("e.g. `lettersCalled` for Cut In"), and the header of `cut-in.ts`.
- Change the tests below, and the stories that expect a closed offer or a disabled card (`AfterFirstLetter`, `AfterCard`, `AfterALetter`, `CardsAfterALetter`).
- **Check:** `pnpm test:run`, and those stories.

### 2. Texts and the admin banner

- `cut-in.short`: "Chute a palavra na vez de outro jogador."
- `cut-in.when`: "Na vez de outro jogador, mesmo depois de letras e cartas."
- `wire-cut-in.untilTurnEnds`: "Até a vez de {name} acabar". It replaces `untilFirstLetter` and `untilGuessOrPass`. `Offer` in the admin's `cutIn.tsx` loses `atLimit` and always uses it.
- `banned-letter.when`: empty, like the other turn cards, because its sentence is now false. The card keeps Efeito and Limites, the same two sections as Bloqueio, so its layout is already in use.
- No other text states the old rule.
- Correct the comments in both `cutIn.tsx` files. The single screen's says anim-letter hides the tab "until a wrong letter passes the turn"; it is until the letter's result shows.
- **Check:** the admin `Offer` story with the new text. Searching `src` for "primeira letra ou carta" and "antes de pedir uma letra" finds nothing.

### 3. Stories for the new moments

- Add the stories below, then run the four checks in [AGENTS.md](../../AGENTS.md).
- **Check:** in `pnpm dev`, in both modes, play Double and then Block after a letter, then cut in.

## State

No type or action changes.

## Tests

### Changed

`playCard.test.ts`:

- "no turn card after a correct letter" becomes "a turn card can be played after a correct letter", with Double and Block.
- "canPlayCard agrees with the action": the rows with `lettersCalled: 2` and `guesses: 1` move from refused to accepted.
- "no turn card after Second Chance keeps the turn" becomes "after Second Chance, turn cards can be played", for a letter and for a guess.
- "no Cut In after the turn player played a card", "no Cut In after the first letter" and "after Second Chance on a wrong letter, Cut In stays closed" are now accepted.

`playCard.edge.test.ts`:

- The describe becomes "turn cards at any point of the turn".
- "a streak card taken through a full-hand choice…": the whole hand, Curse included, is playable at once. Its wait for the next turn goes away.
- "a Second Chance won from the star mid-turn…": Double is playable after each save.
- "an attack reversed onto the attacker…": the stolen Double is playable before and after her letter.
- "the turn coming straight back is a new turn…": delete, since her cards never close.

`banned-letter.edge.test.ts`:

- "can't be played after a correct letter" becomes "can be played after a correct letter". The called letter is refused, the choice stays open, and another letter is banned.
- "can't be played after a wrong word guess saved by Second Chance" becomes "can be played…", and its letter is banned.
- The other cases in this file, and all of `banned-letter.test.ts`, stay.

`cut-in.test.ts` and `cut-in.limit.test.ts`: the refusals after a letter or a card become accepted, and the host view after a letter lists `bruno`.

`cut-in.edge.test.ts`:

- The offer stays open after a Double, and after Double, a miss and Second Chance.
- It is closed while an attack's target is chosen and during the countdown, and open once the attack lands or its target leaves.
- A second holder can cut in after the turn player's card.
- Delete "the offer is open again when Blocks bring the turn straight back…", which no longer tests anything of its own. Drop "with no letter yet" from the name of the after-miss case.

Others:

- `second-chance.edge`: after a saved wrong letter, Cut In is open.
- `extra-life.edge`: it can be played after a correct letter. Delete "an X-Ray doesn't count as a letter", since no rule depends on it any more.
- `view.test.ts`: "no turn card is playable after a letter or a word guess" becomes "turn cards stay playable…", with `["double"]` for both.

### New

In `playCard.edge.test.ts`, with the real reducer. Attacks use Block, Curse, Toll or Card Steal, not Pressure, whose rule changes next.

- **Attack after a correct letter:** Curse lands on bruno, the turn goes on, and ana's streak and round points don't change.
- **Attack earned from a streak:** with a seed that draws an attack, it is played in the same turn, before the next letter.
- **Attack after Second Chance:** accepted after a saved wrong letter and after a saved wrong guess.
- **Defense countdown after a letter:** ana attacks with 45 s left and bruno shields 3 s later. Her timer resumes with 45 s, and `turn`, her streak and the revealed letters are unchanged.
- **Reverse after a letter, back onto ana,** one table-driven case. In all of them her turn goes on with its time:
  - Block: she keeps this turn and loses her next one.
  - Curse: her next correct letter scores 0, still adds to the streak and lifts the curse. Letters already scored stay.
  - Toll: her right guess this turn gives bruno half. Points from letters stay hers.
  - Card Steal: bruno picks from her face-up cards, including one earned this turn.
- **Double after correct letters doubles only the next one.** Passing instead loses it, with `doubleEnded` not scored.
- **All or Nothing after points won this turn.** A miss wipes them too; a hit triples the word.
- **All or Nothing after a letter leaves half or less hidden** is refused.
- **X-Ray after a letter, finishing the word,** ends the round.
- **Remove 1 Letter and Remove 3 Letters after a correct letter** both work, and the turn goes on (the owner asked for both by name).
- **At timer zero after a letter,** Double, an attack and a Cut In are accepted.
- **At the wrong-letter limit after Second Chance,** Double and an attack are accepted.

In `banned-letter.edge.test.ts`:

- **Banning the last free letter mid-turn:** no letter can be called, a word guess still works, and the host can pass only at zero, or before it at the wrong-letter limit.

In `cut-in.edge.test.ts`:

- **Cut In after a letter, missed:** the turn, its time, and a waiting Double and All or Nothing are unchanged.
- **Cut In after a letter, right:** the cutter scores without the turn player's multipliers, and `wordValue` showed that score.
- **Cut In in a Pressure turn after a letter and a card:** the remaining time resumes.
- **Cut In after a letter waits for an open choice:** one table-driven case (X-Ray pick, countdown, pause after a miss, full-hand choice).

A reversed Pressure needs no new case: `pressure.edge` already pins that her current turn keeps its time, and no code there depends on letters. Undo restores a whole earlier state, so it needs none either.

## Stories

- **Single `CutIn`:** `AfterFirstLetter` and `AfterCard` show Davi's tab, and 4 plays it.
- **Single `cardPlay`:** `AfterALetter` holds Double and Block. Cartas is enabled, Double plays, and Block then opens its target pick.
- **Single screen:** `CardsAfterALetter` expects Cartas enabled.
- **Admin `CutIn`:** `AfterCard` shows the banner. New `AfterFirstLetter`. `AtLetterLimit` keeps only its disabled alphabet and the enabled Cut In button.
- **Admin screen:** new `AfterALetter`, with Jogar enabled on Double and on Block.
- **Recheck,** since an offer may now appear: both `undo`, `position` and `bannedLetter` stories, `SingleScreen`, and every `Animations/*` story on the single screen, including the ones the two animation branches add. `src/fixtures/anim-double.ts` gives Rui a Cut In with `cardsPlayed: 1`, so his tab now shows in all the stories built on it. The tab must not flash over a scene.

## Risks and questions

- **The tab during a letter.** Every called letter hides it until the result shows, right or wrong. I keep that: a tab that stayed only for right letters would give the result away. It comes back after a right letter, and 4 to 9 work meanwhile.
- **Layout and keys,** read from the code, not run. The tabs sit between the panels and the word, where they already are before the first letter. The admin banner has its own row, and `SevenHolders960x600` covers the tightest case. No other key in a turn uses 4 to 9.
- **A card or Cut In played during a scene cuts it short,** as a second letter does today. The earned card is already in the hand, so nothing is lost but the rest of the scene.
- **Design.** The banner and the tab keep their look, and must not pulse or animate in again after each letter or card. Design has been told that Letra proibida loses its "Quando"; this doesn't block the build.
