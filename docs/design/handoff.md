# Design handoff

Notes for the session that takes over design work. Read [README.md](README.md) first: it covers the screen files, the animation page, and the three "Look" rules. This file is the reasoning and the unwritten rules behind them.

The design session is cleared between requests, so this file is its memory. Add new decisions, rejected options and promises here before each clear. When and how to clear: [the inbox README](../../inbox/README.md#clearing-between-requests).

## Where the sources live

| What            | Where                                                           | Notes                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Design canvas   | https://claude.ai/artifact/M1NDTtrUGBsmAPmgH4kCQZ               | Every screen as an artboard, in sections 1 to 8. Rejected options are kept in section 5. The `.html` files in `screens/` were exported from these boards. Only the owner can open it. The design session edits it with the artifact tools (slug `a203d8eb-575d-4af9-9f52-0123e6e87d8a`; read its `SKILL.md` first): change the board, then export the frame to `screens/`, so the two stay in step. |
| Animations      | https://claude.ai/artifact/2aSoc7LWh5sYk1nYKqujpL               | The same page as `animations/index.html` (slug `0cc495c6-ed70-454d-a1f8-997f027cff41`). Change both together.                                                                                                                                                                                                                                                                                       |
| First scope doc | https://claude.ai/artifact/F59duopRpM41xisz5Q2J1m               | Out of date. `docs/scope` replaced it.                                                                                                                                                                                                                                                                                                                                                              |
| Design inbox    | `/Users/work/Code/ribeirolabs/games/palavra-oculta/main/inbox/` | How implementation agents ask for designs. Read its README. You answer `design/<task>.md` in `dev/<task>.md`, set the message to `answered`, and commit the screens you changed.                                                                                                                                                                                                                    |

To change an existing screen, edit its `.html` here and render a new `.jpg` without web fonts, as the README says. Boards with several states hold every frame in one file, so change the one frame and keep the rest byte-for-byte.

## Principles, and why

- **The stage is read from a couch, across a room.** Everything there follows from that: big type, one focus per moment, high contrast, and nothing that needs leaning in to read.
- **Simple wins.** The owner cut every decorative layer he was shown: brick texture, cracks, light streaks, loud rays, strong glows, wreaths, initials in circles, diamond-shaped timers. What stayed is dark carved stone, plain panels, straight gold lines as dividers, round timers, and a few soft rays reserved for rare cards and the podium.
- **The number that matters is the biggest thing.** Scores, points won and the countdown are large. Positions, labels and round info stay small.
- **One clear focus.** When one thing needs attention, such as an attack, a card's details or a choice, the rest of the screen goes under a dark backdrop, `rgba(9,10,10,.96)`, and only what the room must read stays above it.
- **Things are objects.** Cards and tiles lift, turn, hit and settle. The same object travels between screens, rather than one fading out while another fades in. Beats are short (0.2 to 0.6 s), and results hold long enough to read (1.5 to 2.5 s). No particles, confetti, long fades or camera tricks, beyond a small shake on a hit.
- **Short labels, not sentences.** Buttons say "Pular", "Jogar", "Fechar na TV". A sentence goes in a subtitle only when the host needs it to decide.
- **Easy to build in React and Tailwind.** Prefer layouts that are flex rows and stacks, with theme colors, over hand-placed art.
- **It's a web page, so design for any window.** We don't control where the game opens: a small notebook, a big monitor, a TV. The stage is a board scaled to the window, but the admin panel and the lobby are responsive pages. For those, don't hand over one fixed board: show or describe a small, a normal and a very wide window, and say what flexes, what wraps or scrolls, and what keeps its size. Keep their controls at normal notebook sizes; the couch rules are for the stage.
- **A long name is cut, never the sentence around it.** Names have no maximum length. Inside a sentence the name gets its own "…" ("Maria Eduarda Albuq… começa"), and the rest wraps.
- **Type:** Frank Ruhl Libre for titles and player names, Share for the interface, Work Sans 800 for word letters and the alphabet.

## Rules followed but not written down

### On the TV

- **Never shown:**
  - the hidden letters, at any moment, including while someone picks an X-Ray position
  - which defense a face-down card is (and the host panel doesn't show it either)
  - anything typed during a word guess, including a Cut In guess
  - the host's word peek, or the menus
  - which shortcut keys exist
- **Readability:**
  - Smallest text is 26 px at 1920×1080.
  - Tiles never shrink to fit a long phrase: it wraps onto a second row between words. Two-row tiles are 184 px tall at the stage's 0.548 zoom.
  - On the "Ninguém acertou" and "Palavra completa" round ends, a two-row word drops to 157 px tiles, because of their detail line. The word never sits over the podium names.
- **The current player:**
  - Their panel is wider (440 px vs 320 px) with a gold bar under it.
  - Their big cards sit in the footer hand, at the bottom right.
  - Other players' panels show only mini cards.
- **Whose turn is visible on screen, so text doesn't repeat it.** This is why the letter-limit status is just "Sem mais letras", with no name.

### How states are shown

- **Disabled:** stays visible, never hidden, so the layout doesn't jump. It uses the `off` button style. It is flat, grey and at 60% opacity (owner decision 35), also when a pause, the menu or the word peek disables it. The control line's quiet commands have no frame, so they only get the grey `#8a9390` and the 60%, keycaps included. Only the Cut In banner's buttons are dashed and at `opacity: .45` while paused.
- **Paused:** greyed. Panels become flat `#1a1d1c` with a grey border, text goes grey, and the timer ring turns grey. A gold "Continuar" (Espaço) is the one live control. Countdowns show "parado".
- **Colors carry meaning, and nothing else uses them:**

  | Color                      | Meaning                        |
  | -------------------------- | ------------------------------ |
  | green `#4f9470`            | right                          |
  | red `#e0705f`              | wrong, urgent, time up         |
  | purple `#86699f`           | the prize star                 |
  | blue `#7fa6c0` / `#35506a` | reactions (Cut In)             |
  | gold                       | the main action and highlights |
  | grey green                 | defenses                       |

- **Out of the round:** a greyed panel with "Fora da rodada".
- **Waiting effects ride on the object.** A played Double stays lifted in the hand with a "×2" badge until the turn ends (owner, 2026-12-20: it doubles every point of the rest of the turn), and its icon sits to the right of "Palavra vale" (owner, 2026-12-21), reading "×4" with two active. With an All or Nothing on too, the icons sit side by side in the order played. It is no longer a held card: beside three held cards the hand shows four smaller places, and the host's player row leaves it out. A Cut In player gets a blue tab under their panel. An active All or Nothing stays lifted the same way with a "×3" badge, and its chip sits to the right of "Palavra vale" (owner, 2026-12-21); once half or less of the word is hidden the badge goes, the card drops most of the way back and greys, the chip turns grey, and "Vale" drops to normal. See `all-or-nothing-closed`. Every waiting card stays in the place it was played from, with no jump to the front, and held cards fill the other places; five places shrink evenly, with no cap: 108.6 px wide with the usual 12 px gaps, and the "×2" at 0.784 of its four-place size (30 px text, over the 26 px minimum). The host's row of five wraps at 360 px or narrower, in the same order (design session, 2026-12-20).
- **Closed tiles show what a letter earns while a Double is active** (owner, 2026-12-21): "+2", "+4" with two, with the round end's badge in the round end's place. On the host panel a small badge sits over the tile's bottom edge. Without a Double no tile shows points. The badge is part of the closed face, so it turns with it, and a called letter's number lifts off it and flies to the score. See `double-tile-points`.
- **A disabled Jogar can say why.** All or Nothing puts a short reason under its grey Jogar ("Metade da palavra já aberta", "Sem pontos nesta rodada"), on the host panel, never on the TV. On the single screen the reason goes to the left of Jogar in the control line, on one line at 18 px, so the bar stays 90 px for every card.

### Host panel and single screen

- **The host panel asks one question at a time and shows only the actions that are valid now.** The owner picked this over a fixed console, and over a TV mirror with buttons around it.
- **Every action has a keycap.**
  - The single screen's control line has framed buttons, with the keycap beside the label, and quiet commands, with the keycap under it.
  - When room runs out, things give way in this order: first the gaps between commands shrink, then the undo label shortens to "Desfazer", then the status text truncates with an ellipsis.
  - "Desfazer" is the last command on the right, before the menu, in every moment, so it doesn't move when a card opens a picker. It goes on the far left only when nothing else is there (the pause after a miss, the defense countdown). It stays enabled during a pause.
  - See `single-screen-control-line`. It wins over the keycaps drawn inside the `single-screen` frames.
- **The Partida menu starts with Pausar, or a gold Continuar when the host has paused the game.** The clock is always stopped while the menu is open, so a note under the button says what happens next: "Ao fechar, o jogo continua" or "Ao fechar, o jogo fica pausado". The menu's head stays and the rest scrolls. In the host panel it opens at the panel's right edge, not the window's.
- **"Som nos últimos segundos" sets how long a countdown ticks** (design session, 2026-12-21): Desligado, 5 s, 10 s or 15 s, with the lobby's option buttons. In the lobby it is the first row of Mais opções, with the shop on or off. In the Partida menu it sits right under Pausar and its note, with the other clock control. Rejected: beside the screen mode button, because with 8 players it falls below the names and needs scrolling on a small notebook, in the middle of a turn.
- **Undo names what it undoes.**
  - Host panel: "Desfazer · letra O", with a dot.
  - Single screen: "Desfazer letra O", without one.
  - Undo is disabled while card details are open.
- **Pickers can be backed out of, guesses can't.** A card that opens a picker (target, X-Ray position, Card Steal, Banned Letter) has a quiet "Cancelar" (Esc) that works as an undo: the card goes back to the hand and the turn timer gets back the seconds spent picking (owner decision 110). The Cut In guess has no Cancelar: Ctrl Z is the only way back. Cancelar works only for the first 5 s of the turn timer (owner decisions 195 to 197); see `card-cancel-window`. On the host panel a bar empties on the button, which then greys out. On the single screen and the TV a ring "Cancelar" pill sits in the caption after the seconds (clickable on the single screen only), and disappears when the window closes. On the target and Card Steal boards, which keep their seconds in the word band, the pill sits at the band's right on both screens (after the seconds it would hit the longest word; owner, 2026-12-20), and Card Steal's second pick brings it back growing in. The single screen's control line has no Cancelar during a pick.

### Working with the owner

- **Check every request against `docs/scope` before drawing.** Scope wins for behavior. A gap in the rules goes to the owner, never to a guess. Requests can be wrong: say so and draw what works.
- **Draw it before answering.** Several picks that looked fine in words failed once drawn, like "+2" chips above the tiles, which hit the title. Render at real size and look at it.
- **Exploring a change:**
  - Put the options side by side, at least three.
  - Include options other than the one he suggested.
  - Number them with short Portuguese names ("1. Nome curto").
  - Give your pick and why.
  - Once he chooses, the pick is the only thing left on its board.
- **Talking to him:** keep messages short; he asks for this. He talks about a "separate canvas" when he means a new board next to the others, not a new file.
- **Language:** game text is Brazilian Portuguese. Everything else in the repo is English.
- **Sample cast:** Bia, Leo, Nina (playing now), Davi, Rui (out of the round). Sample word: "Aeroporto", with the star on position 8.

## Options rejected, and why

| Rejected                                                                                              | Chosen instead                                                           | Why                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Admin panel that mirrors the TV with buttons around it                                                | Panel that asks one question at a time                                   | Too crowded. The chosen one is "cleaner and more dynamic".                                                                                                                             |
| Fixed admin console with every action always visible                                                  | Only valid actions shown                                                 | Same reason.                                                                                                                                                                           |
| Points flying to the podium                                                                           | The pedestal grows                                                       | Flying points were busy. Growth reads as a score.                                                                                                                                      |
| Share image option A                                                                                  | Option B                                                                 | The owner's pick.                                                                                                                                                                      |
| Icon, favicon, startup screen and share image with an upright "?"                                     | Upside down, like the card backs                                         | Matches the in-game look.                                                                                                                                                              |
| Simplifying the attack and defense screens                                                            | Kept as built                                                            | Wait for playtesting to decide whether they or their animations are too much.                                                                                                          |
| Round end, two-row word: "+2" chips above the top row, beside the tiles, or overlapping the row below | "+2" badge inside each raised tile                                       | Above hits the title. Beside has no room, since tiles overlap. Overlapping hides tile numbers. Below the second row hits the podium names. One-row words use the badge (decision 155). |
| Cut In: TV tab showing the card name                                                                  | Tab reading "Está chutando"                                              | It says what's happening, not which card.                                                                                                                                              |
| Cut In: Cancelar during the guess                                                                     | No Cancelar                                                              | Owner's rule: once played, the guess must be made.                                                                                                                                     |
| Cut In: "Davi e Bia podem usar Fura-fila" with several holders                                        | "Quem chutou com Fura-fila?" plus name buttons                           | The names are already on the buttons. The long title didn't fit.                                                                                                                       |
| Cut In: banner reading "Até a primeira letra ou carta de Nina"                                        | "Até a vez de Nina acabar"                                               | Owner decision 157: a Cut In can be played at any point of another player's turn, so nothing closes it before the turn ends.                                                           |
| Host card details: "Fechar na TV" at the bottom of the text                                           | In the details header, top right                                         | The scope asks for close at the top right. The bottom spot was easy to miss.                                                                                                           |
| Letter-limit status with the name, plus a hint "Chute a palavra ou passe a vez"                       | "Sem mais letras" alone                                                  | With five commands on the line, any status with a name was cut to a few letters. The hint repeated buttons already on the line.                                                        |
| Waiting Double shown as a mark on the player panel                                                    | Lifted card in the hand with "×2" or "×4"                                | Owner's idea: the card itself shows it's waiting.                                                                                                                                      |
| X-Ray on the TV: caption only                                                                         | The X-Ray card plus caption                                              | Mirrors the attack's target picker, so the room sees why the card left her hand.                                                                                                       |
| Banned Letter on the TV: a caption only                                                               | The card plus caption, with the word and the alphabet above the backdrop | Same as X-Ray. The alphabet is where the ban lands, and the word is what the letter is chosen against.                                                                                 |
| Round points: letter points in a line at the pedestal's foot                                          | Stacked bands, one per source                                            | The owner's pick (2026-12-20): it's clear how many points came from letters and how many from the word, and he loves the Toll's band.                                                  |
| Round points: one total with its parts listed under it                                                | Stacked bands                                                            | Same pick. Its parts were the smallest text, hard to read with eight players.                                                                                                          |
| Double at the round end: each band split in two, or the total with a "8 a mais" strip                 | A band of its own with the card's icon, last, under Letras               | The owner's pick (2026-12-20). Split bands were cramped with no room for the icon; the strips had the smallest text. The other bands show their points without Double, so they add up. |
| Double's points as a "×2" on the band                                                                 | "+N"                                                                     | A band can mix normal and doubled letters.                                                                                                                                             |
| Eliminar 3 letras: cards spread from the left                                                         | Three cards centered on the stage                                        | They sat 28 px off center.                                                                                                                                                             |
| Checking the next word once per round, at the round end                                               | Every word before the game, each with Sortear and Editar                 | The owner's pick (2026-12-20). They also asked to type a word by hand.                                                                                                                 |
| Host card details open over the X-Ray pick                                                            | Details can't open during the pick                                       | Owner decision 111. The frame `host-panel-x-ray-position-details` stays but isn't built.                                                                                               |
| Cancel window: a number in the label ("Cancelar 3"), or the same control on every screen              | Bar on the host button; ring pill in the stage caption                   | The owner's mix (2026-12-20). A second number beside the turn seconds competed with them; on the single screen the stage is where the player looks, so the control moved there.        |
| All or Nothing active: no badge, or only a chip by "Palavra vale" and no card in the hand             | Lifted card with "×3", and its chip to the right of "Palavra vale"       | The owner (2026-12-21): the same as Double, so both cards read alike. This replaces their 2026-12-20 pick of no badge.                                                                 |
| All or Nothing closed: limits ticked in the details, or a lock on the card                            | Reason under the grey Jogar                                              | Owner's pick: the reason sits where the player looks.                                                                                                                                  |
| All or Nothing: five footer places capped at four                                                     | All places narrower (about 112 px)                                       | The owner (2026-12-20): a cap would hide a card the player has. Reasons under Jogar, in order: half open, "Já tem um valendo", no points.                                              |
| All or Nothing on the single screen: reason under Jogar in a 130 px bar, for that card or for all     | Reason beside Jogar, bar at 90 px                                        | Design session (2026-12-20): a taller bar resizes the stage between cards, or takes room from every card for one reason.                                                               |

## Unfinished or promised

- **The responsive lobby and host panel are still pictures on the design canvas** (section 10), one board per window size. The live pages in `screens/` are the source: change those first, then redo the boards. `host-panel-after-miss-locked` joins them once the owner approves it.
- **`host-panel-words` and `next-word-ideas` are not on the design canvas yet.** In Points and Endless games the words page shows the first 10 words and "Ver mais 10 palavras" (owner, 2026-12-20), as drawn in `next-word-ideas`.
- **The single-screen bar in `all-or-nothing-closed` was drawn only in `screens/`**, not on the design canvas.
- **The older `host-panel` frames show key hints that aren't bound** (Shift →, 1, 2, Esc on Cancelar). The scope's "Admin keyboard" and "Key hints" win; the responsive frames leave them out.
- **The older single-screen frames show key hints too.** The owner delayed shortcuts (2026-12-20): a new screen draws only Espaço (pause and resume) and Ctrl Z (undo).
- **Keys already built stay** (2026-12-20): Enter, Esc, the Cut In judging keys, and Enter on the last-place card's Continuar. Pressão and Fura-fila are click only, and Fura-fila loses keys 4 to 9 (decision 175).
- **Working on the design canvas:** static pages go in as they are; responsive ones go in as one picture per window size. Section 11 holds the Toll, the marks, the last-place card, Pressão and the round's points. Free space: below y 19300. Read the live `canvas.json` before adding a board.
- **Dobro has its own group on the animation page** (owner, 2026-12-21): played, a second one played, undone, right letter, right guess, and turn end. It moves as Tudo ou nada does: on a right guess the card drops and only its icon flies to the score. On the host panel the icon replaces the "×2" beside "Vale"; "Letra vale" keeps its "×2".
- **Tudo ou nada has its own group on the animation page** (owner, 2026-12-21): played, played beside a Double, undone, half open, right guess, miss, unused turn end, and right guess beside a Double. Played, the card lifts and gets "×3" while its chip flies to the right of "Palavra vale" and the number counts up. At every end the card drops and the chip tells how it went: it flies to the score, knocks the round's points off, or falls. A closed bet only ever drops, because a flight would promise the triple. "Palavra vale" never jumps: every fall uses one count-down, a right letter's included. The earlier trip of the whole card to the label and back was dropped after the owner saw it live.
- **Small cases of the bet and Double icons, in words only** (design session, 2026-12-21; the owner will judge them in the game): a bet still on when a letter completes the word drops with its icon, never tossed. When one icon leaves and the other stays, the gap closes in 0.25 s; an icon about to leave too doesn't slide. Only undoing the play itself is animated. The stage is never narrower than 1920 px, so the line never has to move left for the icons.
- **Idle motion has its own group on the animation page, "Em repouso"** (approved by the owner, 2026-12-20): the stage at rest, the timer's last 15 seconds, and a card shown on its own. The six motions are the owner's picks from a prototype. Added by design: 3D turns follow a smooth circle; in the timer's warning the light and the other players' small cards settle, so the shaking panel is the only thing moving in the top row; every motion grows from rest after a card lands and is flat before it leaves. While paused the stage's motion settles in 0.3 s, which is described in words only. If a full game with eight players feels busy, calm the other players' small cards first.
- **Marks leaving a name have their own group on the animation page, "Marcas"** (design session, 2026-12-21; the owner will judge it in the game): one exit for all four. The mark swells to 1.45, shrinks away, then the space closes. Curse waits for the moment the first "+1" would have shown, because the exit explains the missing points. After a turn change it starts as the plate lands (0.55 s), so the panels settle first. Rejected: a fall, as the bet's icon does (at 36 px it crosses the player's cards), a different motion per card, and a lift (there is no room above the small panel's mark).
- **The turn change has its own group on the animation page, "Troca de vez"** (design session, 2026-12-21; the owner will judge it in the game): the wooden plate with the gold bar slides to the new player in 0.55 s, over the stone panels and under every name and card, while the panels resize and the hands swap. With nobody on the plate before (a new round, a player who left), it falls from the top. The admin's 0.3 s slide is in words only. Rejected: only the bar travelling (too small to catch the eye from the couch), the new player's small cards flying to the hand (up to six cards crossing the word every turn), and stopping at a blocked player on the way (slows every skip; the mark leaving already says why).
- **Playing Segunda chance is in the group "Na vez"** (design session, 2026-12-21; the owner will judge it in the game): the big card shrinks from the prompt to the player's name in 0.5 s while the veil lifts, and the plate dips as when a turn arrives, because the turn stays there. Rejected: the card growing and fading with the veil, because it says nothing about whose turn it is and the page's objects land instead of fading. The admin's turn controls come in as its card details do (0.2 s, rising 12 px).
- **Card details have their own group on the animation page, "Detalhes da carta"** (owner, 2026-12-21): the card travels from its place on screen to the big card's place while the band rises, and back on closing, over a game that already runs. Jogar sends the big card straight into the play. Double and All or Nothing land in their lifted place first (0.32 s), and only then does the icon leave, so the icon, the count and the tiles' "+2" all run 0.32 s later than from the hand (design session, 2026-12-21, in words only). Rejected: keeping the times (the icon arrives before its card lands), and the icon leaving from the big card (a huge "×2" crosses the word). If its place is gone at closing, it leaves with the band. Rejected: rising with the band (no link to the clicked card), and travelling in but leaving with the band (a card that drops reads as used up). The admin's fade is described in words only.
- **The animation page has no Toll scene** at the round end. Its motion is described in words only. Double has one, "Acertou com Dobro".
- **Never drawn:**
  - two-row "Ninguém acertou" and "Palavra completa" round ends (only their sizes are given)
  - the host panel paused during an X-Ray or Banned Letter pick (described in words)
  - the Banned Letter card landing on the alphabet after the pick (motion only, in `inbox/dev/anim-ban-letter.md` until that task closes)
  - Cancelar on a picker: the card travelling back into the hand (described as motion only, in `inbox/dev/anim-cancel-play.md` until that task closes)
  - the active Double popping on a hit and dropping at the turn's end, the hand going from three places to four, and a doubled word under a Toll (Double opens first, then the Toll takes from both bands) (motion only, in `inbox/dev/round-end-double.md` until that task closes)

  I promised to draw any of these if the design reviewer asks.

- **Animations missing from `animations/index.html`:**
  - Cut In, which has no animation at all
  - the active Double's pop on a hit
  - the "+2" badge popping inside a tile on two-row round ends
  - the nobody-can-afford shop notice and the skipped-buyer scene (owner decisions 86 and 88; their wording is proposed in those tasks)
- **The `single-screen` frames still draw the old keycaps beside quiet commands.** `single-screen-control-line` overrides them. Redraw the frames when convenient.
- **The new "Sem mais letras" status is a wording change.** The owner hasn't confirmed it yet.
- **The share image** was never exported as a PNG. Its title font didn't load where it was made, so render it somewhere the fonts load.
- **Sample data differs between frames of the same moment.** For example, the hand in `tv-double-waiting` doesn't match `host-panel-double-waiting`. Only the feature being shown is binding.
