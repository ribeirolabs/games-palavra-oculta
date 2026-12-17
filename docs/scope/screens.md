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

- **Lobby:** add 2 to 8 players and set how the game ends, turn time, screen mode, the maximum number of wrong word guesses, the optional limit on wrong letters, the hints option and the card shop. A name can't be blank, and no two players can share one (spaces and upper or lower case don't count). This holds for players who join mid-game too. A new game starts with 10 rounds, 60 seconds per turn, 2 wrong word guesses, the TV setup and the shop off.
- **Startup screen:** one big gold card with the upside-down question mark from the card backs and the game's name, with two card backs behind it. The host starts with any key or the Jogar button. While the host sets up the lobby in split mode, the TV keeps this screen with "Já vai começar".
- **Lobby layout:** two columns, with the players in turn order on the left and one row per setting on the right. More options opens in place, and shows the shop prices or the streak length depending on whether the shop is on.
- **More options:** a section of the lobby, closed by default, for values that rarely change. The rest of the lobby only has what people change often. It holds the streak length, the shop prices and how much of the word must be hidden for All or Nothing and the Remove Letter cards.
- **Stage:** one component with a read-only TV mode and a full mode with controls. It shows the word, the alphabet, the card hands and the prize star.
- **Admin panel:** current word, turn controls, letter keyboard, card controls, scoreboard, TV connection status and a button to open the TV window.
- **Admin layout:** players stay on the left and the word stays at the top. The center changes with each moment and shows only the actions that are valid then, such as choosing a target, answering an attack or buying a card. Rare actions, such as removing a player or ending the game, are in a separate menu.
- **Admin keyboard:** letters can be typed, and the main actions have shortcuts. Undo names the action it would undo.
- **Single-screen layout:** the TV view with one line of controls below it, which changes with each moment. The alphabet in the footer is clickable, and the host clicks or types a letter to call it.
- **Single-screen word guess:** the host fills in only the missing letters, directly on the word, so a guess always has the right length and matches the letters already shown. The game then checks it.
- **Seeing the word:** it is in the game menu, behind a warning screen, and shows only while the host holds the button.
- **Choosing a target:** a split view like the attack countdown, with the attack card on the left and the players listed on the right.
- **Round end and podium:** each round ends with the results, and the game ends with the podium, which offers play again and back to lobby.
- **Mode switch:** the host can change between single screen and split during a game.

## Card details

Cards on screen show only their name and art, so the interface stays light. Clicking any card opens a modal with its description, type and limits.

- In split mode, the host clicks the card in the admin panel and the modal also opens on the TV, because the TV view is read-only.
- The host closes it from the admin panel, with a button or the Esc key.
- The turn timer and every other countdown pause while the modal is open.
- The modal is a band at the bottom of the screen: the large card on the left, and its owner, rules and expiry on the right.
- A dark backdrop covers everything else, including the word and all the players, so only the card information stands out.

## Corrections during a game

The host can fix mistakes and change who is playing without restarting the game, in both setups.

- **Undo:** the host needs a way to recover from a mistake, such as clicking the wrong letter. How it behaves will be decided while building and playtesting.
- **Player leaves:** they are removed from the game: from the turn order, the scoreboard and the podium, and their cards are discarded. If it was their turn, it passes to the next player. They can only come back as a new player, following the rules for joining.
- **Player joins:** the host can add someone at the end of a round, but not during the shopping round. They go last in the turn order and start with no cards and the same score as last place, counting only players still playing. They are ignored when the last-place card is given out until they have played one full round, so joining never takes that card, or its chance of a rare, from another player.
