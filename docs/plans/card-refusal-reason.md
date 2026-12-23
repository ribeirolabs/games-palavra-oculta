# Plan: card-refusal-reason

## Goal

When the turn player's Block, Toll, Pressure or Card Steal can't be played, its card details say why in one line, with the look and place of All or Nothing's reason.

## Scope

- [screens.md](../scope/screens.md), "Other cards that can't be played" and "Player away". [Owner decision](owner-decisions.md) 232.
- [Roadmap task](roadmap/wave-9.md). Only the card details: the admin's card row stays as it is. All or Nothing's reasons don't change.

## Texts, for the owner to approve

| When                                                     | Text                        |
| -------------------------------------------------------- | --------------------------- |
| Block: everyone else is blocked, or has just lost a turn | Todos já foram bloqueados   |
| Toll: everyone else is out of the round                  | Ninguém mais está na rodada |
| Pressure: everyone else is already under Pressure        | Todos já estão sob Pressão  |
| Card Steal: nobody has a card this player can take       | Nenhuma carta para roubar   |
| Any of the four: the only players left to pick are away  | Quem sobrou está ausente    |

The fifth text is needed because the card's own text would be false then: with Leo blocked and Bia away, not everyone is blocked. An away player who couldn't be picked anyway (already blocked, for example) doesn't count, so the card's own text shows.

The longest, Toll's, has 27 characters, the same as "Metade da palavra já aberta", so it should fit the same place. If the stories show it doesn't, ask the design session through the inbox.

## Files owned

- `src/engine/types.ts` (one `HostView` field), `src/engine/view.ts`, `src/engine/view.test.ts`
- `src/screens/cardPlay.ts`
- `src/components/AdminTurn/ClosedReason.tsx`. `variants.ts` should need no change.
- `src/screens/admin/moments/cardDetails.tsx`, `src/screens/single/moments/cardDetails.tsx` and their stories
- `src/i18n/pt-BR/card-refusal-reason.ts` (new), `src/fixtures/card-refusal-reason.ts` (new, the game both story files open)

## Steps

Build once skip-word-engine is in `main`, after merging `main` in.

1. **The field.** `HostView.openCardRefusal: "noTarget" | "onlyAway" | null`, filled in `hostView`:
   - `null` unless the phase is `turn` and the open card is a face-up Block, Toll, Pressure or Card Steal in the turn player's hand, the same conditions as `openCardPlayable`. Share that check between the two.
   - `null` when the card's own `canPlay` accepts it. A host pause or a waiting full-hand choice alone gives no reason.
   - Otherwise ask `canPlay` again with nobody away: `onlyAway` if it accepts, else `noTarget`.

   This reuses each card's own rule, so no card file changes and a reason can't disagree with the rule. `publicView` doesn't get the field. It gives nothing away: a face-down card always counts as something to steal.

2. **Texts.** The translation file has the keys `block`, `toll`, `pressure`, `card-steal` and `onlyAway`.
3. **`ClosedReason`.** Takes an optional `card`, one of the four. With it, the stacked texts are that card's own and `onlyAway`; without it, All or Nothing's three, as today, so its other callers don't change.
4. **Card details.** For the four cards, `useCardPlay` returns `view.openCardRefusal` as `closedReason`, and the card. Both screens pass the card on to `ClosedReason`. As with All or Nothing, the place is kept while the card can be played, so nothing moves if a player is marked away with the details open.

## Tests

In `view.test.ts`, `describe("why the open card can't be played")`, with the real cards:

- Block: `noTarget` when everyone else is blocked, and when they have just lost a turn;
- Toll: `noTarget` when everyone else is out;
- Pressure: `noTarget` when everyone else is under Pressure;
- Card Steal: `noTarget` when the others' hands are empty, and when they hold only cards the player has;
- each of the four: `onlyAway` when an away player is the only one left to pick;
- `noTarget` when the away player couldn't be picked either;
- each of the four: `null` when it can be played;
- `null` for another player's card, for any other card, for nothing open and outside the turn;
- `null` when only a waiting full-hand choice blocks it.

## Stories

In both card details files, with Jogar greyed and the text as its accessible description, whole and not cut:

- Card Steal with `onlyAway`: the longest card name in the single screen's control line;
- Toll with `noTarget`, the longest text, in a small window: 1024x768 on the single screen, 960x600 on the admin.

In the admin file only, a Block that can be played shows no reason.

## Checks

`pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test:run` side by side, then `pnpm test:stories` on the two story files. Then code-reviewer, product-manager, rules-tester and design-reviewer, in parallel.
