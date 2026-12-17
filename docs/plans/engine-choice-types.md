# Plan: engine-choice-types

## Goal

The host can open the details of any card on screen: a card in a hand, a card waiting for a full-hand choice, or the attack card being aimed or answered, with a Toll's rounds left. The TV mirrors it, and a face-down defense still shows only as "a defense". The engine also gets the shared shapes wave 4 and 5 need: the full-hand pause reason, the held-back marker, a played card's rounds left, the missed letter in the pause after a miss, who completed the word, the shop's way back to the option step, the round-end info for the TV and the cursed and blocked marks on each player.

## Scope

- [screens.md, Card details](../scope/screens.md#card-details): "Clicking any card opens a modal with its description, type and limits", mirrored on the TV, and every countdown pauses while it is open.
- [cards.md, Hidden defense cards](../scope/cards.md#hidden-defense-cards): "Details modal: clicking a face-down card only explains that it is one of the defense cards." "Host: the admin panel also shows it face down."
- [cards.md, Hand rules](../scope/cards.md#hand-rules): the full-hand choice ("The game waits for this choice … This holds back the shop and the start of the next round too.") and the rare count, which Capture keeps ([Card list](../scope/cards.md#card-list), Capture: "with its remaining rounds if it is rare").
- [getting-cards.md](../scope/getting-cards.md), both cards on one letter: "The prize card is drawn after any full-hand choice for it, so it leaves out the hand as it is then."
- [Roadmap, Risks](roadmap.md#risks), Held-back steps: `engine-next-round`, `getting-prize` and `engine-resume-after-choice` share the marker this task adds.

## Files owned

From the roadmap: `src/engine/types.ts`, `src/engine/actions/cardDetails.ts`, `src/engine/actions/playCard.ts` (the `const play` line only), `src/engine/view.ts` (the `cardDetails` field and the players' `cursed` and `blocked`). Under the "Tests and stories" rule, also `src/engine/types.test.ts`, `src/engine/actions/cardDetails.test.ts`, `src/engine/actions/cardDetails.edge.test.ts`, `src/engine/actions/playCard.test.ts` and `src/engine/view.test.ts`.

Runs after `engine-player-status` (same `types.ts`), never alongside it.

## Not included

- No timer pauses on `incomingCard` yet, and nothing sets it: `engine-resume-after-choice` adds the reason to `pausedBy` in `timer.ts` and turns it on and off.
- Nothing writes or reads the held-back marker: `getting-prize` and `engine-next-round` write it, `engine-resume-after-choice` runs it.
- Nothing writes `missed` (`engine-after-miss-window`), `by` on a completed round end (`engine-call-letter`), the round-end info (`engine-next-round`) or a `mark` hook (`card-block`, `card-curse`). `chooseTarget` copies `roundsLeft` into the attack (`engine-choose-target`). The shop's `null` option is handled by `shop-buy`.
- No modal: `ui-card-details` draws it and `wire-card-details` opens it.
- `resolveIncomingCard` still accepts a choice while details are open: `engine-resume-after-choice` refuses it.

## Steps

### 1. Card-details kinds, the full-hand reason and the held-back marker

`src/engine/types.ts`:

- `PauseReason` gains `"incomingCard"`.
- `CardDetails` becomes a union:

  ```ts
  /** What the details modal points at. `kind` is optional on a hand card so the shape from engine-card-details stays valid. */
  export type CardDetails =
    | { kind?: "hand"; owner: PlayerId; index: number }
    /** A card waiting for a full-hand choice: `PendingCard.id`. */
    | { kind: "pending"; id: number }
    /** The attack card being aimed (choosingTarget) or answered (reaction, choosingRedirectTarget). */
    | { kind: "attack" };
  ```

- The held-back marker:

  ```ts
  /** A step a full-hand choice holds back. engine-resume-after-choice runs them in order once no card waits. */
  export type HeldBack =
    | { kind: "prizeDraw"; player: PlayerId }
    /** The rest of the next-round sequence after the last-place card: the shop, or the round start. */
    | { kind: "shopOrRoundStart" };
  ```

  `GameState` gains `heldBack?: HeldBack[]`, documented as "missing or empty: nothing held back". It is optional because a required field would break `newLobby`, the fixtures, `buildGame` and every whole-`GameState` literal in the tests, which this task doesn't own (see Decisions).

- `ActionInput`: `{ type: "openCardDetails"; owner: PlayerId; index: number }` becomes `{ type: "openCardDetails"; details: CardDetails }`.
- The view's resolved details:

  ```ts
  /** The open card, resolved and masked by the view: a face-down defense has no id. */
  export interface PublicCardDetails {
    at: CardDetails;
    owner: PlayerId;
    card: PublicCard;
  }
  ```

  `PublicView.cardDetails` becomes `PublicCardDetails | null`.

`src/engine/actions/cardDetails.ts`:

- `export function detailsCard(state: GameState, details: CardDetails): { owner: PlayerId; card: HeldCard } | null`. In this step it resolves a hand card (the same checks as today: the owner exists, `index` is an integer inside the hand) and returns `null` for `pending` and `attack`.
- `openCardDetails(state, { details, now })`: refused when `detailsCard` is `null`, or when the same card is already open. The handler stores a hand card as `{ kind: "hand", owner, index }`, so "the same card" is a field-by-field match. The rest is unchanged: it sets the `cardDetails` reason through `setPauseReason`.
- `closeCardDetails` is unchanged.

`src/engine/view.ts`: `cardDetails` is resolved through `detailsCard`, then masked with the existing `publicCard`. It is `null` when nothing is open, or when what it points at is gone.

Tests: the `open` helpers in `cardDetails.test.ts` and `cardDetails.edge.test.ts` pass `details: { owner, index }`, and their `toEqual` expectations add `kind: "hand"`. In `view.test.ts`, "the rest of the game is passed as it is" checks the resolved `cardDetails` instead of `toBe(state.cardDetails)`.

Check: the four commands pass.

Commit: `feat: add the full-hand pause reason, the held-back marker and card-details kinds`.

### 2. The rest of the shared shapes, and a played card keeps its rounds left

`src/engine/types.ts`, every new field optional so existing literals still compile:

- `CardPlay` and `Attack` gain `roundsLeft?: number | null`: the played card's count, `null` for a card that doesn't expire.
- The `afterMiss` phase gains `missed?: Letter`: the wrong letter that opened the pause, missing after a wrong guess.
- `RoundEnd`'s `completed` gains `by?: PlayerId`: who revealed the last letter.
- `ActionInput["shopChoose"]`: `option: ShopOption | null`, where `null` goes back to the option step (the admin's Voltar).
- `PublicView` gains `afterRound?: { lastPlace: PlayerId[]; podium: boolean } | null`: at a round end, who gets the last-place card and whether the podium comes next. `null` outside a round end; missing until `engine-next-round` fills it.

`src/engine/actions/playCard.ts`: the `const play` line reads the played card's count from the hand before it is removed:

```ts
const held = state.players
  .find((p) => p.id === player)
  ?.hand.find((h) => h.card === card);
const play: CardPlay = { player, card, roundsLeft: held?.roundsLeft ?? null };
```

`src/engine/actions/cardDetails.ts`: no change yet (step 3 reads the count).

Tests: the `playCard.test.ts` expectations that build a `CardPlay` (the `choosingTarget`, `choosingPosition`, `choosingLetter` phases and the `play` call arguments) add `roundsLeft: null`.

Check: the four commands pass.

Commit: `feat: keep a played card's rounds left and add the shared wave-4 fields`.

### 3. Waiting cards and the attack card open their details

`detailsCard` resolves the two new kinds:

- `pending`: the `PendingCard` with that `id`. The owner is `pending.player`, and the card is `toHeldCard(pending.card)`, so a defense comes in face down, as it does in the hand.
- `attack`: in `choosingTarget`, the card is `phase.play.card`, owned by `phase.play.player`, with `phase.play.roundsLeft ?? null`. In `reaction` and `choosingRedirectTarget`, it is `phase.attack.card`, owned by `phase.attack.from`, with `phase.attack.roundsLeft ?? null`. Face up: an attack is never a defense. In any other phase there is no attack card, so the result is `null`.

The view needs no further change: it already resolves through `detailsCard`.

Check: the four commands pass.

Commit: `feat: open the details of a waiting card and of the attack card`.

### 4. The cursed and blocked marks

- `src/engine/types.ts`: `CardDefinition` gains `mark?(state: GameState, player: PlayerId): "cursed" | "blocked" | null`, documented as "the label a player's panel shows while this card's effect is on them". `PublicPlayer` gains `cursed: boolean` and `blocked: boolean`.
- `src/engine/view.ts`: each player's marks come from asking every card's hook, like `maxWrongGuessesOf`: `const marks = allCards().map((c) => c.mark?.(state, player.id) ?? null)`, then `cursed: marks.includes("cursed")`, `blocked: marks.includes("blocked")`. `card-block` and `card-curse` implement the hook later.

Check: the four commands pass.

Commit: `feat: show which players are cursed or blocked`.

## State

- `PauseReason`: adds `"incomingCard"`.
- `CardDetails`: a union of a hand card (`kind?: "hand"`), `{ kind: "pending"; id }` and `{ kind: "attack" }`.
- `HeldBack` and `GameState.heldBack?: HeldBack[]`.
- `ActionInput["openCardDetails"]`: `{ details: CardDetails }`. `ActionInput["shopChoose"]`: `option: ShopOption | null`.
- `PublicCardDetails`, and `PublicView.cardDetails: PublicCardDetails | null`.
- `CardPlay.roundsLeft?` and `Attack.roundsLeft?`: `number | null`. `playCard` always fills it.
- Phase `afterMiss`: `missed?: Letter`. `RoundEnd` `completed`: `by?: PlayerId`.
- `PublicView.afterRound?: { lastPlace: PlayerId[]; podium: boolean } | null`.
- `CardDefinition.mark?`, and `PublicPlayer.cursed` and `PublicPlayer.blocked`.
- New export: `detailsCard` from `src/engine/actions/cardDetails.ts`.

## Tests

`src/engine/types.test.ts`:

- The full-hand choice has its own pause reason: `expectTypeOf<"incomingCard">().toExtend<PauseReason>()`.
- Card details point at a hand, a waiting card or the attack card: `CardDetails["kind"]` is `"hand" | "pending" | "attack" | undefined`, and `Extract<CardDetails, { kind: "pending" }>["id"]` is `number`.
- A held-back step is a prize draw or the rest of the next round: `HeldBack["kind"]` is `"prizeDraw" | "shopOrRoundStart"`, and `GameState["heldBack"]` is `HeldBack[] | undefined`.
- Opening details names what to open: `Extract<Action, { type: "openCardDetails" }>["details"]` is `CardDetails`.
- The view's details never name a face-down card: `PublicCardDetails["card"]` is `PublicCard`.
- A played card carries its count: `CardPlay["roundsLeft"]` and `Attack["roundsLeft"]` are `number | null | undefined`.
- The pause after a miss can name the letter: `Extract<Phase, { kind: "afterMiss" }>["missed"]` is `Letter | undefined`.
- A completed word can name who completed it: `Extract<RoundEnd, { kind: "completed" }>["by"]` is `PlayerId | undefined`.
- The shop can go back to the option step: `null` extends `Extract<Action, { type: "shopChoose" }>["option"]`.
- A card can mark a player: `ReturnType<NonNullable<CardDefinition["mark"]>>` is `"cursed" | "blocked" | null`, and `PublicPlayer["cursed"]` and `PublicPlayer["blocked"]` are `boolean`.

`src/engine/actions/playCard.test.ts` (step 2):

- A played rare card keeps its rounds left: ana holds `toll` with `roundsLeft: 1` (a fake attack needing a target) → phase `choosingTarget` with `play: { player: "ana", card: "toll", roundsLeft: 1 }`.
- A card that doesn't expire plays with no count: ana's `block` → `roundsLeft: null`; a `needs: "nothing"` card's `play` is called with `{ player, card, roundsLeft: null }`.

`src/engine/actions/cardDetails.test.ts`, using `makeState`, `makePlayer` and `toHeldCard`. ana holds block and double, bruno a face-down shield, carla x-ray and curse.

Step 1, the existing tests with the new action shape:

- Opening a hand card pauses every countdown: `{ owner: "ana", index: 0 }` with a turn and a shop timer → `cardDetails: { kind: "hand", owner: "ana", index: 0 }`, both timers paused.
- Closing resumes them, opening another card replaces it, and opening the open card again changes nothing (a `{ owner, index }` with no `kind` counts as the same card).
- Only a card in a hand opens: an unknown owner, index -1, 2 or 0.5 → same state.
- A waiting card can't open yet (steps 1 and 2 only): `{ kind: "pending", id: 1 }` → same state. Step 3 replaces this test.

Step 3:

- Details open on a waiting card: ana holds three cards, a pending curse `{ id: 1, player: "ana" }`; open `{ kind: "pending", id: 1 }` → accepted, `cardDetails` reason on.
- A card that no longer waits can't open: pending id 7 not in `pendingCards` → same state.
- Details open on the attack card during the countdown: phase `reaction` with ana's block on bruno; open `{ kind: "attack" }` → accepted.
- Details open on the attack card while its target is chosen: phase `choosingTarget { play: { player: "ana", card: "block" } }` → accepted.
- Details open on the attack card while a deflected attack waits for its new target: phase `choosingRedirectTarget` → accepted.
- No attack card outside an attack: phase `turn` or `roundEnd`, open `{ kind: "attack" }` → same state.
- Switching from a hand card to the attack card keeps the time left: open a hand card at 5000, then the attack at 9000 → timers equal to those after the first open.

`src/engine/view.test.ts`:

- A hand card's details show the card: ana's block open → `publicView(state).cardDetails` is `{ at, owner: "ana", card: { faceDown: false, card: "block", roundsLeft: null } }`.
- A face-down defense in a hand opens as "a defense": bruno's shield → `card: { faceDown: true }`, and the serialized `publicView`, `hostView` and `singleView` don't contain `"shield"`.
- A face-down waiting defense opens as "a defense" in every view: a pending shield for ana open → `card: { faceDown: true }`, owner ana, and no view contains `"shield"`.
- A rare waiting card shows its full count: a pending toll → `roundsLeft: 3`.
- The attack card's details name its owner: `reaction` with ana's block on bruno → owner ana, `card: { faceDown: false, card: "block", roundsLeft: null }`.
- A Toll's count shows in its attack-card details: `reaction` with `attack.roundsLeft: 2` on a toll → `roundsLeft: 2`; the same in `choosingTarget` with `play.roundsLeft: 1` → 1. An attack with no `roundsLeft` (an old literal) → `null`.
- Details pointing at a card that is gone show nothing: `cardDetails: { kind: "pending", id: 9 }` with no pending card → `null`. Same for a hand index past the end.
- No details open → `null`.
- A player is marked cursed or blocked by a card's hook: a fake card (in the `./cards` mock) whose `mark` returns `"cursed"` for bruno and `"blocked"` for carla → bruno `cursed: true, blocked: false`, carla `blocked: true, cursed: false`, ana both false.
- No hook marks nobody: no card with `mark` → every player `cursed: false, blocked: false`.
- Two hooks can mark one player twice over: one fake marks bruno cursed, another blocked → both true.

## Risks and questions

- **Dangling details.** `resolveIncomingCard` (merged, wave 2) accepts a choice while details are open. If the open card was the waiting one, `cardDetails` points at nothing. The view shows `null`, but the `cardDetails` reason keeps every timer paused until the host closes details. `engine-resume-after-choice` refuses `resolveIncomingCard` while details are open (roadmap row).
- **The optional `heldBack`.** Each reader writes `state.heldBack ?? []`. `engine-play-again` sets `heldBack: []` for the new game, so a held-back prize draw can't cross into it.
- **`incomingCard` is not a host reason.** It must never join the pause gate (`engine-pause-gate`), because `resolveIncomingCard` is how it ends.
- **Attack ownership after a redirect.** The owner shown is `attack.from`, which a Reverse or Deflect changes to the player who sent it on. This matches who is aiming it now. `engine-attack-redirect` may want the original attacker instead. If so, that is one line in `detailsCard`.
- **Optional new fields.** `roundsLeft`, `missed`, `by` and `afterRound` are optional so no literal outside this task breaks. Readers write `?? null` (or treat missing as unknown). Making them required later is a small type task.

## Decisions for the owner

- `GameState.heldBack` is optional, and missing means nothing is held back. Why: a required field needs `newLobby`, `src/fixtures/index.ts`, `buildGame` and the whole-state test literals, which no wave-4 task owns. Making it required later is a small type task.
- The hand-card kind keeps `kind` optional (`{ owner, index }` still works). Why: about ten existing tests outside this task write that shape in a `GameState`. The handler always stores `kind: "hand"`.
- The "attack card" opens in three phases: choosing its target, its countdown, and choosing a deflected attack's new target. Why: screens.md says "any card", and these are the three screens that show the attack card large.
- A played attack card shows the rounds left it had in the hand (only Toll is rare). Why: Capture keeps "its remaining rounds", so the count travels with the attack, and the details show what the card is worth.
- The view resolves the open card itself (`PublicCardDetails`), instead of passing ids for the components to look up. Why: AGENTS.md says components never run rules, and it keeps masking in one place.
- Cursed and blocked come from a card hook, not from reading `effects` in the view. Why: the view stays free of card rules, as with `maxWrongGuesses`, and Block's "just lost a turn" marker must not show as blocked.
