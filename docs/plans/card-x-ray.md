# Plan: card-x-ray

## Goal

A player plays X-Ray and picks a hidden position by its number. Its letter is revealed everywhere it appears. If it appears more than once, they score 1 point per position, doubled by an active Double; if only once, nothing. The streak doesn't move, a curse stays on, and revealing the star this way loses the prize card for the round.

## Scope

- [cards.md, Card list](../scope/cards.md#card-list), X-Ray: "If it appears more than once, you score 1 point for each position, as if you had called it. If it appears only once, you score nothing. Revealing the prize position this way loses its card for the round. The reveal doesn't count toward the streak, and doesn't reset it. With Double active, the X-Ray points are doubled and Double is used up. A cursed player still scores the X-Ray points, and the curse stays".
- [getting-cards.md, Earning cards](../scope/getting-cards.md#earning-cards), Prize position: "unless it is revealed with X-Ray".
- [rules.md, Turns](../scope/rules.md#turns): accents don't matter, so A also reveals Ã.

## Files owned

From the roadmap: `src/engine/cards/x-ray.ts`. Under the "Tests and stories" rule, also `src/engine/cards/x-ray.test.ts`.

## Not included

- No turn or timing check and no removing the card from the hand: `engine-play-card`.
- No `choosePosition` handler: `engine-card-choice` (wave 4) calls `play` with the chosen position, puts the phase back to `turn` and runs the round-end check.
- No round end when X-Ray reveals the last hidden letters: `engine-card-choice` runs `roundOver` and `closeRound` (`engine-round-state`).
- No call to getting. X-Ray never earns a prize or streak card, so it doesn't call `afterReveal`; it marks `round.prizeLost` instead. `getting-prize` still tests an X-Ray reveal.
- No Double card: `card-double` (wave 6). X-Ray only reads and removes Double's effect.

## Steps

### 1. The X-Ray card

`src/engine/cards/x-ray.ts` default-exports a `CardDefinition`: `id: "x-ray"`, `type: "advantage"`, `timing: "turn"`, `needs: "position"`.

- `canPlay(state)`: a round is on and `hiddenCount(round.word, round.revealed) > 0` (`src/engine/word.ts`). No hidden-word limit.
- `play(state, { player }, meta, choice)` (the shape from `engine-card-play-meta`; X-Ray ignores `meta`):
  - Refuse (return the state unchanged) when there is no round, `choice?.kind !== "position"`, `letterAt(word, position)` is `null` (a space, a hyphen, out of range), or the position is already revealed.
  - `letter = letterAt(word, position)`, `positions = positionsOf(word, letter)`.
  - `points = positions.length > 1 ? positions.length : 0`.
  - Double: an effect with `card: "double"` and `on: player`. When `points > 0` and it exists, double the points and remove that effect.
  - Add `points` to the player's `score` and `roundPoints`. Leave `streak`, `streakFrozen` and every other effect (a curse included) alone.
  - `round.revealed` gains `positions`, `round.called` gains `letter`, and `round.prizeLost` becomes true when `positions` includes `round.prizePosition`.
  - Add `{ id: nextId, kind: "letterRevealed", player, letter, positions, prize: false }` and raise `nextId`.

`src/engine/cards/x-ray.test.ts`: the tests below.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

No type changes. Writes `Player.score`, `Player.roundPoints`, `RoundState.revealed`, `called`, `prizeLost`, `effects` (removing Double), `events` and `nextId`. Used as they are: `CardDefinition`, `CardChoice` `position`, `ActiveEffect`, `GameEvent` `letterRevealed`, `letterAt`, `positionsOf`, `hiddenCount`.

## Tests

`x-ray.test.ts`, on `makeState()` (word "pão de queijo", positions `p0 ã1 o2 _3 d4 e5 _6 q7 u8 e9 i10 j11 o12`, where `_` is a space), ana playing. `xray(state, position)` calls `play(state, { player: "ana", card: "x-ray" }, { now: 0, seed: 0 }, { kind: "position", position })`.

- X-Ray is registered: `getCard("x-ray")` has `type: "advantage"`, `timing: "turn"`, `needs: "position"`.
- A letter that appears once scores nothing: position 0 → `revealed: [0]`, score and `roundPoints` unchanged.
- A letter that appears twice scores 2: position 2 → `revealed` has 2 and 12, score +2, `roundPoints` +2.
- The letter is revealed everywhere, accents included: word "ação", position 0 → positions 0 and 2 revealed, score +2.
- The streak doesn't count or reset: ana at streak 2, position 2 → streak still 2; at streak 0 with `streakFrozen: true` → both unchanged.
- The revealed letter counts as called: position 2 → `called` includes O.
- The reveal is announced without the prize: → one `letterRevealed` event for ana with `letter: "O"`, `positions: [2, 12]`, `prize: false`.
- Revealing the prize position loses its card: `prizePosition: 4`, position 4 → `prizeLost: true`, no `cardEarned` event, `pendingCards` and hands unchanged.
- Revealing another position keeps the prize: `prizePosition: 4`, position 2 → `prizeLost: false`.
- Double doubles the X-Ray points and is used up: a `double` effect on ana, position 2 → score +4, the effect removed.
- Someone else's Double isn't used: a `double` effect on bruno → score +2, bruno's effect kept.
- Double waits when the X-Ray scores nothing: a `double` effect on ana, position 0 → score unchanged, the effect kept.
- A cursed player still scores and stays cursed: a `curse` effect on ana, position 2 → score +2, the curse effect still there.
- A banned letter's position can be X-Rayed: `banned: [{ letter: "O", by: "bruno" }]`, position 2 → revealed and scored, the ban entry untouched.
- No hidden-word limit: every letter but the two O's revealed → `canPlay` true, position 2 reveals both and scores 2.
- Refused choices change nothing (`toBe`): no choice, a `target` choice, position 3 (a space), position 99, an already revealed position.
- No round, no play: `round: null` → `canPlay` false.

## Risks and questions

- **`choosePosition` lives in `engine-card-choice`** (`src/engine/actions/chooseCard.ts`, wave 4). It calls `getCard(play.card).play(state, play, meta, { kind: "position", position })`, puts the phase back to `turn`, and runs the round-end check, since X-Ray can reveal the last hidden letters.
- **Merge order.** The `play` shape comes from `engine-card-play-meta`; rebase on it before merging.
- **Double's shape is set here first.** X-Ray reads Double as an `ActiveEffect` with `card: "double"` and `on: <player>`, and uses it up by removing it. `card-double` (wave 6) must store it the same way.
- **`called` now includes X-Rayed letters.** `engine-public-view` shows them as correct, and `engine-call-letter` refuses them like any called letter.

## Decisions for the owner

- Double is used up by X-Ray only when the X-Ray scores (the letter appears more than once). A single-letter X-Ray leaves Double for the next letter or guess. Why: there is nothing to double, and Double is "your next letter or word guess". (pending the owner; built this way meanwhile)
- The X-Rayed letter counts as called, so it can't be called again or chosen for Banned Letter. Why: every position of it is already showing. (confirmed by product-manager)
- A banned letter's position can be X-Rayed, and the ban stays. Why: X-Ray reveals a position, it doesn't call a letter, and the ban only stops calling. (confirmed by product-manager)
