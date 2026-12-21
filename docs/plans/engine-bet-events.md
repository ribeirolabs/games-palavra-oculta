# Plan: engine-bet-events

## Goal

The engine says when Tudo ou nada is played and how it ends, so [anim-all-or-nothing](anim-all-or-nothing.md) can animate it. After a wipe, the next clock waits for the scene. Nothing looks different yet, except that this clock starts up to 2.15 s later.

## Scope

- [cards.md](../scope/cards.md): All or Nothing, Double, Second Chance.
- [Owner decisions](owner-decisions.md) 47, 100, 101 and 177.

## Files owned

- `E/types.ts`
- `K/all-or-nothing.ts`, `K/double.ts`
- `K/all-or-nothing.events.test.ts` (new)
- `A/guessWord.ts` and `E/afterMiss.ts` (the clock's start only)
- `AN/index.tsx` (two `fileFor` entries)
- `AN/anim-double.timing.ts` (`DROP` only)

**Depends on:** nothing open. No other open task changes `E/types.ts`. The task isn't in the roadmap yet: the session in `main/` adds it.

## Not included

- Any scene. The queue skips an event whose animation file doesn't exist yet.
- A hold for the short drops. A paid bet ends the round, so no clock runs. A lost one takes at most 0.35 s of the next clock, as Double's drop does today.

## State

- `allOrNothingPlayed { player }`.
- `allOrNothingEnded { player, outcome: "paid" | "wiped" | "lost" }`. `lost` is a guess after the bet closed, right or wrong, or a turn that ends without a guess.
- As with Double, no end event comes from a letter, an X-Ray, a Cut In or a leaving player.
- `doubleEnded` doesn't change: one event for all the Doubles. The bet's event comes before it.

`publicView` passes both through. They hold no word and no card, so the TV leaks nothing. `fileFor` is the only place the compiler forces to change, and every other reader of events filters by its own kind.

## Steps

Each step is one commit, followed by the four checks in AGENTS.md.

### 1. Events

- `play`, `scoreGuess`, `guessMissed` and `turnStart` in `K/all-or-nothing.ts` add them. `roundEnd` stays silent, because every round end that still finds a bet comes from a letter, an X-Ray or a Cut In.
- `turnStart` is silent after a letter, with the check `K/double.ts` already has, now exported.
- `fileFor` sends both kinds to `anim-all-or-nothing`.
- **Check:** the event tests, with the existing tests unchanged.

### 2. The clock waits for the wipe

**Owner (2026-12-20): hold it.** It follows decisions 100 and 177.

- `WIPED_SCENE_MS` (1800) lives in `K/all-or-nothing.ts` and `DOUBLE_DROP_MS` (350) in `K/double.ts`, as `G/shop.ts` does. `DROP` in `anim-double.timing.ts` now comes from the second one.
- As in the shop, the clock simply starts from a later `now`:
  - **The turn passes:** `resolveGuess` gives `passTheTurn` a `now` that is 1.8 s later after a wipe, or 2.15 s later when a Double is lost too.
  - **Segunda chance is offered:** `offerAfterMiss` starts the 5 seconds 1.8 s later. The turn timer still stops at the real `now`, or the wait would eat the player's own time.
- Until the wait ends the clock shows its full time, because `timeLeft` never shows more than the timer's length.
- A pause, an undo, a letter or a refused Segunda chance during the wait drops what is left of it, as with Pressure.
- The wait is the same under reduced motion, which the engine can't see. The shop's is too.
- **Size:** two constants, one small helper and one changed line in each of the two files. No new timer, pause reason, action or field.
- **Check:** the clock tests.

## Tests

On "jabuticaba" with 6 of 10 hidden and 4 round points, unless said.

**Events**

- **Played:** one `allOrNothingPlayed`. A refused play adds none.
- **Right guess, open:** `paid`, then `roundEnded`. With a Double: `paid`, `doubleEnded` scored, `roundEnded`.
- **Right guess, closed (5 hidden):** `lost`. With a Double, the Double is still scored.
- **Miss, open:** `wiped`. With a Double, then `doubleEnded` not scored.
- **Miss that puts the player out, with a Double and no Second Chance:** `wiped`, then `doubleEnded`, and the next player's turn starts.
- **Miss by the last player in:** `wiped`, then `roundEnded`.
- **Miss with Second Chance in hand:** only `wiped`, and a Double still waits. Declining then sends only `doubleEnded`.
- **Miss, closed:** `lost`, and the points stay.
- **Turn passed, open and closed:** `lost` once, also when Block skips the next player. With a Double, both events.
- **Both end in one action:** the ids are unique, rise in order and stay below `nextId`.
- **Two Doubles:** `wordValue` goes from ×4 to ×12 when the bet is played. The end sends one `doubleEnded`. A wipe that keeps the turn goes back to ×4.
- **Wrong letter:** only `letterMissed`. With Second Chance the bet stays, and declining sends `lost`.
- **A letter or an X-Ray that completes the word, a right Cut In, the owner leaving:** no bet event.
- **Missed Cut In, another player leaving:** no event, and the bet stays.
- **Reading the views:** no event.

**Clock**

- **Wiped, turn passes:** the next turn's `endsAt` is `now` + 1800 + the turn time. The same when the player goes out, and when Block skips the next one.
- **Wiped with a Double, or with two:** 2150 instead, once.
- **Wiped, next player under Pressure:** `now` + 1800 + 5000, and 5 seconds show until then.
- **Wiped, Segunda chance offered:** the countdown's `endsAt` is `now` + 1800 + 5000, also with a Double. The stopped turn timer keeps what it had at `now`.
- **Segunda chance played during the wait:** the turn goes on with that time.
- **Paused during the wait:** resuming gives the full time with no wait.
- **Miss with a closed bet, or with none:** no wait.
- **Wiped, round over:** no clock.

## Risks and questions

- Until anim-all-or-nothing merges, the clock waits with no scene to see. It only gives the player time.
