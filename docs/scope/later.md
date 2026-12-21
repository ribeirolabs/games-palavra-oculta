# Planned for later

## Chess clock

A lobby option that replaces the time per turn with a time budget per player. It is not a priority for version 1, but the timer code must leave room for it.

- Each player starts every round with the same total, for example 3 minutes, which only runs down during their own turns.
- Reaction countdowns and the card details modal pause it, as they do with the turn timer.
- Proposed: a player whose clock reaches zero is out for the round.

## Export a game

A menu item that downloads the current game's state history as a file, so a problem found during a real game can be replayed in a test.

## Play without cards

A lobby option that turns the cards off, for a plain game of guessing letters and words. To do: not planned yet, and its details (what happens to streaks, the prize star, last place and the shop) are still open.

## Admin shortcuts

More keys for the admin, delayed by the owner (2026-12-19): typing a letter to call it, Shift + Enter for the turn's Acertou and Shift + ⌫ for its Errou (they already work while a Cut In guess is judged), Shift → to pass, digits for Jogar, and keys for the admin's choice moments (targets, positions, banned letters, steals, defenses, the shop, the discard and the pause after a miss). The parked plan is on branch `wire-admin-shortcuts`.
