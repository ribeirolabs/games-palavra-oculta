# Plan: screen-startup

## Goal

Opening the game on the notebook shows the real title screen, filling the window. Pressing any key or the Jogar button opens the lobby.

## Scope

- [screens.md](../scope/screens.md), Startup screen: "The host starts with any key or the Jogar button."
- Design `startup`, notebook frame (drawn by `ui-startup`, `src/components/Startup/`).
- [AGENTS.md](../../AGENTS.md): the screen gets `dispatch` through props from `App.tsx`.

## Files owned

From the roadmap: `src/screens/startup/StartupScreen.tsx`. Under the "Tests and stories" rule, also `src/screens/startup/StartupScreen.stories.tsx`.

## Not included

- No TV startup: `screen-tv` shows `Startup` with `mode="tv"` during the lobby.
- No animation code: the opening animation is `anim-startup` (a dependency); this screen only renders its `StartupIntro`.
- No new text: `Startup` already has its translations (`ui-startup`). The `scaffold-app.startup` and `scaffold-app.play` keys stop being used here and stay in `scaffold-app.ts` (not owned).
- No change to `App.tsx`: it already shows this screen when there is no game record.

## Steps

### 1. The screen

`src/screens/startup/StartupScreen.tsx`, keeping `StartupScreenProps` (`{ dispatch: Dispatch }`):

- `const open = () => dispatch({ type: "openLobby" })`.
- Renders `<main className="h-dvh w-full"><StartupIntro mode="notebook" onPlay={open} /></main>`, with `StartupIntro` from `src/animations/anim-startup.tsx` (same props as `Startup`, which scales its frame to fit).
- Any key: one `useEffect` adds a `keydown` listener on `window` that calls `open`, except when:
  - `event.repeat`, or `event.ctrlKey`, `event.metaKey` or `event.altKey` is held, so browser shortcuts (reload, tab switching) still work;
  - the key is a modifier on its own (`Shift`, `Control`, `Alt`, `Meta`, `CapsLock`);
  - the key is `Tab`, so keyboard users can reach the button.
- `useShortcuts` (`src/hooks/useShortcuts.ts`) is not used: it matches named combos and has no "any key".
- A key on the focused Jogar button can send `openLobby` twice (keydown and click). The second finds the lobby already written, `reduce` returns it unchanged, and nothing is written.
- Check: `pnpm typecheck && pnpm lint`. In `pnpm dev` with no record (clear it from the `Storage/Game record` story or DevTools): the startup screen plays its intro and fills the window; pressing a letter shows the lobby placeholder; after clearing again, Jogar does the same; Cmd+R reloads without opening the lobby.

### 2. The story

`src/screens/startup/StartupScreen.stories.tsx`, title `Screens/Startup`, `layout: "fullscreen"`, story `Default` with `dispatch: fn()` from `storybook/test`.

- Check: in `pnpm storybook`, clicking Jogar and pressing a key each log `{ type: "openLobby" }` in the actions panel; Shift alone, Tab and Cmd+K log nothing. All four commands pass.

## Stories

- `Screens/Startup` → `Default`: the notebook startup screen, filling the story's window, with `dispatch` logged.

The AGENTS hard states don't apply: no players, cards or word.

## Risks and questions

- **The listener and the lobby.** The listener lives only while this screen is mounted, so a key in the lobby never reaches it.
- **A key mid-intro.** Opening the lobby unmounts `StartupIntro`, whose cleanup cancels its animations (see `anim-startup`), so the host never waits for the intro.

## Decisions for the owner

- Assumed: "any key" leaves out modifier keys alone, keys pressed with Ctrl, Cmd or Alt, key repeats and Tab. Why: so the browser's own shortcuts still work and the Jogar button can be reached with the keyboard.
