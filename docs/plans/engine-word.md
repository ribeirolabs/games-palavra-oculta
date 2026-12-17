# Plan: engine-word

## Goal

Nobody sees this directly, but every screen and rule will agree on the word: calling A reveals Á, Â and Ã, calling C reveals Ç, spaces and hyphens show from the start and never count, "pão de queijo" has 11 letters, and the cards that need "more than half of the word hidden" all check it the same way.

## Scope

- [rules.md](../scope/rules.md#words-and-hints): "Spaces and hyphens are shown from the start and don't count as letters, so that phrase has 11."
- [rules.md](../scope/rules.md#turns): "Accents don't matter. Calling A also reveals Á, Â and Ã, and calling C also reveals Ç. The board shows the letter with its accent. Typed word guesses ignore accents too."
- [cards.md](../scope/cards.md#card-list): the limit "Only while more than half of the word is hidden" (All or Nothing, Remove 1 Letter, Remove 3 Letters). The fraction is `Settings.hiddenLimit` (`config.hiddenLimit` = 0.5).

## Files owned

`src/engine/word.ts`, and `src/engine/word.test.ts` under the roadmap's "Tests and stories" rule.

## Not included

- No scoring: letter points (positions revealed) and word points (double the hidden letters) are computed by `engine-call-letter` and `engine-guess-word` from these helpers.
- No comparison of a typed guess with the word. `engine-guess-word` folds both with `fold()` and decides how to treat spaces and case.
- No prize-position choice (`engine-start-round`) and no round-over check (`engine-round-state`).
- No display numbering of positions for X-Ray. Positions here are 0-based indexes; how the board numbers them is `ui-word`'s and `wire-card-position`'s concern.

## Steps

### 1. Folding and finding letters

In `src/engine/word.ts`, with one private helper `chars(word)` = `Array.from(word.normalize('NFC'))`. A **position** is an index into `chars(word)`, spaces and hyphens included. Normalizing first means a word typed with combining accents (NFD) still has one position per letter.

- `export function fold(text: string): string`: NFD, remove combining marks (`/\p{M}/gu`), upper case. `fold('Maçã')` is `'MACA'`. Works on any text, so `engine-guess-word` can fold a whole guess.
- `export function letterAt(word: string, position: number): Letter | null`: the folded letter at a position, or `null` for a space, a hyphen, anything else that isn't A to Z, or a position outside the word. `engine-start-round` uses it to keep the star off vowels, spaces and hyphens, and X-Ray to find the letter at a chosen position.
- `export function letterCount(word: string): number`: positions where `letterAt` isn't `null`.
- `export function positionsOf(word: string, letter: Letter): number[]`: every position whose folded letter is `letter`, in order. It ignores what is already revealed; callers filter.

Check: `pnpm typecheck && pnpm lint && pnpm test:run`.

### 2. Masking and the hidden-letter limit

- `export function mask(word: string, revealed: readonly number[]): (string | null)[]`: one entry per position. A revealed letter shows its original character with its accent, a hidden letter is `null`, and a space or hyphen always shows. This is the shape of `PublicView.tiles`.
- `export function hiddenCount(word: string, revealed: readonly number[]): number`: letters not in `revealed`. `RoundState.revealed` only ever holds letter positions, but this counts letters, so a stray space index can't change the result.
- `export function hiddenAboveLimit(word: string, revealed: readonly number[], limit: number): boolean`: `hiddenCount > letterCount * limit`. Callers pass `state.settings.hiddenLimit`. Strictly greater, so exactly half is not "more than half".

Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Tests

All in `src/engine/word.test.ts`. Positions are 0-based.

**Letter count**

- "pão de queijo" has 11 letters.
- "guarda-chuva" has 11 letters (the hyphen doesn't count).
- "pão" (NFD) has 3 letters, the same as "pão".

**Accent folding**

- `fold('Pão de Queijo')` is `'PAO DE QUEIJO'`, and `fold('Maçã')` is `'MACA'`.
- `letterAt('pão de queijo', 1)` is `'A'`, and `letterAt('pão de queijo', 3)` (a space) and `letterAt('guarda-chuva', 6)` (a hyphen) are `null`.
- `letterAt('pão', 9)` (outside the word) is `null`.

**Positions a letter reveals**

- A reveals Á, Â and Ã: `positionsOf('pá lâmpada lã', 'A')` is `[1, 4, 7, 9, 12]`.
- C reveals Ç: `positionsOf('maçã', 'C')` is `[2]`, and `positionsOf('maçã', 'A')` is `[1, 3]`.
- E and O with accents: in "você", `O` is `[1]` and `E` is `[3]`.
- Case doesn't matter: `positionsOf('Pão', 'P')` is `[0]`.
- A letter not in the word gives `[]`: `positionsOf('pão', 'Z')`.

**Masking**

- `mask('pão de queijo', [])` is `null` everywhere except `' '` at 3 and 6.
- `mask('guarda-chuva', [])` shows `'-'` at 6 and nothing else.
- `mask('pão', [1])` is `[null, 'ã', null]`: the revealed letter keeps its accent.

**Hidden letters and the limit (limit 0.5)**

- `hiddenCount('pão de queijo', [0, 1, 2])` is 8.
- Exactly half hidden is not more than half: "chocolates" (10 letters) with 5 positions revealed gives `false`.
- One more hidden is more than half: "chocolates" with 4 revealed gives `true`.
- Odd count: "pão de queijo" (11 letters) with 6 hidden gives `true`, and with 5 hidden gives `false`.
- Spaces never count as hidden: "pão de queijo" with nothing revealed has `hiddenCount` 11, not 13.

## Risks and questions

- **Characters other than letters, spaces and hyphens, pending G32.** The scope names only spaces and hyphens. Until G32 is answered, `letterAt` treats anything that isn't A to Z after folding (an apostrophe, a digit) like a space: shown from the start, not counted. No test pins it. If the answer differs, only `letterAt` changes.
- **Positions and NFC.** Every helper normalizes to NFC before indexing. Code that indexes `RoundState.word` directly (`word[i]`) instead of using these helpers would disagree for an NFD word. `words-pt-br` should store NFC, and later plans should use `letterAt` and `mask`.
- **Letters outside Portuguese.** K, W and Y are in `Letter` and fold normally. Characters such as ñ would fold to N, which is harmless.
