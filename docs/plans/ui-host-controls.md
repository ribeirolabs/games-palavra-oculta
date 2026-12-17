# Plan: ui-host-controls

## Goal

In single-screen mode, the host gets one line of controls under the game, as in the design: a status on the left, the actions valid right now on the right, each with its keyboard shortcut shown, and the menu button at the end. The line changes with the moment: the turn (Chutar a palavra, Cartas, Pausar, Passar a vez), the timer at zero, typing a guess, and a player who can't call letters any more. Nobody sees it until `screen-single` wires it.

## Scope

- [screens.md](../scope/screens.md) (Single-screen layout): "the TV view with one line of controls below it, which changes with each moment."
- [rules.md](../scope/rules.md) (Turns): at zero the host passes the turn; a letter-limited player can still guess or pass.
- Design `single-screen`: the main board's bottom line, "Chute: clique ou digite só o que falta", "Chute completo", "Tempo no zero: espera o host" and "Começo da vez, com Fura-fila".
- [app-shortcuts.md](app-shortcuts.md): this line only draws the key labels; `useShortcuts` handles the keys.

## Files owned

From the roadmap: `src/components/HostControls/`. The task creates:

- `src/components/HostControls/HostControls.tsx`
- `src/components/HostControls/variants.ts`
- `src/components/HostControls/HostControls.stories.tsx`
- `src/i18n/pt-BR/ui-host-controls.ts`

## Not included

- **No keyboard handling.** `screen-single` registers the keys with `useShortcuts`; the line only shows them.
- **No knowledge of the game.** The line doesn't read the view or decide which actions are valid. `screen-single` and each moment build the list from the view (for example, `timeLeft(turnTimer, now) === 0` gives the "time up" line, and the Cartas chips are the slots of the cards playable now). That keeps the component reusable for the other moments' lines (attack, after a miss, card details, menu, shop), which use the same layout with their own actions.
- **No Undo label.** "Desfazer letra N" depends on `lastAction` and on Q1; `wire-undo` builds it. The stories show a sample one so the line can be compared with the design.
- **No card panel.** The Cartas action calls back; `screen-single` sets the `cardPlay` panel.
- **No admin version.** The admin has its own turn center (`ui-admin-turn-controls`).

## Steps

### 1. Translations and variants

- `src/i18n/pt-BR/ui-host-controls.ts`, the labels for the turn moments, so `screen-single` uses the same text as the stories:
  - `guessWord: "Chutar a palavra"`, `cards: "Cartas"`, `pause: "Pausar"`, `resume: "Continuar"`, `passTurn: "Passar a vez"`
  - `timeUp: "Acabou o tempo de {name}"`
  - `guessing: "{name} chuta"`, `lettersLeft: "Faltam {n} letras"`, `oneLetterLeft: "Falta 1 letra"`, `ready: "Pronto para conferir"`, `check: "Conferir"`, `erase: "Apagar"`, `cancel: "Cancelar"`
  - `noLetters: "{name} não pode mais pedir letras"`, `noLettersHint: "Chute a palavra ou passe a vez"`
  - `paused: "O tempo está parado"`
  - `menu: "Menu da partida"`
  - Key labels: `keyEnter: "Enter"`, `keySpace: "Espaço"`, `keyEsc: "Esc"`, `keyPass: "Shift →"`, `keyErase: "⌫"`, `keyUndo: "Ctrl Z"`
- `src/components/HostControls/variants.ts`, theme tokens only:
  - `line`: the dark bar under the footer, 48 px controls, as drawn.
  - `action` with `tone`: `plain` (text button, cream), `outline` (the gold-edged "Chutar a palavra"), `gold` (filled, "Conferir" when ready), `danger` (filled red, "Passar a vez" at zero); and `disabled`.
  - `key`: the shortcut chip (1 px border in `currentColor`, rounded, 80 % opacity, `font-ui` 16 px).
  - `status` with `tone`: `plain` or `danger` (the red "Acabou o tempo de Nina").
- Check: `pnpm typecheck && pnpm lint`.

### 2. The component

`src/components/HostControls/HostControls.tsx`:

```ts
export interface HostAction {
  label: string;
  /** Shortcut labels, one chip each: ["Enter"], ["1", "2", "3"]. */
  keys?: string[];
  icon?: ReactNode;
  tone?: "plain" | "outline" | "gold" | "danger";
  disabled?: boolean;
  onClick: () => void;
}

export interface HostControlsProps {
  /** The button on the far left, such as "Chutar a palavra" during a turn. */
  lead?: HostAction;
  status?: { text: string; detail?: string; tone?: "plain" | "danger" };
  /** Right-aligned, in order. */
  actions: HostAction[];
  onMenu: () => void;
}
```

- Left: `lead`, then `status` (text, and `detail` smaller beside it). The status truncates with an ellipsis; actions never wrap or shrink.
- Right: the actions, then the menu button (the "≡" icon, `aria-label` from `menu`).
- Each action is a `<button type="button">`; its chips are `aria-hidden`, and the shortcut goes in `aria-keyshortcuts` instead.
- Check: `pnpm typecheck && pnpm lint`.

### 3. Stories

`src/components/HostControls/HostControls.stories.tsx`, title `Components/HostControls`, callbacks from `fn()`. A decorator sets the notebook width of `single-screen.html` (1440 px) over `texture-stone`. Labels come from `t("ui-host-controls.…")`, and the sample undo action is the only literal text, marked as sample.

Check: all four commands; `pnpm storybook` beside `docs/design/screens/single-screen.html`.

## Stories

- **Turn:** lead "Chutar a palavra [Enter]"; actions "Cartas [1][2][3]", "Pausar [Espaço]", "Passar a vez [Shift →]", sample "Desfazer letra N [Ctrl Z]" (the design's main board).
- **Turn, paused:** "Continuar [Espaço]" and status "O tempo está parado".
- **Turn, one card:** "Cartas [1]".
- **Turn, some playable:** "Cartas [1][3]" (the card in slot 2 can't be played now).
- **Turn, nothing playable:** no Cartas action.
- **Timer at zero:** status "Acabou o tempo de Nina" in red; actions "Chutar a palavra [Enter]", "Passar a vez [Shift →]" in red, sample undo.
- **Guessing:** status "Nina chuta", detail "Faltam 2 letras"; "Conferir [Enter]" disabled, "Apagar [⌫]", "Cancelar [Esc]".
- **Guess ready:** detail "Pronto para conferir"; "Conferir" in gold.
- **Letter-limited player:** lead "Chutar a palavra [Enter]"; status "Nina não pode mais pedir letras", detail "Chute a palavra ou passe a vez"; "Cartas", "Pausar", "Passar a vez".
- **Long name:** the timer-at-zero and letter-limited lines with "Maria Eduarda Albuquerque": the status truncates and every action stays whole.
- **Narrow:** the turn line at 1280 px, the smallest notebook width it must fit.
- **Clicks:** a `play` clicks each action of the turn line and the menu, and expects each callback called once; a disabled "Conferir" isn't called.

## Visual checks

- Against the bottom lines of `single-screen.html`: height, background, text size, chip border and padding, the gold outline of "Chutar a palavra", the red "Passar a vez" at zero, the gold "Conferir", the gaps between actions and the menu icon.
- Nothing wraps at 1280 px; with a long name only the status shrinks.
- Focus is visible on every button over the dark bar.

## Risks and questions

- **Generic actions.** The line takes a list instead of one prop per moment, so each moment's wiring decides what shows. A wrong list is caught in `screen-single`'s stories, not here.
- **Undo placement.** The design puts "Desfazer" in this line, but `wire-undo` owns only `S/single/moments/undo.tsx` and can't pass an action into the turn moment's line. `wire-undo`'s plan must solve where its button goes (its own line slot or a change to the turn moment), or the roadmap moves the undo action into `screen-single`.
- **Shortcut chips vs real keys.** The chips are text. If `screen-single` registers other keys than it shows, nothing catches it; the labels come from this task's translation file to keep them in one place.
- **Fonts** merge in the same wave; widths are rechecked after `fonts`.

## Decisions for the owner

- Assumed: a player who can't call letters sees "Nina não pode mais pedir letras" with "Chute a palavra ou passe a vez", plus the turn's usual buttons. Why: rules.md says they stay in and can guess or pass; the design has no board for it. (confirmed by product-manager)
- Assumed: while paused, Pausar becomes "Continuar" on the same key, and the status reads "O tempo está parado". Why: the design shows only the running turn; "O tempo está parado" is its text for paused moments. (confirmed by product-manager)
- Assumed: "Cartas" shows one chip per card playable now, numbered by its hand slot (so "[1][3]" when slot 2 can't be played), and no Cartas action when nothing is playable. Why: the design shows "[1][2][3]" for a full hand; a chip for a card that can't be played would be a dead key. (changed by product-manager: playable cards, not every card in hand)
