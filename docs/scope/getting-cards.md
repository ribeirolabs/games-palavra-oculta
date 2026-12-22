# Getting cards

## Starting hand

Every player draws two random cards at the start of the game, from the common and uncommon levels. Rare cards are left out so nobody opens with one. Each card is common 2 times in 3 and uncommon 1 time in 3, the same ratio as the prize letter. With the card shop on, they draw one card instead of two.

## Earning cards

How cards are earned is provisional and will be tested in play. Rare cards are never guaranteed, except when bought in the card shop. There are three ways to earn a card after the starting draw.

| Trigger        | Rule                                                                                                                                                                                                                                                                                                              | Card                                                                                                                                                                                            | With the shop on |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Streak         | A streak of 3, whatever the word length. The host can change the number under More options in the lobby, from 3 up to 5. The TV shows a tray with one diamond for each step and the card waiting at the end. The streak then goes back to 0 and starts counting again, so a long run can earn more than one card. | Uncommon, with a chance of rare. Proposed: 1 in 3                                                                                                                                               | Off              |
| Prize position | Before each round, a random roll decides whether the word gets a star. Proposed: 1 in 3. When it does, one position is marked with a visible star. Calling its letter earns a card. Revealing it with X-Ray or by guessing the whole word earns nothing (owner decision 125). It is never a vowel.                | A random Advantage card, never an attack or a defense. The more common the card, the more likely it is. Proposed: 60% common, 30% uncommon, 10% rare                                            | Same             |
| Last place     | The last-place player gets a card at the start of each round, from the second round on. If players tie for last, each gets a card with no chance of rare. If everyone has the same score, nobody gets one.                                                                                                        | A small chance of rare. Proposed: 1 in 10. If not rare, a random defense if they have no defense card (Shield or Deflect 2 times in 3, Reverse or Capture 1 time in 3), otherwise a common card | Same             |

A streak card and a prize card are also shown until the host presses Continuar, and only then go to the hand (owner request of 2026-12-21). When one letter earns both, each gets its own Continuar, the streak card first. The game waits meanwhile: nothing else can happen and every countdown pauses. With a full hand, the discard choice already waits, so there is no extra Continuar.

The last-place card is shown until the host presses Continuar, and the shop and the next round wait for it (owner decision 173). Players tied for last see their cards together, with one Continuar. If a player leaves while their card is shown, it goes with them, and when no card is left to show or choose, the game carries on by itself. A player alone in last place with a full hand goes straight to the discard choice instead, which already waits. After that choice, the round's results stay behind it until its animation ends. Only then does the next word, or the shop, show on the TV and the single screen.

If one letter hits the prize position and also completes a streak, the player gets both cards. The streak card comes first. The prize card is drawn after any full-hand choice for it, so it leaves out the hand as it is then.

## Card shop

A lobby option lets players buy cards with their points. The shop replaces streak cards, while the prize position and last place still give free ones. It will be playtested against the game without a shop, and only one of the two versions may stay.

- **Cost:** buying a card subtracts its price from the player's score, so every purchase gives up part of a lead. A player can't spend more points than they have.
- **When:** a shopping round runs before each round, from the second one on, before the word appears. In turn order, starting with the player who starts the coming round, each player buys one card or skips. The last-place card is given out first. A player who can't afford the cheapest option still gets a turn, with no timer, where they can only skip; the shop waits for the host to press Skip. When nobody can afford anything, the shopping round shows one notice instead and waits for the host to press Continue before the round starts. If the last player who could pay leaves during the shop, the rest of it ends the same way, with the notice.
- **Timer:** each player who can buy has 15 seconds, separate from the turn timer. Running out of time counts as skipping. When the last-place card makes a player with a full hand choose, the shop timer starts after the choice's scene.
- **Screen:** a full-screen view with the four options, the price on each card, the score left after buying, the player's hand and a Skip label. The host clicks the choice, or Skip, in the admin panel.
- **Full hand:** a player with 3 cards chooses what to buy, then which card to discard. The discard only happens if the purchase goes through, so skipping at that point costs nothing.
- **Streaks:** they are off, and the streak counter is hidden on the TV.
- **Prices:** 2 points for a defense or a common card, 4 for uncommon and 7 for rare. The host can change them under More options in the lobby.
- **Mystery:** the player chooses one of four options (defense, common, uncommon or rare) and gets a random card from it. The defense option follows rarity: Shield or Deflect 2 times in 3, Reverse or Capture 1 time in 3. Common and uncommon never give a defense here, so a face-down card never reveals which defense it is. Not knowing what comes keeps buying tempting without making it automatic.
