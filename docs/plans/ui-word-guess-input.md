# Plan: ui-word-guess-input

## Goal

On the single screen, the host types a guess straight onto the word: only the hidden tiles take letters, in order, in gold, with a gold caret on the next one to fill. Revealed letters, spaces and hyphens stay as they are, so a guess always has the right length. Enter sends it once every hidden tile is filled, Esc cancels and Backspace takes a letter back.

## Scope

- [screens.md](../scope/screens.md) (Single-screen word guess): "the host fills in only the missing letters, directly on the word, so a guess always has the right length and matches the letters already shown. The game then checks it." Setups: "In single-screen mode the host types the guess and the game checks it."
- [rules.md](../scope/rules.md) (Words and hints): spaces and hyphens show from the start and don't count as letters.
- Design `single-screen` ("Chute: clique ou digite só o que falta" with E and R typed and the caret on 5, "Chute completo").
- AGENTS.md: the typed guess is screen state, never shown on the TV.

## Files owned

From the roadmap: `src/components/WordGuessInput/` and `src/components/WordBoard/WordBoard.tsx`. The task creates or changes:

- `src/components/WordBoard/WordBoard.tsx` (the optional `guess` on the stage look)
- `src/components/WordGuessInput/WordGuessInput.tsx`
- `src/components/WordGuessInput/fillGuess.ts` (turns the typed letters into the full guess)
- `src/components/WordGuessInput/WordGuessInput.stories.tsx`
- `src/i18n/pt-BR/ui-word-guess-input.ts`

Needs, but doesn't own: `src/components/WordBoard/variants.ts`, for the two new tile states (`typed`, `caret`) of `tile`. The roadmap row should list it next to `WordBoard.tsx`; if it doesn't, the two states go into `WordBoard.tsx` as a second small `tv()` (see Risks).

## Not included

- **No checking.** The engine checks the guess (`guessWord`, engine-guess-word). The component doesn't know the word: it gets `tiles`, where hidden letters are `null`.
- **No control line.** "Nina chuta · Faltam 2 letras", Conferir, Apagar and Cancelar are `HostControls` entries that `screen-single` builds; it computes the count left as hidden tiles minus `value.length`.
- **No split mode.** There the host marks a spoken guess right or wrong (`judgeGuess`); nothing is typed.
- **No second fan layout.** The tiles are `WordBoard`'s; this component adds only the input and `fillGuess`.

## Props

`WordBoard`'s stage look gets one optional prop:

```ts
| {
    look: "stage";
    maxWidth?: number;
    /** Letters typed for the hidden tiles, in order. When given, the k-th hidden tile shows guess[k] and the next one the caret. */
    guess?: string;
  }
```

```ts
export interface WordGuessInputProps {
  /** PublicView.tiles: a hidden letter is null. */
  tiles: (string | null)[];
  prizePosition: number | null;
  /** Letters typed so far, A to Z, one per hidden tile, in order. */
  value: string;
  onChange: (value: string) => void;
  /** Enter, once every hidden tile has a letter. */
  onSubmit: () => void;
  /** Esc. */
  onCancel: () => void;
  /** As WordBoard: width the fan may take, default 1720. */
  maxWidth?: number;
}
```

`fillGuess(tiles, value): string` puts the typed letters into the hidden positions and joins the tiles, so the tiles of "aeroporto" with A, O, O, T, O shown and `value` "ERPR" give "aERoPoRto". The engine compares accent- and case-free (engine-word's `fold`). `screen-single` dispatches `{ type: "guessWord", guess: fillGuess(tiles, value) }`.

## Steps

Each step is one commit and leaves all four checks passing.

### 1. Typed and caret tiles in `WordBoard`

- `tile` in `C/WordBoard/variants.ts` gets two states, values from the "Chute" frame of `single-screen.html` (lines 70 to 72):
  - **`typed`:** the hidden frame (`overflow-hidden from-iron-595 to-iron-845`) with `border-gold-260` instead of brass, the `tab` in `bg-gold-260`, and the `letter` slot in `text-gold-260` (the revealed tile's letter box). No oval.
  - **`caret`:** the same frame and tab, and in the letter box a 6×104 `bg-gold-260` bar that blinks (`animate-pulse`, or none if the design reviewer prefers it still).
- `WordBoard.tsx`: `split` already numbers the slots; the stage branch counts hidden slots as it maps them, and when `guess` is given, the k-th hidden slot renders `StageTile` with `typed: guess[k]` or `caret: k === guess.length`. `StageTile` picks `typed` or `caret` before `hidden`. A hidden prize tile takes the gold look once typed or under the caret, and keeps the hidden prize look otherwise.
- Labels from `ui-word-guess-input.ts`: a typed tile "Posição 2: E, no chute", the caret tile "Posição 5, próxima letra".
- Without `guess`, nothing changes: the `Components/WordBoard` stories stay the same.

Check: `pnpm typecheck && pnpm lint` pass, and the `Components/WordBoard` stories look unchanged.

### 2. `WordGuessInput`

- `fillGuess.ts`: walks `tiles`, takes the next letter of `value` for each `null`, and joins. A short `value` leaves the rest empty; callers send only a full one.
- `WordGuessInput.tsx` renders `<WordBoard look="stage" tiles prizePosition maxWidth guess={value} />` and a visually hidden `<input>` (`sr-only`), `autoFocus`, `autoComplete="off"`, `aria-label` "Chute: digite as letras que faltam", `value={value}`. Being an input, `useShortcuts` ignores its keys (app-shortcuts), so typed letters never call a letter.
- `onChange`: `fold(e.target.value)` (from `src/engine/word.ts`), keep only `A` to `Z`, cut to the number of hidden tiles, then `onChange(next)`. So "ç" becomes C and "ã" becomes A, and digits or spaces are dropped.
- `onKeyDown`: Enter calls `onSubmit` only when `value.length` equals the hidden count; Esc calls `onCancel`. Backspace is the input's own.
- Clicking anywhere on the word focuses the input, so a click on the word puts the caret back.

Check: `pnpm typecheck && pnpm lint` pass.

### 3. Stories

`WordGuessInput.stories.tsx`, title `Components/WordGuessInput`, on a 1720×390 stone box (the Stage's word slot). Interactive stories hold `value` in `useState` and log `onSubmit` and `onCancel` as Storybook actions.

Check: `pnpm storybook` next to the design. All four commands pass: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Stories

- `Empty`: "aeroporto" with A, O, O, T, O shown, nothing typed: the caret on position 2.
- `PartlyFilled`: E and R typed, caret on 5, as the design's "Chute" frame.
- `Full`: all four typed, no caret, as "Chute completo".
- `Phrase`: "pão de queijo" partly typed across the space.
- `PhraseFull`: "guarda-chuva" fully typed, with the hyphen.
- `LongPhrase`: "cada macaco no seu galho" with half typed, shrunk to fit.
- `HiddenStar`: the prize on a hidden tile, before and after it is typed.
- `NothingRevealed`: a word with every tile hidden.
- `Interactive`: type, Backspace, Enter (only when full) and Esc, with accented keys folded.

## Visual checks

- `PartlyFilled` and `Full` next to the two guess frames in `docs/design/screens/single-screen.html`: gold border and tab, letter position, the caret.
- `Components/WordBoard` stories unchanged.
- `Interactive`: typing "çá1 " adds only C and A; Enter does nothing until the last tile is filled.

## Risks and questions

- **`C/WordBoard/variants.ts` not owned.** The two new states belong next to `tile`. If the roadmap doesn't add the file, a second `tv()` inside `WordBoard.tsx` holds them instead.
- **No component tests.** `fillGuess` is a small pure function, but tests stay engine-only (AGENTS.md); the `Full` and `Interactive` stories show it works.
- **Focus.** `autoFocus` takes the focus when the guess opens. If the host clicks a control-line button, the input loses it; clicking the word brings it back.

## Decisions for the owner

- Assumed: typing accepts only letters, folded to A to Z (Ç to C, Ã to A). Why: the engine checks guesses accent-free, and a letter key with an accent must not be lost.
- Assumed: a typed letter shows without its accent, as typed. Why: the guess hasn't been checked, so showing "Ã" would suggest a letter the host didn't type.
- Assumed: Enter is ignored until every hidden tile is filled. Why: screens.md says a guess always has the right length.
- Assumed: the input is a native hidden text field. Why: it keeps the shortcut hook from treating typed letters as called letters, works with any keyboard and is read by screen readers.
