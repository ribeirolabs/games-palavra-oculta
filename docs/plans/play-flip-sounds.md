# play-flip-sounds

**Goal:** Everything that flips over on screen makes the `card-turn` sound as it starts to turn, most of all the letters left at the end of a round.

**Scope:** [technical.md](../scope/technical.md) (Sound) and [sounds.md](../design/sounds.md) (the "A tile turns over" row, Keeping secrets, Notes for wiring). It extends [play-sounds](play-sounds.md) and [play-streak-sounds](play-streak-sounds.md). The owner asked for it on 2026-12-21.

## Every flip in the game

Found by searching `src` for every 3D turn, mirrored scale and hidden back face.

| What flips                                                                                       | Event                                       | Starts at                                            | Sound today | After                       |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------- | ---------------------------------------------------- | ----------- | --------------------------- |
| Tiles of a right letter, X-Ray too                                                               | `letterRevealed`                            | `FIRST_TILE_AT`, `TILE_GAP`, `STAR_TURN_AFTER`       | Yes         | Same                        |
| Letters left at the round end, after a right guess or when nobody got it                         | `roundEnded`                                | `TURN_AT` + `turnGap` each                           | No          | **One per letter**          |
| A streak's card                                                                                  | `cardEarned`, `streak`                      | `TRAY_FLIP_AT`, or `FLIP_AT` with no tray            | Yes         | Same, but not for a defense |
| The prize star's card, a stolen card, and a last-place card when the only one is for a full hand | `cardEarned`, `prize`, `steal`, `lastPlace` | `FLIP_AT`                                            | No          | **Yes**                     |
| A bought card                                                                                    | `shopBought`                                | `m + 0.1`, inline in `anim-shop.tsx`                 | No          | **Yes**                     |
| The Reverse card, one full spin                                                                  | `attackRedirected` with `reverse`           | `CLASH + 0.08`, inline in `anim-attack-redirect.tsx` | No          | **Yes**                     |
| The All or Nothing icon, turning to its grey side                                                | `letterRevealed`, `letterMissed`            | `letterCountsAt`                                     | No          | No, decision 3              |
| The title screen's card                                                                          | None                                        | 1.15                                                 | No          | No, decision 3              |

Not flips: cards turning slowly while idle, the menu and `HostControls` (the search only hit the word "flip"), last-place cards shown together, card details, undo, discards, and Capture, whose card flies without turning.

## Decisions to approve

1. **One sound per letter at the round end, however many.** They are 0.2 to 0.4 s apart after a guess, up to 9 letters, and closer with more. When nobody got the word they are 0.14 s apart, so it sounds like a deck riffled fast. A word completed by its last letter turns nothing more, so it adds nothing.
2. **Reverse gets it too.** It turns over once completely, 0.08 s after the cards clash. The planned `defense-return` will play at the clash; if both together are too much, that task can drop this one.
3. **Two flips stay silent.** The small All or Nothing icon turns 0.35 s after a tile, which already sounds, or on a miss, where `letter-wrong` says it. The title card turns before the first click, when browsers block sound.
4. **A streak's face-down defense goes silent.** It plays `card-turn` today although it doesn't turn, against sounds.md. This fixes it.
5. **With reduced motion,** the round end plays `card-turn` once, at once, as a right letter does. Cards and Reverse add none: the card is already face up, and Reverse shows no turn.
6. **A right guess's letters play `points-up` too.** The owner added this after listening, on 2026-12-21. Each plays as its letter's points pop in, `POINTS_POP_AT` after the tile starts to turn, always the same note: the owner tried it rising and preferred it flat. Nothing when nobody got the word or the guess scores nothing.

## Files owned

`src/sounds/cues.ts`, `src/sounds/cues.test.ts`, `src/animations/anim-shop.timing.ts`, `src/animations/anim-shop.tsx`, `src/animations/anim-attack-redirect.timing.ts`, `src/animations/anim-attack-redirect.tsx`, `docs/design/sounds.md`

## Not included

Other sounds of these moments: `card-arrive`, `word-right`, `round-end`, `defense-return`. No new file and no volume change.

## Steps

### 1. Share the times

No time changes.

- `anim-shop.timing.ts`: `shopSteps` also returns `flipAt`, `m + 0.1`, and `anim-shop.tsx` uses it. Split `boughtSeconds` so a `boughtSteps(event, view)` gives all the steps; `boughtSeconds` returns its `end`.
- `anim-attack-redirect.timing.ts`: add `REVERSE_TURN_AT = CLASH + 0.08`, used by the scene.

### 2. The sounds

In `sceneSounds` in `cues.ts`:

- **Wait for the scenes before.** Move the `before` sum out of the `cardEarned` case into a small function, and use it for `cardEarned` and `roundEnded`: a Double or an All or Nothing can end first. Nothing else plays before a round end: a wrong letter never ends the round. `shopBought` and `attackRedirected` always come first in their action.
- **`roundEnded`**: when `roundEndSteps(...).turning`, one `card-turn` for each of `event.revealed`, at `before + TURN_AT + turnGap * i`.
- **`cardEarned`**: nothing for `shop` and `start`, nor for `lastPlace` with `view.lastPlaceCards`, as in the scene. Otherwise `card-turn` at `before` plus its flip time: `TRAY_FLIP_AT` only for a streak's card with `view.turn`, `FLIP_AT` for every other. None if the card is `faceDown` or motion is reduced. `streak-full` stays the streak's only.
- **`shopBought`**: `card-turn` at `boughtSteps(...).flipAt`, unless the `cardEarned` after it is `faceDown` or motion is reduced.
- **`attackRedirected`**: with `reverse`, `card-turn` at `REVERSE_TURN_AT`, unless motion is reduced.

A prize card right after a streak's card sounds 0.1 s late: `sceneSeconds` counts the longer of the streak card's two lengths, on purpose. That is a fifth of the turn, so it stays.

In `sounds.md`: update the intro line and the "A tile turns over" row with these moments, change the "streak card plays `card-turn`" note for a face-down defense, add the All or Nothing icon to "Left out on purpose", and say in the reduced-motion note that tiles sound once while cards and Reverse stay silent.

### 3. Check

Every check in `AGENTS.md`, with the stories of the shop, redirect and `useSounds`. Then the owner listens with `pnpm dev`: a right guess with many letters left, a round nobody got, a prize card, a Card Steal, a purchase, a Reverse, and an undo in the middle of a round end.

## Secrets

`card-turn` is the same for every card. Its silence for a face-down defense says only what the TV already shows. The round end's letters are public by then. Undo cancels what is still to come and replays nothing, in `useSounds`, which doesn't change. Only the host's window plays.

## Tests

`cues.test.ts`, with real engine states where it can:

- Round end by a guess: one per hidden letter, at `TURN_AT` and `turnGap` apart. With one letter: a single one at 0.3.
- Nobody got it: 0.14 apart. After a lost All or Nothing: later by its scene.
- Completed: none. A guess with a Double: later by the Double's scene, and the streak's card after it all.
- Prize card: at the letter's length plus `FLIP_AT`. The same with a full hand. After a streak's card: after its scene.
- Stolen card, and a lone last-place card: at `FLIP_AT`. With `lastPlaceCards`, `shop` and `start`: none.
- A face-down defense, from a streak, the shop or a lone last-place card: no `card-turn`; `streak-full` still plays.
- Bought card: at `flipAt`, with and without a discard.
- Reverse: at `REVERSE_TURN_AT`. Deflect: none.
- Reduced motion: one at 0 for the round end; none for cards or Reverse.

Existing tests that change:

- "a card that isn't the streak's is silent" uses face-down cards, so it would pass without testing anything. It becomes face up: `prize`, `steal` and `lastPlace` turn, the others don't.
- The two right guesses that fill the streak gain the round end's `card-turn`s, and the reduced-motion guess gains one.
- "a streak's card turns over" and the `useSounds` stories expect a turn at 5.5. If the card they draw is a defense, use another seed or card.

## Risks

The fast riffle when nobody got a long word may sound crowded. If it does by ear, tell the owner and suggest one sound for every second letter.
