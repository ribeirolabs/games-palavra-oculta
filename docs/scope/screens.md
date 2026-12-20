# Views and host

A host enters every letter, guess and card. The game supports two setups, chosen by whether a second screen is available.

|               | Single screen                    | Split                                        |
| ------------- | -------------------------------- | -------------------------------------------- |
| Screens       | Notebook only                    | Notebook and TV                              |
| Host controls | On the game view                 | On a separate admin view                     |
| Current word  | Hidden, with a button to show it | Visible in the admin view only               |
| TV            | Not used                         | Read-only game view that reacts to the admin |

- The single-screen view never shows anything that would help a player unless the host presses the button. The host is responsible for doing that out of sight.
- In split mode the host sees the word and marks a guess right or wrong. In single-screen mode the host types the guess and the game checks it.
- Both setups show scores, hands, streaks, expiry counters, used letters and the prize position.

## Screens

- **Lobby:** add 2 to 8 players and set how the game ends, turn time, screen mode, the maximum number of wrong word guesses, the optional limit on wrong letters, the hints option and the card shop. A name can't be blank, and no two players can share one (upper or lower case, accents and spaces don't count, so "Ana Lu", "analu" and "Aná Lu" clash). A name is saved with spaces at the ends removed and repeated spaces squeezed to one. This holds for players who join mid-game too. A new game starts with 10 rounds, 60 seconds per turn, 2 wrong word guesses, the TV setup and the shop off.
- **Startup screen:** one big gold card with the upside-down question mark from the card backs and the game's name, with two card backs behind it. The host starts with any key or the Jogar button. While the host sets up the lobby in split mode, the TV keeps this screen with "Já vai começar".
- **Lobby layout:** two columns, with the players in turn order on the left and one row per setting on the right. In windows narrower than 960 px they stack, players on top. More options opens in place, and shows the shop prices or the streak length depending on whether the shop is on.
- **More options:** a section of the lobby, closed by default, for values that rarely change. The rest of the lobby only has what people change often. It holds the streak length and the shop prices.
- **Words page:** in split mode, a page in the admin panel after the lobby and before round 1, also on play again. It lists the words of the game with their categories, and the host can replace any of them with another random word or edit it by hand, choosing its category. A typed word follows the character rule in [rules.md](rules.md), has at most 23 characters and can't repeat one already on the list (accents and upper or lower case don't count). In Rounds games it lists one word per round. In Points and Endless games it lists the first 10, the host can ask for 10 more at a time, and the words after those are drawn during the game without being checked. Meanwhile the TV keeps the startup screen with "Já vai começar". The single screen skips this page, because the host may be playing. Voltar goes back to the lobby and keeps the listed words. When a game ends early, play again lists the words it didn't reach first.
- **Stage:** one component with a read-only TV mode and a full mode with controls. It shows the word, the alphabet, the card hands and the prize star. A phrase too long for one row wraps between words onto a second row instead of shrinking, so it stays readable across the room.
- **Admin panel:** current word, turn controls, letter keyboard, card controls, scoreboard, TV connection status and a button to open the TV window.
- **Admin layout:** players stay on the left and the word stays at the top. The center changes with each moment and shows only the actions that are valid then, such as choosing a target, answering an attack or buying a card. Rare actions, such as removing a player or ending the game, are in a separate menu.
- **Admin keyboard:** during a turn, Space pauses and resumes, unless the menu, the word peek, card details or a card waiting for a discard choice covers it. Esc closes card details, Ctrl Z or Cmd Z undoes, and while a Cut In guess is judged, Shift + Enter marks it right and Shift + ⌫ wrong. Everything else in the admin panel is clicked. Undo names the action it would undo.
- **Word value:** "Vale" shows what a correct word guess would score right now: double the hidden letters, with the guesser's waiting Doubles and All or Nothing counted. Toll doesn't lower it. During a Cut In guess it is the cutter's score (owner decision 109).
- **Key hints:** a control shows a key hint only for a key the screen binds while that control is enabled, in every view. A disabled control keeps its hint.
- **Disabled, not hidden:** a control for something the player or host has, but can't use now, is disabled instead of hidden, because hiding it reads as not having it anymore (owner decision 133). For example, the single screen's Cartas stays, greyed out, while the player holds cards but can't play any. The exception: under the host's manual pause, the single screen's commands (Chutar a palavra, Cartas, Passar a vez, and Recusar and Guardar a carta nova on an incoming card) leave the control line, which shows only "Jogo pausado", Continuar, Desfazer and the menu (owner decision 148).
- **Single-screen layout:** the TV view with one line of controls below it, which changes with each moment. The alphabet in the footer is clickable, and the host clicks or types a letter to call it.
- **Space during a card pick:** on the single screen, while a card's target, position, letter or stolen card is being picked, Space resumes a manual pause but never starts one, so a pause can't buy thinking time (owner decision 127). The host can still pause from the menu.
- **Single-screen word guess:** the host fills in only the missing letters, by typing them or clicking them on the alphabet (owner decision 124), directly on the word, so a guess always has the right length and matches the letters already shown. The game then checks it. If the host pauses from the menu while a guess is open, in the turn or in a Cut In, the control line shows only "Jogo pausado", Continuar, Desfazer and the menu. The letters already typed stay on the word, and Continuar goes back to typing (owner decision 149).
- **Seeing the word:** it is in the game menu, behind a warning screen, and shows only while the host holds the button. It is offered only while a word is in play: it is greyed out at the round end, in the shop and at the podium. Closing it goes back to the game menu, with the clock still stopped.
- **Pause from the menu:** the game menu has one Pausar/Continuar button, on both screens. It is how the host resumes a manual pause that an undo carried into the choice after a miss or a Cut In judgement.
- **Choosing a target:** a split view like the attack countdown, with the attack card on the left and the players listed on the right.
- **Round end and podium:** each round ends with the results, and the game ends with the podium, which offers play again and back to lobby. After the results, the last-place cards wait for the host's Continuar, which can't be pressed until they have all appeared. On the single screen, Enter does nothing at the podium until its animation ends, so a second Enter can't start a new game by accident; clicking works throughout.
- **Mode switch:** the host can change between single screen and split during a game. Switching to split first shows a warning, like the one before seeing the word, because the notebook will show the word and the TV window still has to be opened.

## Card details

Cards on screen show only their name and art, so the interface stays light. Clicking any card opens a modal with its description, type and limits. The one exception: the Deflect card doesn't open while its new target is being picked.

- In split mode, the host clicks the card in the admin panel and the modal also opens on the TV, because the TV view is read-only.
- The host closes it from the admin panel, with a "Fechar na TV" button in the card details header or the Esc key. The single screen has an X at the top right of the stage; the read-only TV has neither.
- The turn timer and every other countdown pause while the modal is open.
- The modal is a band at the bottom of the screen: the large card on the left, and its owner, rules and expiry on the right.
- A dark backdrop covers everything else, including the word and all the players, so only the card information stands out.

## Corrections during a game

The host can fix mistakes and change who is playing without restarting the game, in both setups.

- **Undo:** takes the game back to just before the last action, as a whole: letters, points, cards, streaks and the turn return as they were. The host can press it again to go further back, across round ends, up to the start of the game. Pausing, the game menu, the word peek and card details are not actions, so undo skips them. Countdowns come back with the time they had left.
- **Player leaves:** they are removed from the game: from the turn order, the scoreboard and the podium, and their cards are discarded. If it was their turn, it passes to the next player. They can only come back as a new player, following the rules for joining. If they were being targeted, they drop off the list. If they were the target of an attack waiting on a countdown, the attack ends with no effect and its card goes back to the player who played it. If they played it, the attack ends and the card is discarded. If it was their turn and someone else's Pressure is being aimed or defended, with another player as its target, that card goes back to the player who played it (owner decision 176). A card waiting for their full-hand choice is discarded with their hand. On their shop turn, they skip and pay nothing. Effects they cast or carry, such as a banned letter, Toll, Block, Pressure or Curse, end. If everyone left in the round is out, the round ends as usual. The host can't remove a player when only two are left; they can end the game instead.
- **Player joins:** the host can add someone at the end of a round, but not during the shopping round. They go last in the turn order and start with no cards and the same score as last place, counting only players still playing. They are ignored when the last-place card is given out until they have played one full round, so joining never takes that card, or its chance of a rare, from another player.
