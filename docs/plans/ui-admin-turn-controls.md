# Plan: ui-admin-turn-controls

## Goal

In split mode, the host's panel shows the turn under the word as in `host-panel`: the turn timer ring, "Vez de Nina", Pausar and Passar a vez, the letter keyboard with its legend, Acertou and Errou with what the word is worth, and the current player's cards, each with a Jogar button when it can be played now. A face-down defense shows "Virada" and no Jogar, so the host can't play or learn it.

## Scope

- [screens.md](../scope/screens.md) (Admin panel, Admin layout, Admin keyboard): turn controls, letter keyboard, card controls; the center shows only valid actions; letters can be typed and main actions have shortcuts.
- [rules.md](../scope/rules.md) (Turns): at zero the host passes the turn; a letter-limited player can't call letters but can guess or pass; while paused, player actions are refused.
- [cards.md](../scope/cards.md) (Hidden defense cards): "the admin panel also shows it face down".
- Design `host-panel`, the main board's center.

## Files owned

From the roadmap: `src/components/AdminTurn/`. The task creates:

- `src/components/AdminTurn/AdminTurn.tsx`
- `src/components/AdminTurn/variants.ts`
- `src/components/AdminTurn/AdminTurn.stories.tsx`
- `src/i18n/pt-BR/ui-admin-turn-controls.ts` (the roadmap's per-task translation file)

## Not included

- **No word, players or header.** They are `WordBoard`, `PlayerPanel` and `AdminHeader`, placed by `screen-admin`.
- **No Desfazer.** It sits under the players column and is `wire-undo`'s own moment.
- **No Cut In offer.** "Davi pode usar Fura-fila" is `wire-cut-in`.
- **No key handling.** Chips are labels; `wire-admin-shortcuts` binds the keys.
- **No other moments.** Target, countdown, after a miss and shop replace this center in their own moments.
- **No rules.** What can be played comes from `HostView.playable`; whether letters are allowed, whether the turn can be passed and whether actions are locked come from the caller as `canCallLetters`, `canPass` and `locked`.

## Props

```ts
export interface AdminTurnProps {
  playerName: string;
  /** `view.turnTimer`; no ring when null. */
  turnTimer: PublicTimer | null;
  now: number;
  /** The host's own pause is on: the button reads "Continuar". */
  paused: boolean;
  /** Pause, menu or peek: player actions are refused (rules.md, Turns). `screen-admin` sets it from the list of locking pause reasons that `engine-pause-gate` exports. */
  locked: boolean;
  /** Timer at zero or the player at the letter limit (rules.md, Turns). Passar a vez is disabled otherwise. */
  canPass: boolean;
  /** `view.letters`. */
  letters: Record<Letter, LetterState>;
  /** False once the player reached the wrong-letter limit. */
  canCallLetters: boolean;
  /** `view.wordValue`, for "Vale 8". */
  wordValue: number;
  /** The current player's hand, masked by the view. */
  hand: PublicCard[];
  /** `HostView.playable`. */
  playable: CardId[];
  onPause: () => void;
  onPass: () => void;
  onLetter: (letter: Letter) => void;
  onCorrect: () => void;
  onWrong: () => void;
  onPlay: (card: CardId) => void;
  /** Open a card's details, which the TV mirrors. */
  onOpenCard: (handIndex: number) => void;
}
```

## Steps

### 1. Translations and variants

- `src/i18n/pt-BR/ui-admin-turn-controls.ts`:
  - `turnOf: "Vez de {name}"`, `whatDid: "O que {name} fez?"`, `timeUp: "Acabou o tempo"`, `noLetters: "{name} não pode mais pedir letras"`.
  - `pause: "Pausar"`, `resume: "Continuar"`, `pass: "Passar a vez"`.
  - `letters: "Pediu uma letra"`, `legendCorrect: "certa"`, `legendWrong: "errada"`, `legendBanned: "proibida"`.
  - `guess: "Chutou a palavra"`, `worth: "Vale {n}"`, `correct: "Acertou"`, `wrong: "Errou"`.
  - `cards: "Jogou uma carta"`, `play: "Jogar"`, `playCard: "Jogar {card}"` (button label), `faceDown: "Virada"`, `cardsHint: "Clique na carta para mostrar na TV"`, `noCards: "{name} não tem cartas"`.
  - Key labels: `keySpace: "Espaço"`, `keyPass: "Shift →"`, `keyCorrect: "Shift + Enter"`, `keyWrong: "Shift + ⌫"`.
- `variants.ts`: `adminTurn = tv({ slots: { root, head, title, subtitle, sectionTitle, legend, button, key, guessButton, cardColumn, playButton, hint } })` with `button` tones `plain` and `danger` (Passar a vez at zero), `guessButton` tones `correct` and `wrong`, and `disabled`. Values from `host-panel.html` line 10 to 16: title Frank Ruhl 42/50, section titles 24/29, "Vale 8" `font-ui` 22/28 gold, Jogar 18 px bold on the iron gradient with the 3 px drop, "Virada" as the same box without a button, hint 16/20.
- Check: `pnpm typecheck && pnpm lint`.

### 2. The component

`AdminTurn.tsx`, the center column under the word:

- **Head row:** `CountdownRing size="xs"` with `warnSeconds={config.timerWarningSeconds}`, title and subtitle, then Pausar or Continuar (`onPause`, chip `Espaço`) and Passar a vez (`onPass`, chip `Shift →`). Passar a vez and its chip are `disabled` (chip dimmed) unless `canPass`. At zero (`timeLeft(turnTimer, now) === 0`), the subtitle reads "Acabou o tempo" in red and Passar a vez takes the `danger` tone.
- **Letters:** "Pediu uma letra" with the legend, then `Alphabet size="admin"` with `onLetter` only when `canCallLetters && !locked`; otherwise read-only, and with `!canCallLetters` the line "Nina não pode mais pedir letras".
- **Guess:** "Chutou a palavra" and "Vale {wordValue}", Acertou and Errou with their chips under them, disabled while `locked`.
- **Cards:** "Jogou uma carta", then one column per hand card: the card (`Card` hand size with the design's zoom, `onClick={() => onOpenCard(i)}`), and under it Jogar with chip `i + 1` when the card is face up, enabled when it is in `playable` and not `locked`; a face-down card gets the "Virada" box instead, never a button. The hint under the row; "Nina não tem cartas" with an empty hand.
- Every button is `<button type="button">` with `aria-keyshortcuts` (`Space`, `Shift+ArrowRight`, `Shift+Enter`, `Shift+Backspace`, `1` to `3`).
- Check: `pnpm typecheck && pnpm lint`.

### 3. Stories

`AdminTurn.stories.tsx`, title `Components/AdminTurn`, `now = 0`, callbacks from `fn()`, at the center's width in `host-panel` (about 900 px) over `texture-stone`. Hands come from `publicView(makeState(...))`.

- Check: all four commands; `pnpm storybook` beside `docs/design/screens/host-panel.html`.

## Stories

- **Turn:** Nina, ring at 45, Block and X-Ray playable, a face-down defense with "Virada", G banned, M and N wrong, A, O and T correct, "Vale 8" (the main board). `canPass: false`: Passar a vez and its chip disabled.
- **Timer at zero:** ring at 0 in red, "Acabou o tempo", `canPass: true`, Passar a vez enabled in red; letters and guesses still work.
- **Last 15 seconds:** ring at 12, red.
- **Paused:** "Continuar", ring grey, keyboard read-only, Acertou, Errou and Jogar disabled.
- **Banned letter:** two letters banned, shown with the prohibition sign and not clickable.
- **Face-down card with no Jogar:** a hand of three face-down defenses; three "Virada", no Jogar.
- **Nothing playable:** Cut In and a revealed Shield, both with Jogar disabled.
- **Letter-limited player:** keyboard read-only, "Nina não pode mais pedir letras", `canPass: true`; guesses, Jogar and pass work.
- **Rare card expiring:** All or Nothing with 1 round left.
- **Empty hand:** "Nina não tem cartas".
- **Long name:** "Maria Eduarda Albuquerque" in the title and subtitle.
- **Clicks:** a `play` with `canPass: true` presses a letter, Acertou, Errou, Jogar on slot 1, Pausar and Passar a vez, and clicks a card, checking each callback once; "Virada" isn't a button.

## Visual checks

- The main board's center in `host-panel.html`: ring and title row, Pausar and Passar a vez boxes, legend, keyboard, Acertou and Errou sizes and colors, card columns, Jogar and "Virada" boxes, hint.
- Inspect the face-down story's DOM: no defense id.

## Risks and questions

- **Two pause props.** `paused` (the label) and `locked` (actions refused) differ while the menu is open; `screen-admin` sets `paused` from `pauseReasons` and `locked` by checking `pauseReasons` against the locking list exported by `engine-pause-gate`, so the component never repeats that list.
- **Letter limit and pass computed by the caller.** `PublicView` has no "can call letters" or "can pass" field, so `screen-admin` compares `wrongLetters` with `settings.maxWrongLetters` and checks the timer at zero. If a second screen needs it, a view field is a small engine task.
- **The Shift → shortcut.** `wire-admin-shortcuts` binds it; it must also do nothing unless `canPass`. The disabled button and `aria-disabled` chip show that here.
- **Fonts** are already merged; label widths are checked against the HTML in Storybook.

## Decisions for the owner

- Assumed: the subtitle reads "O que Nina fez?" instead of "O que ela fez?". Why: the game doesn't know players' genders.
- Assumed: Passar a vez is disabled unless the timer is at zero or the player reached the letter limit. Why: rules.md lets the host pass only then (engine-pass-turn).
- Assumed: at zero the center reads "Acabou o tempo" and Passar a vez turns red, while letters and guesses stay available. Why: rules.md says nothing happens at zero until the host passes; the single-screen design does the same, and the host panel has no zero board.
- Assumed: while the host's pause, the menu or the peek is on, the keyboard, Acertou, Errou and Jogar are disabled; Continuar and Passar a vez stay. Why: rules.md refuses player actions while paused (owner decision 15), and `engine-pause-gate` lets `passTurn` through.
- Assumed: a face-up card that can't be played now keeps a disabled Jogar, so every face-up card has the same column. Why: the design shows Jogar for every face-up card; hiding it would make the row jump.
