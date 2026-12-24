# defense-reveal

The owner: "I think we should have a suspense when a user gets attacked and they have a face down defense. Because currently we show right away what is the card."

They tried four ideas on `tools/defense-reveal/index.html` and picked **Tremble** (2026-12-24), then left with: "approve and merge this once done". So the page's defaults below are approved, and gaps are settled by the scope and named under "Decided here".

## What the room sees

1. The target is picked: the list closes and their defenses come out of their tray to their places in the duel, still face down (0.57 s).
2. Each face-down card shakes harder and harder and grows a little, with gold light growing behind it (0.8 s).
3. It snaps over with a flash (0.36 s). Several share one suspense, then turn 0.24 s apart, in hand order.
4. "vai se defender?", the ring and the captions come in, and the 5 seconds start.

One hidden card: 1.73 s from the pick. Three: 2.21 s. A defense already face up arrives open, with no suspense. All open: as today, no wait.

After a Reverse, or a Deflect with nobody to pick, the redirect's scene plays first (2.03 or 2.38 s), its board drawing the new target's cards face down. Then step 2.

## Engine

- `startAttack` (`src/engine/reaction.ts`) still turns the cards up in the state, so no later action has to. It also:
  - keeps which ones were face down, by hand index, in the phase: `{ kind: "reaction"; attack; revealed?: number[] }`. Optional: older saves have none. The phase, not the event: a pause empties `events`;
  - adds the event `defensesRevealed { attack, revealed }`, only with something to reveal and with no card id in it. In a chain it comes after `attackRedirected` (`playDefense` already adds that first);
  - holds the countdown: `endsAt` and `heldUntil` move by the redirect's scene, if this action had one, plus the reveal. As `startShopTimer` does;
  - does none of this when the countdown starts stopped (`endsAt` is null: the host removes a Deflect's last possible target from the menu, `playerLeaves`). The cards then just arrive open, with no event.
- `config.defenseRevealSeconds: { arrive: 0.57, suspense: 0.8, next: 0.24, turn: 0.36 }`. A redirect uses `cardWaitSeconds.reversed` / `.deflected` in place of `arrive`.
- **`src/engine/defenseReveal.ts`**, new and pure:
  - `revealTimes(phase, countdown)`: when each card turns, counted back from `heldUntil`, so every tab agrees and a late start can't drift;
  - `hideUnrevealed(view, now)`: the view with every card not yet turned as `{ faceDown: true }`, in the hand and in open card details, and `playable: []` until the end: with two copies of a defense, one open, removing or keeping its id would both tell. After `heldUntil` it is the view unchanged, with `heldUntil` dropped.

A pause clears `heldUntil` only on resume (`setPauseReason`), so it needs no change.

## Screens

- **`src/hooks/useDefenseReveal.ts`**, new: `hideUnrevealed` with a timeout at each turn's middle and at the end. The three places that build a view use it (`SingleScreen`, `AdminScreen`, `TvScreen`), right after `useMemo`. So everything below, the player rows and details included, gets a face-down card until its turn, and its name is not even in the page.
- `AttackCountdown`: draws the target's face-down cards as backs, in their places, with no caption. A click opens the face-down details, where the screen has them. While `heldUntil` is set and the timer isn't stopped, no ring and no "vai se defender?". The single screen passes `playable` as undefined while held, so nothing dims.
- `AdminCountdown`: a face-down defense is a disabled option with the card's back and the existing face-down text, so nothing moves when it turns. While held, "Deixar passar" is disabled too.
- Single screen's control line: while held, only Desfazer, with "Deixar passar" disabled; Esc does nothing.

## Animation

`src/animations/anim-defense-reveal.tsx` and `.timing.ts`, played by the queue for `defensesRevealed`. It moves the countdown's own cards (`data-part="defense-card"`), so there is never a second face in the page: 0 to 90° with the back, the hook swaps the card, then -90 to 0° with the face. Its clock starts from `heldUntil`, not from the mount. The list closing is a copy of `TargetPicker` from the `before` view, as the redirect copies its board. Moves and easings: `PLAY.treme` and `build()` in the page.

The timing file reads `config.defenseRevealSeconds`, so the engine and the scene can't disagree.

## Sounds

- `attack-warning` stays exactly where it is, 0.45 s after the pick or at the end of a redirect: it now starts the suspense. No change.
- `card-turn` at each turn, the same for every defense, from `defensesRevealed`. No new sound. `docs/design/sounds.md` says a face-down defense never makes it: the merge request gives the new wording.

## Cases

- **Pause or menu during the reveal:** the clock stops at 5 and the scene is cut; the cards still turn at their times. Resumed, the 5 seconds start at once, with every card up.
- **Undo during it:** back to before the attack, as today, and the cards are face down again.
- **Reload, or a TV opened in the middle:** no scene; the card waits face down and turns at its time.
- **Reduced motion:** no shake, light or turn. The card stays face down for the same wait, then shows. `card-turn` at that moment.
- **A target picked while the board still opens** (`useOpeningFinish`): the scene starts 0.25 s late and skips ahead, ending on time.
- **Clicking a face-down card during it:** its details say only that it is a defense.

## Decided here

- The host can't answer, not even "Deixar passar", until the reveal ends: at most 2.21 s after a pick, about 4 s with a redirect's scene before it.
- The 5 seconds also wait for a redirect's scene when the new target's defenses are all open. Today they run under it and about 2 s are lost. It is the same rule: the time counts once the player can see the board.

- The screens lock the answers, and say whose defense they play (`by`), so a quick second click on Reverse can't play the other player's hidden one.
- An attack that opens while the game is stopped shows its defenses at once. A pause in the middle doesn't stop the cards from turning.

## Tests

`src/engine/defenseReveal.test.ts`, through `reduce`: the 5 seconds count after the reveal, with one and three cards; a mix turns only the hidden ones; an open defense waits for nothing; each step of a chain reveals the new target's; the view never names a card before its turn, in hand, details, `playable` or events; nor do the times, which are the same for all four defenses; a pause in the middle gives the full 5 seconds; undo; two copies of a defense with one open; a target removed from the menu; an older save without `revealed`. Also the cue's test in `cues.test.ts`.

Stories: `anim-defense-reveal` (one, three, mix, after a Reverse), `AttackCountdown` and `AdminChoice` mid-reveal, and the three `reaction` moments mid-reveal.

## Left to others

- Scope and decision text: in the merge request, for the coordinator.
- The scene in `docs/design/animations/index.html`: asked of the design session.
- `tools/defense-reveal/` is not committed: it was for choosing.
