# Plan: engine-star-word

## Goal

Only about one word in three shows a prize star. The other rounds have no star, so no letter in them earns a prize card. The same seeds still replay the same stars.

## Scope

- [getting-cards.md, Earning cards](../scope/getting-cards.md#earning-cards), Prize position: "Before each round, a random roll decides whether the word gets a star. Proposed: 1 in 3. When it does, one position is marked with a visible star. … It is never a vowel."
- Owner decisions 34 and 84 in [owner-decisions.md](owner-decisions.md): a chance each round, not a fixed pattern, kept in `config.ts`.
- [README.md](../scope/README.md): Proposed values live in one place in the code.

## Files owned

From the roadmap: `src/engine/actions/startRound.ts` (`pickPrizePosition` and its caller), `src/engine/config.ts` (the star chance only), and their tests: `src/engine/actions/startRound.test.ts`.

## Not included

- No change to how a starless round plays. `prizePosition: null` is already handled everywhere: `prizeCard` in `src/engine/getting/prize.ts` returns early on `null` (tested in `prize.test.ts`, "a round with no prize position earns nothing"), `callLetter.ts` and `cards/x-ray.ts` check for `null`, `view.ts` passes it through, and `WordBoard`, `PeekWord`, `AttackBand` and the animations only draw a star when `slot.index === prizePosition`.
- No new UI or story. A round without a star looks like today's no-consonant word, which the components already show.
- No lobby option for the chance. It is a Proposed value in `config.ts`, like `streakRareChance`.

## Steps

### 1. Roll for the star

`src/engine/config.ts`: add, next to `prizeOdds`:

```ts
// Proposed (getting-cards.md, owner decision 84): chance a word gets a prize star
prizeStarChance: 1 / 3,
```

`src/engine/actions/startRound.ts`, in `newRound`: draw the roll from the same `rng` (`createRng(meta.seed, "startRound")`), after `pickWord`, then pick the position only when it hits:

```ts
prizePosition:
  rng() < config.prizeStarChance ? pickPrizePosition(word, rng) : null,
```

`pickPrizePosition` itself doesn't change: it stays the consonant picker, so its existing tests (never a vowel, space or hyphen; `açaí` gets the ç; `pé-de-moleque`; `kiwi`; no consonant gives `null`) still hold. Update its doc comment and `newRound`'s to mention the roll.

The roll comes after `pickWord`, so every seed picks the same word as before. Only the star changes. No test outside `startRound.test.ts` depends on a star from a real seed: all of them set `prizePosition` through `makeRound`.

`startRound.test.ts`: no config mock. A test that needs a set chance writes it on the real object (`as const` is only a type, the object isn't frozen):

```ts
const chance = config.prizeStarChance;
function setStarChance(value: number) {
  (config as { prizeStarChance: number }).prizeStarChance = value;
}
```

The existing `afterEach` restores it with `setStarChance(chance)`. Add the tests below.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

Commit: `feat: give the word a prize star one time in three`.

## State

No type change. `Round.prizePosition: number | null` already allows a starless round. New config value: `config.prizeStarChance` (`1 / 3`, Proposed).

## Tests

In `startRound.test.ts`, under "word and star", using `newRound(afterRound("ana"), { now: 1000, seed })` with the sample words and the real chance unless a test sets one.

- One seed gives a star: seed S1 → `round.prizePosition` is a number on a consonant. S1 is the first seed from 0 up whose round has a star with the real 1 / 3; the test's comment says so.
- Another seed gives none: seed S2 → `round.prizePosition` is `null`. S2 is the first seed from 0 up whose round has no star; same comment.
- About one word in three gets a star: seeds 0 to 299 → the share of rounds with a star is between 0.25 and 0.42. It is seeded, so the result is fixed. The band only keeps it readable as "about 1 in 3".
- The chance is read from `config.ts`: `setStarChance(1)` → seeds 0 to 49 all have a star; `setStarChance(0)` → all `null`.
- A star from the roll is still never on a vowel: `useWords({ word: "pão de queijo", … })`, `setStarChance(1)`, seeds 0 to 99 → every `prizePosition` is in `[0, 4, 7, 11]` (p, d, q, j).
- The roll doesn't change the word: for seeds 0 to 49, `newRound(…).round.word` equals `pickWord(createRng(seed, "startRound"), []).word`.
- The same seed rolls the same star: seeds 0 to 29, `newRound` twice with the same meta → equal `round.prizePosition`. (The existing "the same seeds replay the same game" covers whole games.)
- A starless round's letters earn no prize card: `useWords({ word: "pão de queijo", … })`, `setStarChance(0)`, `start(afterRound("ana"))`, then `reduce` a `callLetter` for P, D, Q and J in turn (all hits, so the turn stays with the same player), collecting `events` after each action → no `cardEarned` event with `source: "prize"`, and `prizePosition` is `null`.
- A starless round's word guess earns no prize card (owner decision 34): same start with `setStarChance(0)`, then `reduce` a `guessWord` with `guess: "pão de queijo"` → the round ends guessed, and its `events` have no `cardEarned` with `source: "prize"`.
- A word with no consonant has no star even when the roll hits: `useWords({ word: "aí", … })`, `setStarChance(1)` → `prizePosition: null`, the round still starts (extends the existing edge case).

## Risks and questions

- **Fewer prize cards.** The game hands out about a third as many prize cards as before. That is the owner's intent (decision 34); `balance-simulator` can check it once a full game runs.
- **Real path in a mocked file.** `startRound.test.ts` mocks `../cards` with an empty list. `callLetter` and `guessWord` run without card hooks there, and the prize draw doesn't read that list, so a star round would still earn its card. The starless tests therefore check something real. If the default `makeState` settings block a typed guess (split mode), set single mode in that test.
- **Seeds in other tests.** If a test outside this file turns out to rely on a seed-derived star, it fails at `pnpm test:run`. The search above found none; if one appears, the plan needs that file, which this task doesn't own.

No open questions: the scope and decision 84 answer the chance, the timing and where the value lives.
