# Sounds

Every sound the game needs, when it plays, and the ElevenLabs prompt that makes it. Nothing is generated or wired yet.

## Feel

The game looks like a card table in an old stone room: dark stone, a wooden table, heavy cards with brass and gold edges. So every sound is something on that table being touched, never a synth, a cartoon or an arcade beep. Each material has one meaning, which makes the sounds easy to tell apart in a loud room:

- **Brass and bells:** something good.
- **Dull wood and stone:** something bad, or over.
- **Paper and card:** a card or a tile moves.
- **Steel:** an attack or a defense.
- **Wood clicks:** the clock.

Sounds are dry and start at once, as things on screen do: they lift, turn, hit and settle. What happens all the time is short and quiet, and only the end of a round and the podium are big.

## How to generate them

Checked in the ElevenLabs docs on 2026-12-20 ([overview](https://elevenlabs.io/docs/overview/capabilities/sound-effects), [web guide](https://elevenlabs.io/docs/creative-platform/playground/sound-effects), [API](https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert)).

- **Model:** pick SFX v3. It follows prompts more closely and is better at musical sounds. The older v2 goes away on 2027-03-01.
- **Duration:** set it by hand to the length in the table. On automatic, the sound may outlast its animation. The docs disagree on the minimum (0.1 or 0.5 seconds), so nothing here asks for less than 0.5.
- **Looping:** off for all of them. No sound here loops.
- **Prompt influence:** the default is 30%. Start near 60%, so the set stays consistent, and lower it if the results are dull.
- **Prompt length:** the website takes up to 450 characters. Every prompt here fits.
- **Cost:** 40 credits per second when the duration is set. The website makes four versions each time, and the docs don't say whether the price covers all four.
- **Order:** make `letter-right`, `letter-wrong`, `card-play` and `attack-hit` first. If those four sound like one family, the rest will follow.
- **After:** trim any silence at the start, or the sound lands late.

## The sounds

Times such as "at 0.68 s" count from the start of that animation, and "event" is a `GameEvent` in [`types.ts`](../../src/engine/types.ts). **Level** is how loud a sound is next to the others. Lengths are in seconds.

### Host

| Action             | When it plays                                                                                                | File    | Length | Level      | Priority  | Prompt                                                                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------ | ------- | ------ | ---------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Clicking something | Any button, letter key, card or lobby control that works. Also each letter typed or clicked in a word guess. | `click` | 0.5    | Very quiet | Must have | One-shot of a small wooden game piece tapped once on a wooden table, very short, soft and light. Dark stone-and-brass card room, close-miked, warm, dry, no reverb, no voices. |

### Letters and words

| Action            | When it plays                                                                                                                                       | File           | Length | Level  | Priority     | Prompt                                                                                                                                                                                                                  |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | ------ | ------ | ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Right letter      | `letterRevealed`, when the letter lands on its key, at 0.68 s. X-Ray too.                                                                           | `letter-right` | 0.7    | Medium | Must have    | One-shot of a small brass bell struck once, bright and friendly, with a light wooden tap at the start and a quick fade. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.                    |
| Wrong letter      | `letterMissed`, as the word shakes, at 0.75 s.                                                                                                      | `letter-wrong` | 0.7    | Medium | Must have    | One-shot of two quick dull knocks on thick hollow wood, the second lower, like a closed door saying no. Muted, no ringing. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.                 |
| A tile turns over | Each tile that turns, in `letterRevealed` (from 1 s, every 0.3 s) and `roundEnded` (from 0.3 s). Also an earned or bought card as it turns face up. | `card-turn`    | 0.5    | Quiet  | Nice to have | One-shot of a single thick playing card flipped over and snapped flat on a wooden table, crisp and very short. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.                             |
| Streak grows      | `letterRevealed`, when the new diamond lands in the tray (`diamondAt`). Not after X-Ray. See [Streak steps](#streak-steps).                         | `streak-step`  | 0.5    | Medium | Must have    | One-shot of one small gemstone dropped into a brass tray, a single clear high metallic ping with one steady pitch, very short. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.             |
| Streak complete   | `cardEarned` with source `streak`, as the diamonds light up, at 0.4 s. Replaces `card-arrive`.                                                      | `streak-full`  | 1.5    | Loud   | Must have    | One-shot of a fast rising run of small brass bells and gemstones ringing one after another, ending in a bright golden chime. Triumphant but short. Dark stone-and-brass card room, close-miked, warm, dry, no voices.   |
| Right word guess  | `roundEnded` with `guessed`, at the start, before the tiles turn. Cut In too.                                                                       | `word-right`   | 1.5    | Loud   | Must have    | One-shot of a large brass bell struck hard over two quick rising warm brass horn notes, victorious and sure. Strong start, short fade. Dark stone-and-brass card room, close-miked, warm, dry, no voices.               |
| Wrong word guess  | A guess judged or checked as wrong, at once. Cut In too. Also when it puts the player out.                                                          | `word-wrong`   | 1.2    | Loud   | Must have    | One-shot of a heavy wooden beam dropped on a stone floor, followed by one low muted brass horn note sliding down. Heavy and disappointed, not comic. Dark stone-and-brass card room, close-miked, warm, dry, no voices. |

### Turns and time

| Action           | When it plays                                                                                                                                                                 | File          | Length | Level  | Priority  | Prompt                                                                                                                                                                                                    |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------ | ------ | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Turn changes     | The current player changes: after a wrong letter, with the panels, at 1.2 s; after a wrong word, once `word-wrong` ends; on a pass, at once. Also each new buyer in the shop. | `turn-change` | 0.6    | Quiet  | Must have | One-shot of a heavy wooden token slid across a wooden table and stopped with a soft knock. Calm and neutral. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.                 |
| Time is ending   | Once per second over the last 5 seconds of any countdown: turn, defense, pause after a miss and shop. Silent while paused. A turn under Pressure starts ticking at once.      | `timer-tick`  | 0.5    | Medium | Must have | One-shot of a single tick of a large old wooden and brass clock, one tight hard click with no echo, tense. Only one tick. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.    |
| Time has run out | Any of those countdowns reaches zero, once.                                                                                                                                   | `timer-up`    | 1.2    | Loud   | Must have | One-shot of a deep old iron gong struck once and quickly damped by hand, with a low wooden thud under it. Final and serious. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music. |

### Cards

| Action             | When it plays                                                                                                                                                                                           | File          | Length | Level  | Priority     | Prompt                                                                                                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------ | ------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A card is played   | Any card leaves a hand, attacks included: `cardPlayed`, `doublePlayed`, or a `playCard` action for cards with nothing to choose. Not for Cut In or defenses, which have their own sounds.               | `card-play`   | 0.6    | Medium | Must have    | One-shot of a thick playing card pulled fast from a hand and thrown through the air, a quick papery swish rising upward. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.                                 |
| A new card arrives | `cardEarned` from the prize star, or from Card Steal, at 0.45 s. `shopBought`, as the bought card moves forward. `lastPlaceShown` at 0.45 s, once for all the cards. The same sound for every card.     | `card-arrive` | 1.2    | Medium | Must have    | One-shot of a playing card sliding out of a deck, then a soft warm shimmer of small brass chimes, like receiving a gift. Curious and pleasant. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.           |
| The card is rare   | On top of the sound above, when a rare card is shown. A rare card is never a defense.                                                                                                                   | `card-rare`   | 1.5    | Loud   | Nice to have | One-shot of a deep golden resonant bell with a bright sparkling metallic shimmer swelling over it, precious and powerful, like opening a treasure chest. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music. |
| A card goes away   | The host picks a discard for a full hand, or a shop purchase throws one out, at 0.45 s. Also `doubleEnded` when it scored nothing. Cancelling a pick uses it too, as the card falls back into the hand. | `card-drop`   | 0.6    | Quiet  | Nice to have | One-shot of a single playing card dropped flat onto a wooden table, a soft papery flap and a low dull pat. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.                                               |

### Attacks and defenses

| Action                     | When it plays                                                                                                                          | File              | Length | Level | Priority  | Prompt                                                                                                                                                                                                                          |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ----------------- | ------ | ----- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Attack waits for an answer | The defense countdown opens (phase `reaction`), each time in a chain. Then `timer-tick` follows.                                       | `attack-warning`  | 1.2    | Loud  | Must have | One-shot of a steel sword drawn quickly from its scabbard, ending on one low tense drum hit. Threatening and clear. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.                                |
| Attack hits                | `attackHit`, at the impact: 0.54 s after a countdown, 0.6 s with none. `letterBanned` too, as the card lands on the letter, at 0.45 s. | `attack-hit`      | 1.2    | Loud  | Must have | One-shot of a heavy iron mace smashing into stone, one hard deep impact with small stone debris falling after it. Brutal but short. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.                |
| Shield stops the attack    | `attackDefended` with Shield, at the clash, 0.78 s.                                                                                    | `defense-block`   | 1.0    | Loud  | Must have | One-shot of a sword blow stopped dead by a thick iron shield, one solid ringing metal clang, strong and reassuring. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.                                |
| Capture keeps the attack   | `attackDefended` with Capture, at the clash, 0.78 s.                                                                                   | `defense-capture` | 1.0    | Loud  | Must have | One-shot of a heavy iron trap snapping shut, then one quick turn of a metal lock. Clever and satisfying. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.                                           |
| Attack is sent elsewhere   | `attackRedirected`, with Reverse or Deflect, at the clash, 0.78 s.                                                                     | `defense-return`  | 1.0    | Loud  | Must have | One-shot of a steel blade glancing off another blade, a bright scraping ring, then a fast whoosh flying away to the side. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.                          |
| Cut In                     | Someone plays Cut In and the guess opens (phase `cutInGuess`). Replaces `card-play`.                                                   | `cut-in`          | 1.0    | Loud  | Must have | One-shot of an open palm slammed hard on a wooden table, making coins and cards jump and rattle, then sudden silence. Surprising, an interruption. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music. |

### Rounds, shop and podium

| Action                   | When it plays                                                                                                                                                                        | File            | Length | Level   | Priority     | Prompt                                                                                                                                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------- | ------ | ------- | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leaving the title screen | The host presses a key or Jogar, and the lobby opens.                                                                                                                                | `game-open`     | 2.0    | Medium  | Nice to have | One-shot of a heavy wooden door opening into a stone room, then one warm low brass chord with a soft golden bell. Mysterious and inviting. Dark stone-and-brass card room, close-miked, warm, dry, no voices.               |
| A round starts           | A new word appears, the first round included. Replaces `turn-change`.                                                                                                                | `round-start`   | 1.5    | Medium  | Must have    | One-shot of a deck of thick cards riffled fast and dealt in a quick row onto a wooden table, ending with one light brass tap. Fresh and eager. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music. |
| End of a round           | `roundEnded` with `guessed` or `completed`, as the headline arrives (`titleAt`).                                                                                                     | `round-end`     | 2.5    | Loud    | Must have    | One-shot of a short warm brass fanfare, four notes rising to a held golden chord, with one low timpani hit under the last note. Proud and celebratory. Dark stone-and-brass card room, close-miked, dry, no voices.         |
| Nobody got the word      | `roundEnded` with `nobody`, as the headline arrives (`titleAt`).                                                                                                                     | `round-nobody`  | 2.0    | Medium  | Must have    | One-shot of a low muted brass horn playing three slow falling notes, ending on a dull stone thud. Gloomy with a little humor. Dark stone-and-brass card room, close-miked, warm, dry, no voices.                            |
| Pedestals rise           | At the round end, once as the row rises (`riseAt`) and, after a right guess only, again as the guesser's grows. At the podium, once for each group that rises, the winners included. | `pedestal-rise` | 1.2    | Quiet   | Nice to have | One-shot of a heavy block of stone sliding upward against stone, a low steady grind that stops with a solid thump. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.                             |
| Points change hands      | `shopBought`, as the price counts off the score. At a round end, as a Toll moves part of the points.                                                                                 | `coins`         | 0.8    | Medium  | Nice to have | One-shot of a small handful of heavy gold coins poured quickly onto a wooden table, bright metallic clinks. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no music.                                    |
| The winner is coming     | `podium`, as the winners start to rise (`winnersAt`). It ends as they land.                                                                                                          | `podium-roll`   | 1.7    | Medium  | Nice to have | One-shot of a tense timpani drum roll growing steadily louder, then cut off suddenly at its loudest point. Dark stone-and-brass card room, close-miked, warm, dry, no voices, no melody.                                    |
| The winner               | `podium`, as the title arrives (`titleAt`). The biggest sound in the game.                                                                                                           | `podium-win`    | 4.0    | Loudest | Must have    | One-shot of a grand royal brass fanfare with timpani and large golden bells, rising to one long triumphant final chord that fades out. The win of the whole game. Dark stone-and-brass hall, warm and rich, no voices.      |

That is 29 files: 22 must have and 7 nice to have, about 35 seconds of sound.

## Streak steps

One file, `streak-step`, makes every step. The game plays it faster to raise its pitch, so the steps always match, which separate generations would not. Each step is higher than the one before:

| Diamond    | 1   | 2    | 3    | 4    | 5    |
| ---------- | --- | ---- | ---- | ---- | ---- |
| Semitones  | 0   | 2    | 4    | 7    | 9    |
| Play speed | 1   | 1.12 | 1.26 | 1.50 | 1.68 |

The streak can be 3, 4 or 5 long, so the last diamond plays its own step and then `streak-full` follows. With the card shop on there are no streaks, so neither plays.

## Keeping secrets

- **Face-down defenses:** every new card arrives with the same `card-arrive`, whoever gets it and whatever it is. A face-down defense makes no `card-turn`, because it doesn't turn on screen either. Discarding one sounds like discarding any card.
- **Shield, Capture, Reverse and Deflect** sound different only when one is used. The countdown has already shown them to everyone by then. `attack-warning` is the same for all of them.
- **The word:** a right or wrong letter sounds only when it lands, not when the host clicks it, so the click never gives it away. Typing a word guess makes the same `click` for every letter. Seeing the word makes no sound beyond the click on its button.

## Left out on purpose

- **The title screen's animation:** browsers block sound until the first click or key, so it can't be heard.
- **The pause, the menu, card details and undo:** the click is enough, and an undo must not replay old sounds.
- **The star coming loose, points flying to the score, rank arrows and the last-place card at the round end:** another sound plays within a moment of each.
- **A streak card's flight, a captured card's and anything landing in a hand:** the sound before it already said what happened.
- **A streak lost, and the points wiped by a missed All or Nothing:** the wrong letter, the wrong guess or the turn change says it.
- **A blocked player losing the turn:** the room hears one `turn-change`, for the player who does get the turn.
- **A rare card expiring and letters removed by a card:** small changes next to a bigger moment.

## Notes for wiring

- These moments have no event, so they must be read from the state changing: a wrong word guess, a turn change, the countdowns, the start of a defense countdown, Cut In, a new round, and a full-hand discard.
- With reduced motion the animations are shorter or skipped, so the times above don't hold: play the same sounds at the shorter animation's moments.
- Events play one after another, so a sound waits for its own animation, not for the action.

## To decide

The scope says nothing about sound, so these wait for the owner. Once answered, they go into `docs/scope` and this section goes away.

1. **Which window plays sound when the TV and the admin are both open?** Recommended: only the notebook's. Both windows run in the same browser, so either can play through the TV's speakers when the computer's sound output is the TV. The notebook's is the one the host clicks, and [browsers can keep a page silent](https://developer.chrome.com/blog/autoplay) until someone does. The catch: the sounds must match the TV's animations, so the notebook has to follow the same timings. The alternative is the TV playing the game and the notebook only the clicks, but then someone may have to click on the TV window once for it to make sound.
2. **Is there a mute or a volume control?** Recommended: one mute button in the game menu and the lobby, remembered between games. The TV's remote already sets the volume.
3. **Is there background music?** Recommended: none in version 1. People need to hear each other, and it would cover the quiet sounds.
4. **How long does the clock tick?** Recommended: the last 5 seconds, as written above. That means the 5 second defense countdown, the 5 second pause after a miss and a turn under Pressure tick from start to end. The alternative is ticking only on the turn timer, or from 10 seconds.
