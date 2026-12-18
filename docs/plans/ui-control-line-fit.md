# ui-control-line-fit

## Goal

On a notebook 1200 px wide or narrower, down to 1024 px, the single screen's bottom control line fits on one line: no button covers the status text, and commands never shrink or hide. Quiet commands show a smaller shortcut keycap under their label; framed buttons keep it beside the label. When room runs out, only the left status text gives, with an ellipsis.

## Scope

- [screens.md](../scope/screens.md), "Single-screen layout": "the TV view with one line of controls below it".
- Design: `docs/design/screens/single-screen-control-line.html` (and `.jpg`), the six widest lines at 1440, 1200 and 1024 px. It wins over the keycaps drawn in `single-screen.html`; everything else there stays. Answer: `/Users/work/Code/ribeirolabs/games/palavra-oculta/main/inbox/dev/ui-control-line-fit.md`.

## Files owned

`src/components/HostControls/` (`HostControls.tsx`, `variants.ts`, `HostControls.stories.tsx`). No theme tokens: the design asked for none, so new sizes are fixed values in `variants.ts`, as the current chip is.

## Not included

- No change to which actions each moment passes: `src/screens/single/moments/*.tsx` stay as they are. The layout follows each action's `tone`, so every moment gets the new look without edits.
- No wrap, shrink or hiding of commands. Only the status and detail truncate, as today.
- Framed buttons and their beside-label keycap are unchanged.
- The admin panel's controls (`ui-admin-turn-controls`) are untouched.

## Design answer

Quiet commands (`plain`, `accent`), stacked:

- Column, centered, `gap: 3px` between the label row and the keycaps. Still 48 px tall (`h-12`), so the line stays 90 px.
- Label 18 px / 22 px line height, in the command's own color (as today: `text-iron-320`, gold for `accent`).
- Icon stays in the label row, left of the text, 18 px, `gap: 6px`. The keycaps center under the whole row, icon included.
- Several keycaps ("Cartas" 1 2 3): one row, `gap: 3px`, centered.

Stacked keycap: 13 px / 17 px, padding `0 5px`, 1 px `currentColor` border, radius 4 px, opacity .8, same font as today.

Framed buttons (`outline`, `gold`, `danger`, disabled): today's keycap beside the label at today's size (`text-base/[22px] px-1.75 rounded-[5px]`).

Fitting:

- 1200 px and wider: today's 26 px gap between commands (`gap-6.5`) and 75 px left padding (`pl-18.75`).
- Narrower than 1200 px: gap 18 px (`gap-4.5`), left padding 40 px (`pl-10`).
- If it still doesn't fit, only the left status (the 32 px title and its subtitle) gives, truncated with an ellipsis on one line. At 1024 px only "Acabou o tempo de N…" truncates.

## Steps

1. **Stack the keycap on quiet tones** (`HostControls.tsx`, `variants.ts`).
   - In `ActionButton`, render the icon and label in one row span and the keys in a second span after it. The DOM is the same for all tones; only the classes differ. Keycaps stay `aria-hidden`, so the accessible name is just the label and `Clicks` still matches `^label`.
   - In `variants.ts`, make `action` a slots variant (`base`, `row`, `keys`, `key`) keyed on `tone`. `plain`/`accent`: base `h-12 flex-col justify-center gap-0.75`, row `gap-1.5 text-lg/5.5`, keys `gap-0.75`, key `text-[13px]/[17px] px-1.25 rounded-[4px]`. Framed tones: base and key as today, with row and keys as plain inline groups. The callers pass the undo icon as a 20 px SVG. Size it to 18 px in the stacked row slot with `[&>svg]:size-4.5`; CSS overrides the SVG's `width` attribute, so no moment file changes.
   - Check: `Turn`, `TimerAtZero`, `GuessReady` at 1440 match the reference's 1440 lines.

2. **Tighten under 1200 px** (`HostControls.tsx`, `variants.ts`).
   - Wrap the line in `<div className="@container">` inside `HostControls`. The breakpoint follows the line's own width, which a Storybook decorator can set; a viewport query would not see the story width. On the line, add `@max-[1200px]:pl-10`, and on the right group `@max-[1200px]:gap-4.5`. Leave the line's own `gap-6.5` unless the reference's 1024 lines show it changing.
   - Status and detail keep `min-w-0 truncate`. Check that the left group, not the lead or the actions, is what shrinks: the lead and actions stay `shrink-0`.
   - Check: the 1024 stories match the reference's 1024 lines.

3. **Stories with a fit check** (`HostControls.stories.tsx`).
   - The `fits` play helper first runs `await document.fonts.ready` (fonts use `font-display: swap`; same pattern as `src/screens/admin/AdminScreen.tsx:87`). It then checks that every action button's left edge is at or right of the right edge of the lead and of the status and detail, and that the line's `scrollWidth <= clientWidth`.
   - Build every label with `t()`, as the moments do. Change the `undo()` sample to `t("wire-undo.undoWhat", { what: t("wire-undo.callLetter") })` ("Desfazer letra").
   - Replace `Narrow` (1280) with the 1200 set.
   - Check: these checks run only in Storybook (vitest includes only `src/engine`), so they are manual. Open `pnpm storybook` and confirm every new story's play function passes. Then run `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Stories

Two sets mirror the reference's six lines, one at `width: 1200` and one at `width: 1024`, each story with `play: fits`. Names: `Turn1200` and `Turn1024`, and so on. Each line's labels come from the keys its moment uses:

- **Turn:** framed "Chutar a palavra" lead, Cartas 1 2 3, Pausar, Passar a vez, Desfazer letra.
- **TimeUp:** "Acabou o tempo de Nina", gold quiet "Chutar a palavra", red "Passar a vez", Desfazer letra. At 1200 the status is not truncated (`scrollWidth <= clientWidth`). At 1024 it truncates and nothing overlaps.
- **SecondChance:** Desfazer letra, "Usar …" (`ui-after-miss-prompt.use` with `i18n-cards.second-chance.name`), "Não usar" Esc.
- **CardOpen:** status "Raio-X" and detail "O tempo está parado" (`ui-host-controls.paused`), "Jogar" Enter (gold), "Fechar" Esc (`wire-card-details.close`).
- **CutInTyping:** gold line, "{name} está chutando" (`wire-cut-in.isGuessing`), "Faltam 4 letras", disabled "Conferir", Apagar, "Desfazer Fura-fila".
- **RoundEnd:** "Próxima rodada" Enter (gold, `screen-single.nextRound`) and the longest undo label, "Desfazer entrada de jogador" (`wire-undo.playerJoins`).

Also at 1024: `LongNameTimeUp1024` with "Maria Eduarda Albuquerque". The status truncates with an ellipsis and nothing overlaps.

Existing 1440 stories keep working and now show stacked keycaps.

## Risks and questions

- **Lines that differ from the moments today.** The reference's Second Chance line has "Usar", but `afterMiss.tsx` passes only "Não usar". The card-open line has "Jogar", but `cardDetails.tsx` passes only "Fechar". The stories follow the reference, as the widest case. Making the moments match is not this task: its files are not owned.
- **Subtitle size.** The reference draws the subtitle at 20 px / 25 px; `detail` today is `text-[22px]/[28px]`. The answer says everything else in the frames stays, so this plan keeps 22 px. Question for design: should the subtitle drop to 20 px? If so, it is one class in `variants.ts`.
- **Container query.** `@container` and `@max-[1200px]:` are built into Tailwind 4 (installed: ^4.3.5), so no new dependency.
