# Approved design

These screens and animations are approved by the owner. Match them. When they disagree with [`docs/scope`](../scope/README.md), the scope wins for behavior and these win for looks. Report the difference either way.

## Screens

Each screen is in `screens/` twice:

- **`.html`** is the exact version. Read it for colors, sizes, gradients and SVG icons, and open it in a browser to see the real fonts.
- **`.jpg`** is a quick look. It was rendered without the web fonts, so the lettering and text widths are not final.

Take the look from the HTML (colors, type, proportions, spacing), not its structure or its fixed widths, heights and positions: it was written by a design tool for one window size, with inline styles, and is not production code. Outside the stage, the built layout must adapt to the window, as AGENTS.md says ("Layouts are flexible"). Names, scores and words are samples.

| Screen                                 | What it shows                                                                                |
| -------------------------------------- | -------------------------------------------------------------------------------------------- |
| `startup`                              | Title screen, on the TV and on the notebook                                                  |
| `lobby`                                | Players and game settings                                                                    |
| `lobby-responsive`                     | The lobby as a page that fills the window; wins over `lobby` for layout                      |
| `lobby-responsive-full`                | The same with 8 players and Mais opções open: timer sound, starting cards and prices         |
| `lobby-split-warning`                  | The warning before starting with no TV open                                                  |
| `menu-split-warning`                   | The same warning when switching to the TV during a game                                      |
| `menu-split-warning-tv-open`           | That warning when the TV is already open                                                     |
| `tv-round`                             | The TV during a round                                                                        |
| `player-marks`                         | Curse, Block, Toll and Pressure marks by a name                                              |
| `player-away`                          | An away player ("Ausente"): panel, menu checkbox, greyed cases, target rows and tile         |
| `tv-card-details`                      | A card opened for everyone to read                                                           |
| `tv-attack`                            | Choosing a target, the defense countdown and its outcomes                                    |
| `tv-round-end`                         | End of a round and the podium, with their variations                                         |
| `tv-round-end-toll`                    | A guess that paid a Toll: both shares                                                        |
| `tv-round-end-points`                  | Each player's points by source, every case, with Double's own band                           |
| `round-end-points-ideas`               | Three ideas for the points of the round: the owner picked 3                                  |
| `round-end-double-ideas`               | Three ideas for Double's points at the round end: the owner picked 1                         |
| `tv-round-end-two-rows`                | Round end with a phrase on two rows, "+2" inside the tiles                                   |
| `last-place-card`                      | Last-place card held until Continuar, with ties                                              |
| `tv-shop`                              | Card shop, with a full hand and a face-down defense                                          |
| `host-panel`                           | The host's panel, used together with the TV                                                  |
| `host-panel-responsive`                | The host's turn, smaller and filling the window; wins over `host-panel` for sizes and layout |
| `host-panel-responsive-full`           | The same with 8 players, a long name, the longest phrase and rare cards                      |
| `host-panel-responsive-target`         | Choosing a target in the smaller panel                                                       |
| `host-panel-responsive-menu`           | The Partida menu, with 8 players, the game paused and the length of the timer's sound        |
| `menu-skip-word`                       | "Pular palavra" in the Partida menu: both screens, asking, greyed                            |
| `host-panel-after-miss-locked`         | The pause after a miss while the game is paused, the menu is open or the word is peeked      |
| `host-panel-round-end`                 | The end of a round, with the button to the next one                                          |
| `next-word-ideas`                      | Two ways to check the words before they are played: the owner picked 1                       |
| `host-panel-words`                     | Every word before the game, with Sortear and Editar on each                                  |
| `host-panel-last-place-card`           | Last-place card held until Continuar                                                         |
| `host-panel-podium`                    | The end of the game, with play again and back to lobby                                       |
| `host-panel-podium-tie`                | The same with eight winners and long names                                                   |
| `single-screen`                        | The whole game on one notebook                                                               |
| `single-screen-control-line`           | The control line at 1440, 1200 and 1024 px; wins over the keycaps drawn in `single-screen`   |
| `tv-cut-in-guessing`                   | Cut In: the TV while a player guesses out of turn                                            |
| `host-panel-cut-in-judging`            | Cut In: the host judging that guess                                                          |
| `host-panel-cut-in-two-holders`        | Cut In: two players can cut in                                                               |
| `host-panel-cut-in-many-holders`       | Cut In: the banner when the names need two lines                                             |
| `host-panel-cut-in-paused`             | Cut In: the banner while the game is paused                                                  |
| `host-panel-cut-in-paused-two-holders` | Cut In: the banner paused with two or more players                                           |
| `single-screen-cut-in-two-holders`     | Cut In on one notebook: two players can cut in                                               |
| `single-screen-cut-in-typing`          | Cut In on one notebook: typing the guess                                                     |
| `single-screen-cut-in-paused`          | Cut In on one notebook: the game paused                                                      |
| `pressure-anytime`                     | Pressure and Cut In offers, all cases                                                        |
| `host-panel-pressure-anytime`          | Playing Pressure or Cut In out of turn                                                       |
| `tv-double-waiting`                    | An active Double: lifted with "×2" until the turn ends                                       |
| `tv-double-waiting-two`                | Two active Doubles, "×4"                                                                     |
| `host-panel-double-waiting`            | The host's turn with an active Double                                                        |
| `host-panel-responsive-double`         | The same in the smaller panel; wins for sizes and layout                                     |
| `tv-double-full-hand`                  | Three held cards and an active Double: four places                                           |
| `host-panel-double-full-hand`          | The same in the host's smaller panel                                                         |
| `double-tile-points`                   | What each closed tile earns while a Double is active, at every tile size                     |
| `tv-x-ray-position`                    | X-Ray: the TV while a position is picked                                                     |
| `single-screen-x-ray-position`         | X-Ray: picking a position on one notebook                                                    |
| `single-screen-x-ray-position-wrapped` | X-Ray: picking on a two-row phrase, hovering the star                                        |
| `single-screen-x-ray-position-paused`  | X-Ray: the pick while the game is paused                                                     |
| `host-panel-x-ray-position`            | X-Ray: the host picking in the top word                                                      |
| `host-panel-x-ray-position-details`    | X-Ray: card details open over the pick                                                       |
| `tv-banned-letter`                     | Letra proibida: the TV while the letter is picked                                            |
| `single-screen-banned-letter`          | Letra proibida: picking the letter on one notebook, hovering E                               |
| `single-screen-banned-letter-paused`   | Letra proibida: the pick while the game is paused                                            |
| `host-panel-banned-letter`             | Letra proibida: the host picking on the alphabet                                             |
| `card-cancel-window`                   | The 5 s window to cancel a played card: host bar, ring button on the stage                   |
| `all-or-nothing-closed`                | Tudo ou nada: why Jogar is grey, an active bet with its chip, and one that closes            |
| `cards-detail`                         | Every card with its text                                                                     |
| `cards-table`                          | Every card as it looks in a hand                                                             |
| `brand`                                | App icon, favicon and link preview image                                                     |

The `*-responsive` screens, `lobby-split-warning`, the two `menu-split-warning` pages, `host-panel-after-miss-locked`, `host-panel-round-end`, `host-panel-words` and the two `host-panel-podium` pages are live pages (approved by the owner): open the HTML and resize or zoom the window to see them rearrange. Unlike the others, their CSS is meant to be read for layout too. Their images use the real fonts, and a number at the end of an image's name is the window's width.

The TV screens are drawn at 1920x1080; in the game the stage stretches to the window's shape, as [technical.md](../scope/technical.md) (Screen sizes) says, so match the design at its own size. A board taller than that has more states below the main one. `stone.png` is the background texture.

## Animations

Open `animations/index.html` in a browser. It plays every approved animation, with slow motion, a timeline and a button for each step. Its script has the timings: each `to(...)` call is an object, a start time, a duration in seconds and the values it ends with. It is a reference for timing and movement, not code to copy.

## Sounds

[`sounds.md`](sounds.md) lists every sound, when it plays and the ElevenLabs prompt that makes it.

## Look

- Simple wins: plain shapes, one clear focus, few effects. No glows, light rays, cracks or brick texture beyond what is already here.
- The numbers that matter, such as the score, are the biggest thing on screen. Positions and labels stay small.
- Things move like objects: they lift, turn, hit and settle. The same object travels from one screen to the next instead of fading out and in.

## Changing the design

Screens change in the design tool first. Then the files here are exported again.
