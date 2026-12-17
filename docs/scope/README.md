# Palavra Oculta: project scope

Palavra Oculta is a hangman party game with power cards, played by family or friends in one room around a TV. Players take turns asking for letters, guess the word for bigger points, and use cards to block, steal and defend.

Version 1 runs locally in one browser, with a host operating the game. The interface is in Portuguese and built so other languages can be added.

This folder is the source of truth for what the game does. Each topic lives in one file only.

| File                                   | What it covers                                                |
| -------------------------------------- | ------------------------------------------------------------- |
| [rules.md](rules.md)                   | Words, turns, scoring, round and game end, streaks            |
| [cards.md](cards.md)                   | Hand rules, hidden defenses, rarity and the list of cards     |
| [getting-cards.md](getting-cards.md)   | Starting hand, earning cards and the card shop                |
| [screens.md](screens.md)               | Single-screen and split setups, every screen, fixing mistakes |
| [technical.md](technical.md)           | Stack, storage, game engine, timers, tests                    |
| [later.md](later.md)                   | Planned, but not for version 1                                |
| [open-questions.md](open-questions.md) | Not decided yet                                               |

## Terms

These terms have one meaning throughout the scope:

- **Turn:** one player's go, until they miss or the round ends.
- **Lap:** one turn for every player still in the round.
- **Round:** one word.
- **Game:** the whole match, from the lobby to the podium.

## Out of scope for now

- Online play or players joining from their own devices
- AI-generated words; version 1 uses a predefined list
- Three.js or canvas rendering
- Translations beyond Portuguese

## Changing the scope

A rule changes here first, and then in the code. Values marked "Proposed" are starting points to tune in playtesting, so keep them in one place in the code and easy to change.
