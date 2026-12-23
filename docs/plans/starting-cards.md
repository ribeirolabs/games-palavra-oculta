# Plan: starting-cards

Owner request of 2026-12-23: "make players get 1 card by default at the start of the game, make it configurable in the lobby advanced settings. Rare cards cannot be drawn at the start."

## Goal

Every player starts with one card. The host can change it from 0 to 3 under Mais opções. A starting card is never rare.

## What is there today

`startingHand` already deals two cards, or one with the shop on, and never a rare one. So this changes the number and adds the setting.

## Decisions taken

- **1 card with the shop on or off.** The old "one fewer with the shop" rule goes: one setting is easier to understand, and its default equals the old shop number.
- **From 0 to 3.** 3 is the hand limit (`config.handSize`); 0 starts with empty hands. The other ways to earn cards don't change.
- **The setting shows with the shop on and off,** since it applies to both.
- **It can't change mid-game,** and play again keeps it, like every other lobby setting.
- **A lobby or game saved before the setting reads as 1.**

## Steps

1. `src/engine/types.ts`: `Settings.startingCards?: number`, optional like `tickSeconds`.
2. `src/engine/config.ts`: `startingCards: 1` replaces `startingHand`, and a `startingCards(settings)` reader gives older saves the default.
3. `src/engine/getting/starting-hand.ts`: deal that many. Odds don't change.
4. `src/engine/actions/lobby.ts`: add the default; `updateSettings` refuses anything but a whole number from 0 to `config.handSize`.
5. `src/components/LobbyMoreOptions/`: one more row with the lobby's plain stepper (the streak row takes the same size, so they line up), right after the clock's row, labeled "Cartas no início do jogo". Stories at 0 and at 3, and an older save.
6. Scope: `getting-cards.md` (Starting hand) and `screens.md` (lobby, layout, More options).

## Tests

- The default is 1 card each, with the shop on and off.
- 0, 1, 2 and 3 deal that many, never rare, with no copy of a card that isn't a defense.
- An older save without the setting deals 1.
- The lobby accepts 0 to 3 and refuses -1, 4, fractions and NaN.
- Play again deals the chosen number again.
