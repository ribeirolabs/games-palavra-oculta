# Plan: getting-last-place

## Goal

From round 2 on, at the start of each round, the player in last place gets a card: rare 1 time in 10, otherwise a defense if they have none, or a common card. Players tied for last each get one with no chance of rare, and nobody gets one when everyone has the same score. A player who just joined is left out until they have played a full round.

## Scope

- [getting-cards.md, Earning cards](../scope/getting-cards.md#earning-cards), Last place row: "If players tie for last, each gets a card with no chance of rare. If everyone has the same score, nobody gets one." Card: "Proposed: 1 in 10. If not rare, a random defense if they have no defense card (Shield or Deflect 2 times in 3, Reverse or Capture 1 time in 3), otherwise a common card".
- [screens.md, Player joins](../scope/screens.md): "They are ignored when the last-place card is given out until they have played one full round, so joining never takes that card, or its chance of a rare, from another player."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): no copies, fallback to any allowed card.

## Files owned

From the roadmap: `src/engine/getting/last-place.ts`. Under the "Tests and stories" rule, also `src/engine/getting/last-place.test.ts`, which replaces the placeholder test.

## Not included

- No call site. `beforeRound` (`getting/index.ts`) calls `lastPlaceCard`, and `engine-next-round` calls `beforeRound` after counting down rare cards.
- No expiry. A rare card given here gets 3 rounds from `toHeldCard`, and `engine-next-round` tests that it keeps all 3.
- No event of its own. `giveCard` adds `cardEarned` with `source: "lastPlace"`.

## Steps

### 1. Give the last-place card

`src/engine/getting/last-place.ts`: replace the placeholder body, keep the `GiveCards` type.

- `state.roundNumber` is the round just played (`startRound` raises it when the next one starts), so `upcoming = state.roundNumber + 1`. If `upcoming` is below `config.lastPlaceFromRound`, return the state unchanged.
- Eligible players: `p.joinedRound + 2 <= upcoming`. Lobby players have `joinedRound: 0`, so they count from round 2. A player who joined at the end of round N (`joinedRound: N`, set by `playerJoins`) plays round N+1 in full and counts from round N+2.
- Fewer than 2 eligible players, or all eligible scores equal: return the state unchanged.
- `last` = eligible players with the lowest score. `tied = last.length > 1`.
- `const rng = createRng(meta.seed, "last-place")`. For each player in `last`, in turn order:
  - `exclude = cardsOf(state, id)`.
  - Not tied, and `rng() < config.lastPlaceRareChance`: `card = drawCard({ odds: { rare: 1 } }, exclude, rng)`. Tied players don't roll.
  - If no card yet: they hold no defense (`exclude` has none of `defenses` from `deck.ts`) → `drawCard({ odds: config.defenseOdds, only: "defense" }, exclude, rng)`; otherwise `drawCard({ odds: { common: 1 }, only: "notDefense" }, exclude, rng)`.
  - `giveCard(state, id, card, "lastPlace")` when the card isn't `null`.

`src/engine/getting/last-place.test.ts`: the tests below.

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## State

No type changes. Used as they are: `GiveCards`, `Player.score`, `Player.joinedRound`, `config.lastPlaceFromRound`, `config.lastPlaceRareChance`, `config.defenseOdds`, `defenses` and `drawCard` (`deck.ts`), `cardsOf` and `giveCard` (`hand.ts`), `createRng`.

## Tests

`last-place.test.ts`. Tests that need exact random values mock `../rng` so `createRng` returns `seq(…)`. Scores are set with `makePlayer(id, { score })`. `roundNumber` is the round just played, so `roundNumber: 1` (before round 2) unless said otherwise.

- No card before round 1: `roundNumber: 0`, bruno lowest → unchanged (`toBe`).
- Last place gets a card from round 2: `roundNumber: 1`, ana 5, bruno 2, carla 8 → only bruno gets a card, `cardEarned` with `source: "lastPlace"`.
- Last place can get a rare card, 1 in 10: `seq(0.09, 0, 0)` → bruno gets a rare card.
- Above 1 in 10 it isn't rare: `seq(0.1, 0, 0)`, bruno holds no defense → a defense, face down.
- The defense follows 2 in 3: `seq(0.5, 0.66, 0)` → `shield` or `deflect`; `seq(0.5, 0.67, 0)` → `reverse` or `capture`.
- A player who holds a defense gets a common card instead: bruno holds a face-down `shield`, `seq(0.5, 0, 0)` → a common card that is not a defense.
- A waiting defense counts as held: bruno has a pending `reverse` → the common branch.
- A tie for last gives each a card with no rare: ana 2, bruno 2, carla 8, `seq(0, 0, 0, 0)` (a rare roll would pass) → ana and bruno each get a defense, never a rare card.
- All scores equal gives nobody a card: everyone at 4 → unchanged.
- A joined player is left out: `roundNumber: 3` (before round 4), carla `joinedRound: 3` with the lowest score → carla gets nothing, last place among ana and bruno gets the card.
- Joining doesn't turn last place into a tie: `roundNumber: 3`, ana 5, bruno 2, carla (`joinedRound: 3`) 2 → only bruno gets a card, with the rare roll.
- A joined player counts after one full round: the same state at `roundNumber: 4` (before round 5) → carla and bruno tie and each get a card.
- No card with only one player left to compare: ana and carla (`joinedRound: 3`) at `roundNumber: 3` → unchanged.
- No copy of a held card: bruno holds `remove-1-letter`, common branch → never `remove-1-letter` (sweep seeds).
- A rare roll with every rare card held falls back: bruno holds 3 rare cards and has the 4th waiting, `seq(0, …)` → a defense or common card instead.
- A full hand gets the card as waiting: bruno holds 3 cards → the card is in `pendingCards`.

## Risks and questions

- **`joinedRound` contract with `engine-create-game`.** Lobby players must keep `joinedRound: 0`. If `createGame` sets it to 1, they would miss the card in round 2.
- **`Player.status`.** Players who leave are removed (roadmap risk), so this doesn't filter on `status`.

## Decisions for the owner

- "Otherwise a common card" is never a defense. Why: a face-down card given to someone who already holds a defense would be known to be Shield or Deflect, the same leak the shop rules out for its common option. (confirmed by product-manager)
- A joined player is left out of the comparison entirely, so tying with them doesn't make a tie. Why: "joining never takes that card, or its chance of a rare, from another player". (confirmed by product-manager)
- A player who joined at the end of round N is counted from round N+2. Why: they play round N+1 in full, and "until they have played one full round" excludes them at its start. (confirmed by product-manager)
- With fewer than 2 players to compare, nobody gets the card. Why: one player is trivially "everyone with the same score". (confirmed by product-manager)
- A defense waiting in the full-hand choice counts as "a defense card". Why: the hand rules treat waiting cards as held for draws. (confirmed by product-manager)
- If the rare roll passes but no rare card is left for them, they get the defense or common card instead. Why: "the draw takes any card the trigger allows". (confirmed by product-manager)
