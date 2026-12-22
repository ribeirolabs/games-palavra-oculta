# Making a sound

How to make the sounds in [`sounds.md`](sounds.md) with the owner, one moment of the game per session. It is how the right letter was made on 2026-12-21, and what worked there.

The short version: make a few versions, let the owner **hear them on the real animation**, change what they ask for, and save the pick.

## 1. Look at the moment first

Read the "Feel" section and the sound's row in `sounds.md`, then its scene in [the animations](animations/index.html). Count the separate things that happen on screen. If several happen one after another, each may need its own short sound. The right letter was planned as one sound and became three: the key, each tile that turns, and each time points reach the score. Check whether `sounds.md` already has one of them under another name.

Then try the sounds that are already done. Both streak sounds were made from `points-up` and `letter-right`, at other speeds, and for the diamond the owner preferred that to four new ones. See "Editing is free and exact" below.

## 2. Make the versions

Use the ElevenLabs connector's `creative_generate_in_flow`:

| Setting             | Value                                                               |
| ------------------- | ------------------------------------------------------------------- |
| `node_type`         | `sfx`                                                               |
| `model_id`          | `eleven_text_to_sound_v3`                                           |
| `model_parameters`  | `{"duration_seconds": 0.7}`, with the row's length. It is respected |
| `generations_count` | 2 for each prompt                                                   |
| `flow_id`           | One flow for the whole session                                      |

- **Two different ideas, two versions each,** teaches more than four versions of one prompt.
- Send the prompt without its last sentences, about versions, file names and renaming. Those are only for the website.
- **Cost:** ElevenLabs reported 1 credit per version for sounds under a second. Calling again charges again, so never repeat a call to retry.
- **Don't ask the owner about credits.** The amounts are small, so make the versions you need and only tell them if the credits run out.

## 3. Save them

1. `creative_get_generations`, with the generation ids, returns a link for each file. If one is still `generating`, ask again.
2. Download each `preview_url` with `curl` into `src/sounds/`, as `<sound>-1.mp3`, `<sound>-2.mp3` and so on. The links expire. New rounds continue the numbers, so a number always means the same sound.
3. Check each length with `afinfo`.

You can't hear them. Never say how a sound turned out, only what you asked for and what you measured.

## 4. Test them on the animation

This is the step that matters most. Alone, two versions of the right letter sounded good but too long. On the animation, the length was fine and both were boring.

`tools/sound-test/build.mjs` makes one HTML page: the approved animation, with buttons to choose the sound of each action. It needs no server, and nothing in the game changes.

1. Write a small config. [`letter-right.json`](../../tools/sound-test/letter-right.json) is a finished one, and this one shows the wrong letter with its versions still named:

   ```json
   {
     "scene": "errada",
     "sounds": [
       {
         "file": "letter-wrong",
         "label": "1. Wrong",
         "level": 0.5,
         "names": { "1": "two knocks", "2": "low thud" },
         "at": [0.75]
       }
     ]
   }
   ```

   | Field      | Meaning                                                                                                                 |
   | ---------- | ----------------------------------------------------------------------------------------------------------------------- |
   | `scene`    | The scene's name in `animations/index.html`: open it, pick the scene, and read the end of the address                   |
   | `file`     | The sound's name. Every version in `src/sounds/` becomes a button, by itself                                            |
   | `level`    | Peak volume, from 0 to 1. About 0.5 for a medium sound, 0.4 for a quiet one and 0.25 for a very quiet one               |
   | `names`    | Optional: a few words for each version's button                                                                         |
   | `start`    | Optional: the number of the version chosen when the page opens                                                          |
   | `at`       | Seconds from the start of the scene, once for each time it plays                                                        |
   | `speeds`   | Optional: the play speed of each of those times. 1.12 is one step higher, so a repeated sound can climb                 |
   | `climb`    | Optional: a list of play speeds. Adds a button that plays them in order, for a sound that climbs over several turns     |
   | `patterns` | Optional: named lists of play speeds, one speed for each `at`. Adds a button for each list                              |
   | `last`     | Optional: numbers of times to play, counted from the end, such as `[5, 10, 15]` for a countdown. Adds a button for each |

   `swaps`, beside `scene`, is optional: pairs of old and new text in the animation page, for when the game's scene differs from the design's. [`streak-full.json`](../../tools/sound-test/streak-full.json) uses it to start with every diamond lit.

   A sound with no files yet shows as "Not made yet", so the whole sequence is visible from the start.

2. Build it from the worktree's root. Then ask the owner with a button before opening it, naming the sound and what they will hear (AGENTS.md, "Ask before opening anything"), and open it only when they confirm:

   ```bash
   node tools/sound-test/build.mjs tools/sound-test/letter-right.json
   ```

   ```bash
   open tmp/sound-test.html
   ```

3. Build it again after every round, and ask again before opening it: the sounds are inside the page.

What the page gives the owner:

- **One row for each action.** Choosing a version plays the scene at once. "Off" leaves the other sounds alone.
- **"Three times in a row",** to hear if a sound gets tiring. Most sounds here repeat all game.
- **The same volume for every version.** ElevenLabs files peaked anywhere from -1 to -30 dB, and the louder one always seems better.

**Check it before handing it over,** without opening or playing anything: read the build's output, and check in `tmp/sound-test.html` that every version and time you set is there. When the owner has it open, `window.__log` lists what played, in order.

To try another timing, such as a sound that hits as a tile lands instead of as it turns, change `at` and build again. A sound with a quiet start hits later than it begins, so subtract that time.

## 5. Change and repeat

Ask what is missing in plain words: more punch, shorter, warmer, more notes. Keep every version until the owner says to delete it, and set `start` to their favorite.

What the owner liked so far:

- **Wooden pops with a glowing marimba or kalimba note or chord:** punchy, juicy, like a small win. Two plain marimba notes were boring.
- **Light, crisp cards.** Heavy card slaps were rejected.
- **Exciting, but not too much,** warm, and never high-pitched. A big moment can still go higher: for the complete streak, the owner chose the highest of three, a chord around 465 and 590 Hz.
- **Families:** a small step sounds like the points, only lower, and the big moment like the right letter, only higher.
- **A bouncy double drum hit for "no":** low and round, one hit for each swing on screen, the second lower. Too low was worse: 150 Hz won over 110 and 80 Hz.
- **Not knocks on wood:** they sound like someone at the door.
- **Not sour marimba notes for a mistake:** three versions of an "error" were all rejected.
- **Not a clock, a drum or a heartbeat for the timer:** the owner hated the clock tocks and the drums, and picked a plain wooden pop, the same every second, over a heartbeat and mixes of the two.
- **For time running out, the tick itself, falling:** three ticks, each lower than the one before, made from `timer-tick`. It won over one deep pop, falling marimba notes, double hits on a tongue drum and the low tick twice. Before that, bells, a gong, big pops, horns, klaxons and electric buzzers were rejected. A brass reed in a wooden box was picked on the test page, then rejected in the game as ugly, long and out of place: no buzzers.
- **A sword on the attack's board, not at the countdown:** a low sword drawn from its scabbard, ending on a drum, fits as the board closes over the stage. At the countdown it was rejected: the attack may still be defended, so nothing that sounds like an attack plays there. The countdown opens with one low hit instead.
- **One click for everything:** of three, one was rejected, and two taking turns lost to one that never changes.

**Editing is free and exact.** When the owner likes a sound but not its pitch, or the generator ignores the number of hits, change the file with `ffmpeg` instead of paying for another round. This plays one hit twice, 0.14 s apart, the second at 0.84 speed, which is three semitones lower:

```bash
ffmpeg -i one-hit.mp3 -filter_complex "[0:a]aresample=44100,asplit[a][b];[a]afade=t=out:st=0.1:d=0.08,volume=0.8[x];[b]asetrate=44100*0.84,aresample=44100,adelay=140:all=1[y];[x][y]amix=inputs=2:normalize=0,atrim=0:0.7,afade=t=out:st=0.6:d=0.1" -c:a libmp3lame -b:a 192k two-hits.mp3
```

## 6. Save the pick

1. Save it under the plain name, at the volume heard on the page. Read its peak with `ffmpeg -i <file> -af volumedetect -f null -`, then add the difference. A `level` of 0.5 is a peak of -6 dB, and 0.4 is -8 dB:

   ```bash
   ffmpeg -i src/sounds/letter-right-6.mp3 -af "volume=17.9dB" -c:a libmp3lame -b:a 192k src/sounds/letter-right.mp3
   ```

2. In `sounds.md`, set the sound's row to `Done` and put the prompt that made it there, with the row's last sentences and at most 450 characters in all. Add any new sound, its times and the new totals.
3. Run `pnpm format:check` and commit only your own files, by path. Other sound sessions may share the worktree.
4. A sound that answers a press must start at once. Measure the silence before the hit and cut it: one click came with 90 ms of it.
5. Ask before deleting the numbered versions. The originals stay in the ElevenLabs flow.
