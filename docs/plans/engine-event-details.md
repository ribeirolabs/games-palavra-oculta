# Plan: engine-event-details

## Goal

Three engine events carry the details their animations need. A letter's chips show the points it really scored, so a cursed letter shows 0 and a doubled one 2. A full-hand purchase drops its discard from the right slot. The round end turns over exactly the tiles that were still hidden. Players see this only once the `anim-*` tasks use it.

## Scope

- Roadmap row `engine-event-details`: "Animations show the real points under Curse and Double".
- [rules.md](../scope/rules.md), Scoring: a letter scores 1 per position it reveals. [cards.md](../scope/cards.md):
  - **Curse:** "The target's next correct letter earns no points".
  - **Double:** "Your next letter or word guess scores double".
  - **X-Ray:** the letter scores only when it appears more than once.
- [getting-cards.md](../scope/getting-cards.md), Full hand: the discard happens only if the purchase goes through.
- AGENTS.md: the TV never shows which defense a face-down card is. A slot index says nothing about the card.

## Files owned

From the roadmap:

- `src/engine/types.ts`, `src/engine/actions/callLetter.ts`, `src/engine/cards/x-ray.ts`, `src/engine/round.ts` and `src/engine/actions/shopBuy.ts`.
- Their tests: `callLetter.test.ts`, `callLetter.edge.test.ts`, `x-ray.test.ts`, `x-ray.edge.test.ts`, `round.test.ts`, `shopBuy.test.ts` and `shopBuy.edge.test.ts`.

**Needed but not owned:**

- `src/engine/view.test.ts`: its `bought()` helper builds a `shopBought` by hand (line 246). Once `discardedIndex` is required, it stops compiling, and the fix is one line, `discardedIndex: null`. `card-deflect` owns `E/view.ts` and so its test, and it can run at the same time.
- `src/animations/index.stories.tsx` builds a `letterRevealed` by hand (line 26), and `anim-kit` owns it. It needs `points: 1`.

See Risks for the ways out.

## Not included

- **No change to `view.ts`.** `publicView` already spreads every event it doesn't mask, so the new fields pass through. Tests here check that.
- **No Curse or Double letter tests.** Neither card exists in main yet. `card-curse` and the Double task add their own `scoreLetter`, and their tests should assert the event's `points` (see Risks).
- **No points on `roundEnded`.** A guess's real word points (Double, All or Nothing) aren't asked for. `anim-round-end` shows "+2" per tile, as the design does.

## State

In `src/engine/types.ts`, `GameEvent`:

- `letterRevealed` gains `points: number`, documented as "What the letter scored, after card hooks: 0 under Curse, doubled under Double, 0 for an X-Ray that finds one position".
- `shopBought` gains `discardedIndex: number | null`, documented as "The hand slot `discarded` came from, or `null`".
- `roundEnded` gains `revealed: number[]`, documented as "Positions still hidden when the round ended, which the end screen turns over, in ascending order. Empty after a completed word".

`PublicGameEvent` needs no change. `shopBought`'s `Omit<…, "discarded">` keeps `discardedIndex`.

## Steps

### 1. `points` on `letterRevealed`

- `types.ts`: the field.
- `callLetter.ts`: the event gets `points: scored.points`, the points after every `scoreLetter` hook, the same number added to the score.
- `x-ray.ts`: the event gets `points`, the local value after Double.
- Tests that compare the whole event with `toEqual` get the field: `callLetter.test.ts:140`, `callLetter.edge.test.ts:337` and `:373`, and `x-ray.test.ts:87`. Then the new tests below.
- `index.stories.tsx` and `view.test.ts` are handled as Risks says.

**Check:** all four commands.

### 2. `discardedIndex` on `shopBought`

- `types.ts`: the field.
- `shopBuy.ts`: `discardedIndex: discard ?? null`, beside `discarded`. `discard` is already checked as an integer in the hand's range when the hand is full, and is `undefined` otherwise.
- Tests comparing the whole event get the field: `shopBuy.test.ts:185` and `:326`, and `shopBuy.edge.test.ts:208`. Then the new tests.

**Check:** all four commands.

### 3. `revealed` on `roundEnded`

- `types.ts`: the field.
- `round.ts`, `closeRound`: `revealed` is every position of `state.round.word` where `letterAt` isn't `null` and that isn't in `state.round.revealed`. It is read from `state`, before the card hooks run, though no hook reveals letters. A small `hiddenPositions(word, revealed)` in `round.ts` sits beside its use. `word.ts` isn't owned, and `hiddenCount` stays as it is.
- Every caller (`callLetter`, `guessWord`, `chooseCard`, `playerLeaves`) goes through `closeRound`, so they all get it with no change.
- `round.test.ts:79` gets the field. Then the new tests.

**Check:** all four commands.

## Tests

Named after the rule each one shows. Each test's state comes from `makeState` (`src/fixtures`).

`callLetter.test.ts`:

- **"a letter scores 1 for each position it reveals, and its event says so":** a word with "A" at two hidden positions, Ana calls "A". The event has `points: 2`, and Ana's score rose by 2.
- **"the event's points are the points the score gained":** "R" at one position. `points: 1`, equal to the score's change.
- **"the public view passes a letter's points through":** after the call above, `publicView(next).events` has the same `points`.

`x-ray.test.ts`:

- **"an X-Ray on a letter that appears once scores nothing":** the position of a letter found once. The event has `points: 0` and `prize: false`.
- **"an X-Ray on a letter that appears twice scores 1 per position":** `points: 2`.
- **"an X-Ray with Double active doubles its points and uses Double up":** a `double` effect on the player, and a letter found twice. `points: 4`, and the effect is gone.
- **"an X-Ray that scores nothing leaves Double for the next letter":** a `double` effect, and a letter found once. `points: 0`, and the effect stays.

`shopBuy.test.ts`:

- **"a full hand's purchase names the slot it discards":** a hand of three, `discard: 1`. The event has `discardedIndex: 1`, and `discarded` is the card that was at slot 1.
- **"a purchase with room in the hand discards nothing":** a hand of two, no `discard`. `discarded: null`, `discardedIndex: null`.
- **"a discarded defense shows its slot but not its card":** a full hand with a face-down `shield` at slot 0, `discard: 0`. In `publicView(next).events`, `discardedIndex: 0` and `discarded: { faceDown: true }`, and the serialized view doesn't contain `"shield"`.

`round.test.ts`:

- **"a guessed round's end lists the positions still hidden":** the word "PÃO DE QUEIJO" with some letters revealed, `closeRound(state, { kind: "guessed", by })`. `revealed` lists the hidden letter positions in order. The spaces are left out, and so are the revealed positions.
- **"a completed word ends with nothing left to reveal":** every letter revealed, `{ kind: "completed" }`. `revealed: []`.
- **"when nobody guesses, the end reveals every hidden letter":** everyone out, `{ kind: "nobody" }`. `revealed` lists every hidden position, hyphens left out ("guarda-chuva").
- **"the public view passes the round end's revealed positions through":** `publicView(next).events` has the same `revealed`.

## Risks and questions

- **Two files outside this task.** Both are a one-line fix to a hand-built event, and both stop compiling the moment a field becomes required. Ways out, in order of preference:
  1. The roadmap makes `anim-kit` depend on `engine-event-details` (`anim-kit` owns `index.stories.tsx` and adds `points: 1`). It also gives this task the `bought()` line of `view.test.ts`, with `card-deflect` merging after it.
  2. The fields become optional. That is rejected: "filled by every path" is then unchecked, and every animation has to handle `undefined`.
- **Curse and Double tasks.** Their letter paths add the points through `scoreLetter`, so `points` follows for free. Their plans should add one assertion on the event's `points` (0 and doubled).
- **`revealed` reads like `round.revealed`.** The two mean opposite things: the round's revealed positions, against what the end reveals. The doc comment says so. The roadmap's name is kept.
