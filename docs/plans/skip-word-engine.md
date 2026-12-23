# Plan: skip-word-engine

## Goal

The host action `{ type: "skipWord" }` ends the round as if every player were out: the word is revealed, nobody wins it, and letter points stay. Only the engine and the undo label; the menu button is skip-word-menu's.

## Scope

- [rules.md, Round end, "Word skipped"](../scope/rules.md) and owner decision 230.
- [screens.md, "Skipping the word"](../scope/screens.md): only with a word in play; undo takes it back.

## When it works

Whenever a word is in play: a round exists and somebody is on turn. It is refused in the lobby, at a round end, in the shop and at the podium. It is also refused while a full-hand choice or a card shown until Continuar waits, since nothing else happens until then (cards.md, Hand rules). It works under the host's pause, the game menu, the word peek and open card details, since the host skips from the menu.

## What happens to what is open

| Open at the skip                                            | What happens                                                                                                                             | Follows                                                       |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| A card pick: target, X-Ray position, Banned Letter's letter | The card goes back to the player who played it, with its rounds left                                                                     | Player away: "its card goes back to the player who played it" |
| An attack's countdown, or a Deflect pick                    | The attack has no effect. Its card goes back to the player who first played it, through any redirect. Defenses already played stay spent | Player away                                                   |
| A Card Steal pick                                           | Nothing is stolen. Card Steal goes back to the turn player, who always played it, even after a Reverse or Deflect                        | Player away, as in sit-out-engine                             |
| The pause after a miss                                      | It closes. Second Chance stays in the hand; the miss still counts                                                                        | Declining it                                                  |
| The turn player's own word guess                            | Dropped, not a miss: until it is judged, the engine knows nothing of it                                                                  | Nothing to change                                             |
| A Cut In guess                                              | The guess is dropped with no miss, and the card goes back with its rounds left                                                           | Owner (2026-12-23)                                            |
| A full-hand choice, or a card shown until Continuar         | The skip is refused until it is settled                                                                                                  | Owner (2026-12-23); cards.md, Hand rules                      |
| Card details                                                | They close                                                                                                                               | Player leaves                                                 |

The host's own pause carries over, as when a player leaving ends the round: the round end and Continuar work as usual, and the shop or the next turn starts paused until the host resumes. Only the host ends their pause.

Everything already in effect (Double, All or Nothing, Toll, Extra Life, streaks) ends or carries on as at any round end nobody won. An active All or Nothing doesn't wipe the round's points: no guess missed.

## Steps

1. **`src/engine/types.ts`**: add `| { type: "skipWord" }` under "Rounds", `skipped?: true` on the `nobody` round end, and `roundsLeft?: number | null` on the `cutInGuess` phase. **`src/engine/cards/cut-in.ts`** stores the play's count there: Cut In is rare, and without it a returned card would restart at 3 rounds. A save without it uses `toHeldCard`'s count.
2. **`src/engine/actions/skipWord.ts`** (new):
   - Return `state` when `turn` or `round` is `null`, or a card is in `pendingCards`.
   - Find the open card and its player from the phase: `phase.play` for the picks (`turn.player` for `choosingSteal`), `attack.caster ?? turn.player` for a countdown or Deflect pick, `phase.player` for a Cut In guess. Put it back in that hand, face up.
   - Drop the `card-steal` marker effect and close the card details, with their pause reason.
   - Return `closeRound(next, { kind: "nobody", skipped: true })`. Nobody is marked out. It already clears the turn, both timers, and the `reaction` and `afterMiss` pauses, and it resets streaks.
   - It doesn't reuse `giveBack` from `playerLeaves.ts`: it goes back to the turn, which `closeRound` makes pointless, and sit-out-engine is changing the file.
3. **`src/engine/reduce.ts`**: `skipWord: false` in `refusedWhileHeld`.
4. **`src/screens/undo.ts`** and **`src/i18n/pt-BR/skip-word-engine.ts`** (new): the undo label "pular palavra" ("Desfazer pular palavra"), like "passar a vez". `history.ts` needs no change: every action is undoable unless listed.
5. **`src/components/RoundEnd/lines.ts`**: today a round nobody won says "Todos ficaram de fora. Os pontos das letras continuam valendo", which is false after a skip. With `skipped` it says "A palavra foi pulada. Os pontos das letras continuam valendo" (text in `skip-word-engine.ts`). One story in `RoundEnd.stories.tsx`.

## Files

The roadmap's list, plus `src/engine/cards/cut-in.ts`, `src/components/RoundEnd/lines.ts` and its stories, one test in `src/storage/history.test.ts`, and `skipWord` in the action list of `src/engine/lastPlaceHold.edge.test.ts`, which must name every action to compile.

## Tests

`src/engine/actions/skipWord.test.ts`, through the real `reduce`, each named after its rule:

- A skip ends the round as the last player going out does: same revealed positions, scores, round points, hands, streaks (reset, a frozen carried one kept) and next starter.
- It counts toward a Rounds game: skipping the last round leads to the podium.
- After it, the last-place card and the shop come as usual.
- It is refused in the lobby, at a round end, in the shop, at the podium, and while a card waits for a choice or Continuar.
- It works with the menu open, and the menu's pause stays until it closes.
- Skipped under the host's pause, the next round's first turn starts paused, and resuming starts its timer.
- One test per row of the table, the rare card's rounds left included. The countdown row covers a card sent back by Reverse and an attack played out of turn (Pressure).
- An active All or Nothing doesn't wipe the round's points.
- The same actions replay to the same game.

In `history.test.ts`: undoing a skip brings the turn back, with its time left.

## Checks

- `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test:run`. `pnpm test:stories src/components/RoundEnd`.
- `code-reviewer`, `product-manager` and `rules-tester`, in parallel.

## Order

Built once sit-out-types is in `main`, with `main` merged in first. An away player's returned card needs nothing special: they keep their hand.
