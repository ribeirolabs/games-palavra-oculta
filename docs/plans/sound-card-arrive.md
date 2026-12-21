# sound-card-arrive

**Goal:** Every new card arrives with the same light pop and two kalimba notes, as it appears on screen.

**Scope:** [technical.md](../scope/technical.md) (Sound), [getting-cards.md](../scope/getting-cards.md) and [sounds.md](../design/sounds.md) (the "A new card arrives" row, Keeping secrets, Notes for wiring). It extends [play-sounds](play-sounds.md) and [play-flip-sounds](play-flip-sounds.md). The owner picked version 5 on 2026-12-21, at a level of 0.5.

## When it plays

| Case                                                                        | `card-arrive`                                                                     |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| A card from the prize star, with a full hand too                            | 0.45 s into its scene, which waits for the letter's and for a streak card's       |
| A card taken with Card Steal                                                | At 0.45 s                                                                         |
| The last-place cards on their own screen, one or several                    | Once, at `FIRST_AT` (0.45 s), as the first one pops in                            |
| The only last-place card, when it goes to a full hand: it has its own scene | At 0.45 s                                                                         |
| A bought card                                                               | As it comes forward: step `m` of the shop's scene, 0.1 s before it starts to turn |
| A streak's card                                                             | None: `streak-full` only                                                          |
| The starting hand, and the last-place card in the results                   | None. The results keep `card-free`                                                |
| Undo, a reload, the TV's window                                             | None, and an undo stops one still to come. `useSounds` already does this          |
| Reduced motion                                                              | At once, once per action, for every case above that has it. The card still shows  |

`card-turn` follows as today: 0.85 s later in the earned-card scene, 0.1 s later in the shop, and never for a face-down defense or with reduced motion.

## Files owned

`src/sounds/card-arrive.mp3`, `src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `tools/sound-test/card-arrive.json`, `docs/design/sounds.md`

## Not included

- `card-rare`, which will play on top later.
- Any change to the animations, `useSounds` or the engine. `fix-streak-card-dismiss` is changing `anim-earn-card.tsx` and its timing file, so the 0.45 s stays a constant in `cues.ts`, named and commented like the scene's.

## Steps

### 1. The cues

In `cues.ts`, add the name, `ARRIVES_AT = 0.45`, and in `sceneSounds`:

- **`cardEarned`**: after the checks that already leave out `shop`, `start` and a `lastPlace` with `lastPlaceCards`, only `prize`, `steal` and `lastPlace` add `card-arrive` at `before + ARRIVES_AT`, reduced motion included.
- **`lastPlaceShown`** (new case): `card-arrive` at `secondsBefore + FIRST_AT`.
- **`shopBought`**: `card-arrive` at `boughtSteps(...).m`, whenever its `cardEarned` exists, also face down and with reduced motion. Today's early return must go: only the `card-turn` keeps the `reduced` and `faceDown` checks.

`soundsFor` already moves everything to 0 with reduced motion.

### 2. Tests

In `cues.test.ts`, with real engine states where it can:

- A prize card, with and without a full hand: at the letter's length plus 0.45, before its `card-turn`. After a streak's card: after that scene too, and only one `card-arrive`.
- A stolen card and a lone last-place card: at 0.45, face down too, so the sound never tells a defense.
- Last-place cards through `nextRound`: one player with room, two tied, and two tied with one full hand. Each gives one `card-arrive`, at 0.45.
- A bought card: at `m`, with and without a discard, face down too.
- A streak's card, a captured card (`capture`, which no action emits today), the starting hand and the round end: none.
- Reduced motion: once, at 0, also for a prize with a full hand and a bought defense.

The existing tests that list every sound of a prize, stolen, last-place or bought card gain it, reduced motion included. "a prize card after the streak's adds no sound" gets a new name.

### 3. Docs

`sounds.md`: the row, already `Done`, names the lone last-place card; the intro's "The game plays only…" gains the new card.

### 4. Delete the other versions

`src/sounds/card-arrive-1.mp3` to `-8.mp3` were never committed, but `cues.ts` bundles every file in the folder. Delete them once the owner approves this plan; the ElevenLabs originals stay in its flow.

### 5. Check

The checks in `AGENTS.md`, with `pnpm test:stories src/hooks/useSounds.stories.tsx`. Then the owner tries it with `pnpm dev`: a prize star, a Card Steal, the last-place cards before round 2 or later, and an undo as a card arrives.

**The owner can't try the shop in the game:** it has no screen until `wire-shop`. The tests cover it, and the first purchase after that merge should be heard, since the two sounds start 0.1 s apart there.

## Risks

`wire-shop` and `Sound: playing a card` may touch `cues.ts` and `sounds.md`: merge `main` right before asking for the merge.
