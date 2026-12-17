# Plan: ui-lobby-settings

## Goal

The host sees the lobby's "Partida" panel: one row each for game end, turn time, screen, wrong word guesses, wrong letters, hints and the card shop, with steppers, option buttons and switches as in the design. In split mode the screen row shows whether the TV is connected and has the Abrir na TV button. Nobody sees it until `screen-lobby` wires it.

## Scope

- [screens.md](../scope/screens.md) (Screens: Lobby, Lobby layout): "one row per setting on the right"; a new game starts with 10 rounds, 60 seconds per turn, 2 wrong word guesses, the TV setup and the shop off.
- [rules.md](../scope/rules.md) (Game end, Turns, Words and hints): the three end modes, the wrong-guess maximum, the optional wrong-letter limit (default no limit), hints on by default.
- Design `lobby`: the top board (the "Partida" panel), "Primeira vez, sem jogadores" (TV não conectada) and "Com 8 jogadores, em uma tela" (single mode: no TV status).

## Files owned

From the roadmap: `src/components/LobbySettings/`. The task creates:

- `src/components/LobbySettings/LobbySettings.tsx`
- `src/components/LobbySettings/variants.ts`
- `src/components/LobbySettings/LobbySettings.stories.tsx`
- `src/i18n/pt-BR/ui-lobby-settings.ts` (the task's translation file, roadmap "Translations")

## Not included

- **More options.** That is `ui-lobby-more-options`. This panel takes it as `children`, drawn under the last row.
- **The players column, the "Bia começa" line and the Começar button.** The players are `ui-lobby-players`; the start bar belongs to `screen-lobby`.
- **No dispatch, no storage, no TV heartbeat.** The component gets `settings`, `tvConnected` and callbacks. `screen-lobby` reads `useTvConnected()` and calls `openTvWindow()` from `src/tv/presence.ts`.
- **No "hidden-word" row.** All or Nothing always uses half (cards.md), so the design's "Tudo ou nada e Eliminar: escondido mais que" row is dropped.
- **No blocking of split mode without a TV.** Whether Começar waits for the TV is `screen-lobby`'s call.

## Steps

### 1. Translations and variants

- `src/i18n/pt-BR/ui-lobby-settings.ts`, with the `declare module` block like `scaffold-app.ts`:
  - `title: "Partida"`
  - `gameEnd: "Fim do jogo"`, `rounds: "Rodadas"`, `points: "Pontos"`, `endless: "Sem limite"`, `roundsLabel: "Número de rodadas"`, `pointsLabel: "Pontos para vencer"`
  - `turnTime: "Tempo por vez"`, `seconds: "{n} s"`
  - `screen: "Tela"`, `single: "Uma tela"`, `split: "Notebook e TV"`, `tvConnected: "TV conectada"`, `tvNotConnected: "TV não conectada"`, `openTv: "Abrir na TV"`
  - `wrongGuesses: "Chutes errados por rodada"`, `wrongLetters: "Letras erradas por rodada"`, `noLimit: "Sem limite"`
  - `hints: "Dica da categoria"`, `shop: "Loja de cartas"`, `on: "Ligada"`, `off: "Desligada"`
  - `decrease: "Diminuir"`, `increase: "Aumentar"`
- `src/components/LobbySettings/variants.ts` with `tv()` from `tailwind-variants`, theme tokens only (no hex):
  - `panel`: the iron panel with the brass top line and the title rule (`texture-panel`, `shadow-panel`, title in `font-title`).
  - `row`: label left (`text-cream-130`), control right.
  - `stepButton` with `disabled` (the dim "+" next to "Sem limite").
  - `segment` with `selected` (the gold gradient pill and dark text) and `size` (`md` for game end, screen and turn time as drawn).
  - `toggle` with `on` (gold track, knob right) and its label colour (`gold-260` when on, `iron-*` when off).
  - `tvDot` with `connected` (`correct-405`) or not (`wrong-375`).
- Check: `pnpm typecheck && pnpm lint`.

### 2. The component

`src/components/LobbySettings/LobbySettings.tsx`:

```ts
export interface LobbySettingsProps {
  settings: Settings;
  tvConnected: boolean;
  onChange: (settings: Partial<Settings>) => void;
  onOpenTv: () => void;
  /** More options, drawn at the bottom of the panel. */
  children?: ReactNode;
}
```

Three small helpers in the same file, not exported: `Stepper` (value, optional `onDecrease`/`onIncrease`; a missing one renders disabled), `Segmented` (buttons with `aria-pressed`) and `Toggle` (`<button role="switch" aria-checked>` plus the Ligada/Desligada label). The choices sit in one constant at the top of the file, since the scope leaves them to this task (engine-lobby plan, Not included):

```ts
const choices = {
  turnSeconds: [30, 45, 60, 90],
  rounds: { start: 10, min: 1, step: 1 },
  points: { start: 50, min: 10, step: 10 },
  wrongGuesses: { min: 1, max: 5 },
  wrongLetters: { min: 1, max: 10 }, // above max is "Sem limite" (null)
} as const;
```

Rows, in the design's order. Every change calls `onChange` with only the changed field (`gameEnd` is replaced whole):

1. **Fim do jogo:** a stepper for the rounds or the target, then Rodadas / Pontos / Sem limite. Picking a mode sends its `start` value (`{ kind: "points", target: 50 }`). With Sem limite the stepper is hidden. "−" is disabled at `min`; "+" never is.
2. **Tempo por vez:** 30 s / 45 s / 60 s / 90 s.
3. **Tela:** Uma tela / Notebook e TV. In split mode, before them: the dot with "TV conectada" or "TV não conectada", and the "Abrir na TV" button (`onOpenTv`) with the screen icon from the design. In single mode neither shows.
4. **Chutes errados por rodada:** stepper 1 to 5.
5. **Letras erradas por rodada:** stepper over 1 … 10, then "Sem limite" (`null`). At "Sem limite" "+" is disabled and "−" goes to 10; at 10 "+" goes to `null`; at 1 "−" is disabled.
6. **Dica da categoria:** switch on `hints`.
7. **Loja de cartas:** switch on `shop`.

Then `children`, under a brass rule when given.

Check: `pnpm typecheck && pnpm lint`.

### 3. Stories

`src/components/LobbySettings/LobbySettings.stories.tsx`, title `Components/LobbySettings`. Args use `defaultSettings` from `src/engine/actions/lobby.ts` and `fn()` from `storybook/test` for the callbacks. A decorator gives the stories the design's column width (the "Partida" panel in `lobby.html`) over `texture-stone`. A `Playground` story keeps `settings` in `useState` and merges each `onChange`, so the controls can be tried.

Check: all four commands; `pnpm storybook` side by side with `docs/design/screens/lobby.html` open in a browser.

## Stories

- **Defaults:** `defaultSettings`, TV connected (the design's top board).
- **TV not connected:** split mode, red dot and "TV não conectada" ("Primeira vez").
- **Single screen:** no TV status or Abrir na TV ("Com 8 jogadores").
- **Shop on:** the shop switch on.
- **Hints off:** the hint switch off.
- **Points:** Pontos selected, stepper at 50.
- **Endless:** Sem limite selected, no stepper.
- **At the limits:** wrong guesses at 1 ("−" disabled), wrong letters at 1 ("−" disabled) and rounds at 1.
- **Wrong letters at max:** 5 wrong guesses ("+" disabled) and wrong letters at 10, one step before "Sem limite".
- **With More options:** a placeholder child under the rule, to check the spacing `screen-lobby` gets.
- **Playground:** stateful. Its `play` clicks Pontos and expects 50, clicks "+" and expects 60, then "−" on Letras erradas and expects 10.

## Visual checks

- Against `lobby.html` at the same width: row height and spacing, label size, the gold selected pill, the stepper's dark well and the disabled "+", the switch's knob and gold track, the TV dot and the Abrir na TV button.
- The "Tela" row fits on one line in split mode with "TV não conectada" (the longest text).
- Keyboard: Tab reaches every control in order, Space toggles a switch, focus is visible on the dark panel.

## Risks and questions

- **Fonts.** `fonts` merges in the same wave. Until it does, the stories use the fallback fonts, so text widths are checked again once it has merged.
- **Panel style twice.** `ui-lobby-players` draws the same iron panel in its own `variants.ts`, because the two tasks run in parallel and can't share a file. A later cleanup can move it to one place.
- **Stepper twice.** `ui-lobby-more-options` has its own small stepper for the same reason.

## Decisions for the owner

- Assumed: the points target starts at 50 when Pontos is picked and moves in steps of 10, from 10 up with no maximum; rounds move by 1 from 1 up with no maximum. Switching mode resets the number to that mode's start (10 rounds, 50 points). Why: the design only shows "10 Rodadas" and "Meta: 50 pontos"; the engine-lobby plan left these to this task. (confirmed by product-manager)
- Assumed: turn time offers only 30, 45, 60 and 90 seconds. Why: those are the design's four buttons and the scope names no other value. (confirmed by product-manager)
- Assumed: wrong word guesses go from 1 to 5. Why: the scope gives only the default 2; more than 5 tries per round makes the limit meaningless. (confirmed by product-manager)
- Assumed: wrong letters go from 1 to 10 and then "Sem limite", with "−" from "Sem limite" going to 10. Why: the design shows "Sem limite" with "+" disabled and "−" enabled, so no limit is the top of the range; 10 leaves room above any useful limit. (confirmed by product-manager)
- Assumed: in single-screen mode the TV status and Abrir na TV are hidden. Why: the design's 8-player single-screen board shows only the two mode buttons. (confirmed by product-manager)
