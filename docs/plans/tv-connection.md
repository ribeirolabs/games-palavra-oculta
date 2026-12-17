# Plan: tv-connection

## Goal

The host can open the TV window with one call, and the lobby and admin panel can tell whether a TV tab is open. The TV tab says it is alive without ever writing the game record. Nobody sees it yet: `screen-tv`, `screen-lobby` and `screen-admin` wire it in wave 5.

## Scope

- [technical.md](../scope/technical.md): "TV presence: the TV tab writes a heartbeat, so the admin can show whether it is connected." "Same browser: both tabs must run in the same browser profile."
- [screens.md](../scope/screens.md): "Admin panel: … TV connection status and a button to open the TV window."
- [Roadmap](roadmap.md), "Timers and pauses": "The TV tab never writes the game record."

## Files owned

`src/tv/` (roadmap). That is `src/tv/presence.ts` and `src/tv/presence.stories.tsx`.

## Not included

- No status label or Abrir TV button. `ui-admin-header` draws them ("TV conectada"), and `ui-lobby-settings` shows the not-connected state.
- No calls from screens: `screen-tv` calls the heartbeat, and `screen-lobby` and `screen-admin` read it and call `openTvWindow`.
- No placing the window on the external display or making it fullscreen. The host drags it to the TV and presses F11. Placing it from code needs the Window Management permission, which is out of scope.
- No engine or `GameState` field. TV presence is a fact about this browser, not about the game, and the TV tab must not write the record.
- No translations: nothing here shows game text.

## Steps

### 1. Heartbeat, reader and opener

`src/tv/presence.ts`, with three constants at the top:

- `KEY = 'palavra-oculta:tv-heartbeat'`
- `BEAT_MS = 1000`
- `STALE_MS = 4000`

The mechanism is localStorage, not BroadcastChannel. One key holds the last beat time, so a reader that opens or reloads knows the answer on its first read, without waiting for a message.

- `export function useTvHeartbeat(): void`: for the TV tab.
  - On mount, it writes `String(Date.now())` to `KEY`, then again every `BEAT_MS`.
  - On `pagehide` and on unmount, it removes `KEY`, so closing the TV shows disconnected at once.
  - React StrictMode's double mount removes and then rewrites the key, which is harmless.
- `export function useTvConnected(): boolean`: for the lobby and admin.
  - Uses `useSyncExternalStore`.
    - `subscribe` sets a `BEAT_MS` interval and listens to the `storage` event, which fires in other tabs when `KEY` changes.
    - `getSnapshot` returns `Date.now() - Number(localStorage.getItem(KEY) ?? 0) < STALE_MS`, a boolean, so React re-renders only when it flips.
  - The result: connected as soon as the TV writes, and disconnected at once when the TV tab closes. If it is killed without `pagehide`, disconnected within `STALE_MS` plus one second.
- `export function openTvWindow(): void`: opens `location.pathname + '?view=tv'` with `window.open` and the window name `'palavra-oculta-tv'`. The named target makes a second click focus the same window instead of opening another. It must be called from a click, so the popup blocker allows it.
- Check: `pnpm typecheck && pnpm lint`.

### 2. The story

`src/tv/presence.stories.tsx`, under the title `TV/Presence`:

- **Tv tab:** calls `useTvHeartbeat()` and shows the last beat time read back from localStorage, updated every second.
- **Status:** calls `useTvConnected()` and shows "connected" or "disconnected" as text. No Tailwind default palette (theme-tokens removes it): any color is an inline style. These are developer labels in a story, not game text.
- Check, by hand: open the Status story in one browser tab. It shows disconnected. Open the Tv tab story in a second tab, and Status shows connected within a second. Close the second tab, and Status shows disconnected at once. Run all four commands.

## Tests

None in Vitest: it only runs `src/engine/**/*.test.ts`, and this is browser code. The story is the check, as the roadmap's "Done when" says.

## Stories

- Tv tab (writing the heartbeat)
- Status (connected and disconnected, depending on whether the Tv tab story is open in another tab)

## Risks and questions

- **Background tabs are throttled.** Browsers slow timers in hidden tabs, and Chrome drops them to once a minute after five minutes hidden. The TV is meant to be its own window on the external display, which stays visible, so the 1-second beat holds. If the host opens the TV as a hidden tab in the same window, the status will flicker to disconnected. That matches what the host sees: the TV isn't showing.
- **`openTvWindow` can't be checked in Storybook**, because there `location.pathname` is Storybook's `iframe.html`. Its check is `screen-admin`'s Abrir TV in `pnpm dev`. It is one line. Using `location.pathname` keeps the GitHub Pages base path (`/games-palavra-oculta/`).
- **Shared origin on GitHub Pages.** Every `ribeirolabs.github.io` site shares one localStorage, so the key keeps its `palavra-oculta:` prefix.
- **Two TV windows.** If both are open and one closes, it removes `KEY`, and the status shows disconnected until the other's next beat, within a second.
- **Same browser profile only,** as technical.md already says. A TV tab in another profile or browser shows disconnected.
