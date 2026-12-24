# Core rules

Terms such as turn, lap, round and game are defined in the [scope index](README.md#terms).

## Words and hints

Every word belongs to a category, such as animal or food and drink, and the category is shown on screen from the start of the round.

- **Hints:** a lobby option shows or hides the category for the whole game. It is on by default.
- **No difficulty levels:** words are not marked easy or hard.
- **Categories:** animals, food and drink, places, objects, jobs, the world of sports (sports and things from them, such as goleiro or pênalti), movies and TV, and Brazilian expressions. Each has at least 40 words.
- **Word list:** one JSON file in the code, generated beforehand (an LLM may write it) and reviewed by the owner. The game never generates words while it runs. The host can also type a word on the words page ([screens.md](screens.md)).
- **Characters:** a word holds only letters (accents and ç included), spaces and hyphens. No apostrophes, digits or other symbols.
- **Phrases:** the list has single words and phrases, such as "pão de queijo". Spaces and hyphens are shown from the start and don't count as letters, so that phrase has 11.

## Turns

- A correct letter keeps the turn, with no limit on letters in a row. A player who reads the word well can win the round in one turn, and that is intended. A wrong letter or a wrong word guess passes it to the next player.
- Each correct letter gives 10 seconds back to the turn timer, once per letter called, however many times it appears. The timer never goes past the time the turn started with, or past 5 seconds once the player is under Pressure, even if it hit them mid-turn (owner decisions 123 and 163).
- When the turn timer reaches zero, nothing happens by itself: the host passes the turn. That resets the streak but doesn't count as a wrong letter.
- The turn timer pauses while the host looks at the word, has the game menu open or presses pause. So does every other countdown: the defense countdown, the pause after a miss and the shop timer.
- When a letter earns a streak or prize card, the turn timer also pauses until the host continues, or, with a full hand, makes the discard choice. Then it waits for the card's animation ([cards.md](cards.md), Hand rules). A turn that starts right after a choice waits for it too.
- Once a played card takes effect, the turn timer shows the time it had, waits for the card's animation, and then counts on by itself (owner decision 243). With more than one animation, such as a Reverse and the hit it sends back, it waits for all of them. Reduced motion doesn't shorten the wait. A pause, the game menu, the word peek, card details, a letter, another card or any other move during an animation ends the wait, and the timer keeps the time it had. A timer already at zero stays there. Cut In has no such wait.
- The turn timer keeps running while a target, a position, a letter or a card to steal is chosen, except where it is already stopped: Pressure's target and Deflect's new target. A pick that opens as an attack lands, as Card Steal's can, first waits for the attack's animation. Looking at card details adds no wait: the timer stops only while they are open.
- A new game, from the lobby or Play Again, starts paused: the first turn's timer waits until the host resumes, so nobody loses time before everyone is at the table.
- While the host's pause, the game menu or the word peek is on, the game refuses letters, word guesses, cards, defenses and shop choices until the host resumes.
- On their turn, a player can guess the whole word instead of asking for a letter. Guessing outside the turn requires the Cut In card.
- The maximum number of wrong word guesses is set when the game is created, for example 2. A player who reaches it is out for that round.
- Accents don't matter. Calling A also reveals Á, Â and Ã, and calling C also reveals Ç. The board shows the letter with its accent. Typed word guesses ignore accents too.
- The lobby also has an optional limit on wrong letters per player in each round. The default is no limit. A player who reaches it can't call letters for the rest of the round, but stays in and can still guess the word on their turn. They are only out once they have no word guesses left. They can also pass their turn instead of guessing.

## Scoring

Guessing the word always pays more than calling the remaining letters, and guessing earlier pays more than waiting.

- **Letter:** 1 point for each position it reveals.
- **Word:** double the number of letters still hidden.

In a 10-letter word with 4 letters revealed, a correct guess earns 12 points. With 7 revealed it earns 6, while calling the last 3 letters earns 3.

## Round end

- **Correct guess:** the player earns the word points and the round ends.
- **Word completed by letters:** players keep their letter points and nobody earns a bonus.
- **Every player out:** the word is revealed, the round has no winner and the game moves to the next word. Letter points already earned are kept.
- **Word skipped:** the host can skip the word from the game menu, for example when it leaked or is too hard. The round ends as if every player were out: the word is revealed, nobody wins it and letter points already earned are kept (owner decision 230). An open pick or attack ends, and its card goes back to the player who played it. An open Cut In guess is dropped with no miss, and Cut In goes back to the hand with the rounds it had left (owner decision 235).

## Game end

The host picks one of three modes in the lobby. The highest score wins in all of them.

- **Rounds:** the game ends after a set number of words.
- **Points:** the game ends once a player reaches a target score. The current round is finished first.
- **Endless:** the game continues until the host ends it.

The host can end any game early. Ending it always shows the podium with the final scores.

The end of each round shows the revealed word and one pedestal per player. A pedestal is at least as tall as the player's score calls for, and taller when its content needs the room. A higher score never has a shorter pedestal than a lower one, and equal scores have equal heights.

Each pedestal also shows where the player's points of the round came from. A source with no points isn't shown. Word and Letters show their points without Double, and Double shows the rest, so the sources add up to the round's points.

- **Word:** the guesser's word points, after All or Nothing and any Toll.
- **Toll:** all the points the player took with Toll. None of them count as Double's, for either player.
- **Letters:** the player's letter points, X-Ray's included, after Curse.
- **Double:** what the player would not have had without it: their doubled letter points minus the normal ones, and the word points they kept minus those they would have kept without Double, after the same Tolls.

If All or Nothing wiped the round's points, only those earned later count, Double's included.

After a correct guess, each letter it turned over shows its part of the word points before any Toll, Double's included. So the tiles add up to the word band plus the word's part of Double and any Toll.

The podium uses the same pedestals, as tall as each player's score, with their place and score, in gold, silver and bronze for the top three. Names sit above the pedestals.

Players who tie for first share the win.

## Streaks

- Each correct letter adds 1 to the player's streak. Passing the turn resets it to 0.
- A correct word guess also adds 1 and carries the streak into the next round. One letter, a correct guess and one letter in the next word make a streak of 3.
- The starting player rotates: each round starts with the player after the one who started the previous round, whoever won it. If that player is away, the next present player starts, and the following round starts with the player after that one (owner decision 233). A carried streak stays frozen until its owner's first turn.
