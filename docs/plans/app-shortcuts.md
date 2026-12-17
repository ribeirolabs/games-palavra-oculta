# Plan: app-shortcuts

## Goal

The host can drive the game from the keyboard: a screen or moment says which keys it handles, and typing in a text field never triggers a game shortcut. Nobody notices it yet. `screen-single` and `wire-admin-shortcuts` are the first to use it.

## Scope

- [screens.md](../scope/screens.md): "Admin keyboard: letters can be typed, and the main actions have shortcuts." "Single-screen layout: … the host clicks or types a letter to call it."
- Design `host-panel` and `single-screen` show the keys the hook must express: letters, `1` to `9`, `Espaço`, `Enter`, `Esc`, `Ctrl Z`, `Shift →`, `Shift + Enter` and `Shift + ⌫`.

## Files owned

`src/hooks/useShortcuts.ts`, and its story `src/hooks/useShortcuts.stories.tsx` (roadmap, "Tests and stories").

## Not included

- No actual shortcut: which key does what belongs to `screen-single`, `wire-admin-shortcuts` and the moments.
- No shortcut labels on buttons. `ui-host-controls` and `ui-admin-turn-controls` draw them.
- No `Ctrl`/`Cmd` merging. The hook matches exactly the combo it is given. A caller that wants `Cmd Z` on a Mac lists both `Ctrl+Z` and `Meta+Z`.
- No accent folding of typed letters. The caller maps keys to `Letter`.

## Steps

### 1. The hook

`src/hooks/useShortcuts.ts`:

- `export type Shortcuts = Partial<Record<string, (event: KeyboardEvent) => void>>`
- `export function useShortcuts(shortcuts: Shortcuts, options?: { capture?: boolean }): void`
- It listens to `keydown` on `window`, in the capture phase when `capture` is set, and builds the combo name from the event:
  - Modifiers in a fixed order: `Ctrl+`, `Alt+`, `Shift+`, `Meta+`.
  - Then the key: a single character is uppercased (`a` → `A`), `' '` becomes `Space`, and any other key keeps its `event.key` name (`Enter`, `Escape`, `ArrowRight`, `Backspace`).
  - The design's keys are written `A`, `1`, `Space`, `Enter`, `Escape`, `Ctrl+Z`, `Shift+ArrowRight`, `Shift+Enter` and `Shift+Backspace`.
- It ignores the event when:
  - the target is an `input`, `textarea` or `select`, or is content-editable
  - `event.repeat` is set, so holding a key doesn't pass the turn twice
  - `event.isComposing` is set (a dead key such as ´ or ~ in progress)
  - `event.defaultPrevented` is set, because another `useShortcuts` already handled it
- When a combo matches, it calls `event.preventDefault()` and then the handler. That stops Space from scrolling and stops a focused button from also clicking.
- Calls are always to the latest handlers through `useEffectEvent` (React 19.2+), so the listener is added once per mount and an inline object needs no `useMemo`. The listener calls the effect event from inside its own arrow function rather than passing it directly.
- Priority: a moment registers with `{ capture: true }` and its screen without. Window capture listeners run before window bubble listeners, whatever the mount order, so with the `defaultPrevented` check the moment's handler wins even when it mounts after the screen (an overlay opening mid-turn).
- Check: `pnpm typecheck && pnpm lint`.

### 2. The story

`src/hooks/useShortcuts.stories.tsx`, under the title `Hooks/useShortcuts`:

- A demo component registers `A`, `Space`, `Escape`, `Ctrl+Z`, `Shift+ArrowRight`, `Shift+Enter` and `Shift+Backspace`. It shows a list of the combos handled and a text input.
- Each story has a `play` function using `userEvent` and `expect` from `storybook/test`, which ships with the installed `storybook` package (no new dependency).
- Check: all four commands, and `pnpm storybook` shows the stories passing in the Interactions panel.

## Tests

None in Vitest: it only runs `src/engine/**/*.test.ts`, and this isn't engine code. The story `play` functions are the check.

## Stories

- **Handled:** pressing `a`, Space, Esc, `Ctrl+Z`, `Shift+→`, `Shift+Enter` and `Shift+Backspace` lists `A`, `Space`, `Escape`, `Ctrl+Z`, `Shift+ArrowRight`, `Shift+Enter` and `Shift+Backspace`, in that order.
- **Ignored inside an input:** typing `a b` and Esc in the focused input adds nothing to the list, and the input holds `a b`.
- **Unmapped and repeated keys:** `b` (not registered) adds nothing, and a held `a` (repeat) adds `A` once.
- **Nested:** a parent registers `Escape`. A "Mount child" button then mounts a child that registers `Escape` with `{ capture: true }`. Pressing Esc lists only the child's, though it mounted after the parent.

## Risks and questions

- **Shortcuts inside an input.** Every key is ignored while an input has focus, including Esc. If the single-screen word guess (`ui-word-guess-input`) uses a real `<input>` and wants Esc or `Shift+Enter` there, it handles them on the input itself. An option to let a key through can be added if that becomes awkward.
- **Keyboard layout.** Combos use `event.key`, so they follow the layout. On a Brazilian ABNT2 keyboard, `Ç` arrives as `Ç` (not a `Letter`), and `Shift+1` arrives as `Shift+!`. The design only uses plain digits, so this is noted, not handled.
- **Two capture listeners for one key** (two moments shown at once) run in mount order, so the first mounted wins. When one moment shows over another and both use a key, the one underneath must stop handling it while the overlay shows. The moment plans check this.
- **`Ctrl Z` on a Mac** is `Meta+Z` to most people. Which one Undo listens to is for `wire-undo` and `wire-admin-shortcuts`, not this hook.
