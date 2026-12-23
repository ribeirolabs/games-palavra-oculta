# Open questions

Nothing here is decided. Do not pick an answer while building: ask the owner, then move the decision to the right scope file.

- [ ] Are defenses interesting, or does everyone simply use theirs on the first attack? To be checked in playtesting, along with chaining.
- [ ] Is the card shop more fun than earning cards, and are its prices right? To be checked in playtesting.
- [ ] Is Pressure too strong for a common card, now that it can be played at any time? It stays common for now (owner decision 169). To be checked in playtesting.

## Sitting out (owner request, 2026-12-23)

The host can mark a player away ("Ausente") and later back, keeping them in the match. Each question has a proposed answer, in `docs/plans/roadmap/wave-9.md` (`sit-out-engine`). Confirm or change each one, then the answers move to screens.md (Corrections during a game).

- [ ] When can the host mark a player away or back? Proposed: any time removing a player works, never at the podium, and not during a Cut In guess. If it's their turn, the turn passes and their streak resets.
- [ ] Can an away player be targeted, stolen from or deflected to? Proposed: no, and they play nothing, so their defenses never trigger. A Block, Pressure or Curse already on them waits.
- [ ] Do their rare cards keep counting down while away? Proposed: yes, as the scope reads today. Freezing them is the alternative.
- [ ] Does a Toll they cast still pay out while they're away? Proposed: yes.
- [ ] What happens to open picks or countdowns where the away player is the caster, the target or the redirector? Proposed: they end, and the card goes back to whoever played it.
- [ ] What happens when they go away while their own full-hand choice, a shown card or the last-place card choice is waiting? Proposed: "away" is greyed out until they choose. The alternatives are discarding the new card, or waiting for them to return.
- [ ] Do they get the last-place card or a shop turn while away? Proposed: no, and they are left out of the "who is last" comparison. They get no new starting hand on return.
- [ ] Does "left out of who is last" also apply to a joining player's starting score, the last-place score? Proposed: yes.
- [ ] After coming back, can they get the last-place card at once? Proposed: yes. Waiting one full round, as joiners do, is the alternative.
- [ ] When do they play again? Proposed: at once, when the turn reaches their seat. If they were already out this round, they stay out.
- [ ] Where are they on the scoreboard and the podium? Proposed: they stay on both and can still win.
- [ ] How many players must stay present? Proposed: at least 2. "Away" is greyed out with the reason when it would leave fewer. Away players still count toward the 8-player maximum.
- [ ] What happens to an away player on "Jogar de novo"? Proposed: everyone starts the new game present.
- [ ] Coming back during a shop, do they get a shop turn? Proposed: yes, if their seat hasn't passed yet.
- [ ] A Pressure on them when their turn is already running: proposed, it is spent, as it is today.

## Gameplay polish (found 2026-12-23)

- [ ] Should the host be able to skip a word, for example one that leaked or is too hard? Today the round can only be played out or the game ended. Proposed: a "Pular palavra" item in the menu, ending the round as if nobody guessed and keeping the letter points.
- [ ] What should the host's "Letra vale ×2" show while the player is cursed, when the letter earns nothing? Proposed: hide it.
- [ ] Should a greyed-out card say why it can't be played? Only All or Nothing does today. Proposed: one line in the card's details, for Block, Toll, Pressure and Card Steal.
