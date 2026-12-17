# Plan: ui-admin-header

## Goal

The host's panel gets its top bar: the game's name, the round, what the game is played to, whether the TV tab is connected (green or red dot), a button that opens the TV window and the Partida button for the game menu. `screen-admin` places it.

## Scope

- [screens.md](../scope/screens.md) (Admin panel): "TV connection status and a button to open the TV window." (Admin layout): "Rare actions, such as removing a player or ending the game, are in a separate menu."
- [technical.md](../scope/technical.md) (TV presence): the TV tab writes a heartbeat so the admin can show whether it is connected (`useTvConnected()` and `openTvWindow()` in `src/tv/presence.ts`).
- Design `host-panel`: the 56 px bar at the top of every frame. Design `lobby`: "TV não conectada" with its red dot, the only drawing of the disconnected state.

## Files owned

From the roadmap: `src/components/AdminHeader/`. The task creates:

- `src/components/AdminHeader/AdminHeader.tsx`
- `src/components/AdminHeader/variants.ts`
- `src/components/AdminHeader/AdminHeader.stories.tsx`

It also needs `src/i18n/pt-BR/ui-admin-header.ts` (its own translation file, per the roadmap's translations rule).

## Not included

- **No hooks.** The component doesn't call `useTvConnected()` or `openTvWindow()`. `screen-admin` passes `tvConnected` and `onOpenTv`, so the stories can show both states.
- **No menu.** The Partida menu is `ui-game-menu`, opened by `wire-game-menu`. This bar only calls `onOpenMenu`.
- **No Undo.** The design puts "Desfazer" at the bottom of the players column, not here (`wire-undo`).

## Steps

Each step is one commit.

### 1. The component

```ts
export interface AdminHeaderProps {
  roundNumber: number;
  /** `Settings.gameEnd`. */
  gameEnd: GameEndMode;
  tvConnected: boolean;
  onOpenTv: () => void;
  onOpenMenu: () => void;
}
```

From `host-panel.html`:

- Bar: `h-14 px-6 flex items-center justify-between bg-iron-895 border-b-2 border-iron-750`, `<header>`.
- Left (`gap-[22px]`): the name (`font-title` 500, 24 px, `cream-130`); then 18 px `brass-305` texts, by `gameEnd.kind`:
  - `points`: "Rodada 3" and "Meta: 50 pontos" (the design).
  - `rounds`: "Rodada 3 de 10".
  - `endless`: "Rodada 3".
- Right (`gap-3.5`):
  - Status (`gap-[9px]`), `role="status"` so a change is announced: a 12 px round dot and 18 px text. Connected: `bg-correct-405`, "TV conectada", `cream-300`. Not connected: `bg-wrong-375`, "TV não conectada", `wrong-245` (the lobby's colors).
  - "Abrir TV": `h-10 px-3.5 gap-2.5 rounded-[10px] border-2 border-iron-570 bg-linear-to-b from-iron-740 to-iron-840 shadow-drop-3`, 18 px bold `cream-100`, with the design's 20 px external-link icon.
  - "Partida": same size, `border-iron-685 bg-transparent text-cream-300`, with the design's 20 px three-bar icon.
  - Both are `type="button"` and show the same look whether or not the TV is connected: opening it again focuses the TV window.

`variants.ts` holds one `tv()` with slots `root`, `title`, `meta`, `status`, `dot`, `button` and variants `connected` (dot and text colors) and `button: primary | ghost`.

`src/i18n/pt-BR/ui-admin-header.ts`: `{ name: "Palavra Oculta", round: "Rodada {round}", roundOf: "Rodada {round} de {total}", target: "Meta: {target} pontos", tvOn: "TV conectada", tvOff: "TV não conectada", openTv: "Abrir TV", menu: "Partida" }`.

Check: `pnpm typecheck && pnpm lint` pass.

### 2. Stories

`src/components/AdminHeader/AdminHeader.stories.tsx`, title `Components/AdminHeader`, in a 1440 px wide box (the design's panel width). `onOpenTv` and `onOpenMenu` are Storybook `fn()`s.

Check: `pnpm storybook`, compared with the top bar of `host-panel.html`. All four commands pass.

## Stories

- `Connected`: round 3, points to 50, TV connected (the design).
- `NotConnected`: the same with the red dot and "TV não conectada".
- `Rounds`: round 3 of 10.
- `Endless`: round 12.
- `Narrow`: `NotConnected` in a 1024 px box, to see the bar still fits on a small notebook.

AGENTS hard states: none apply (no players, hands or word in the bar).

## Visual checks

- `Connected` next to the design's bar: heights, the two button looks, the dot.
- `NotConnected` next to the lobby's "TV não conectada".
- Both buttons log their callback in the Actions panel.

## Risks and questions

- **Same text as `ui-round-info`.** That task shows the round and target on the TV too. Each task owns its own translation file, so the strings may live twice; if the two plans word the rounds mode differently, the owner's answer below settles both.

## Decisions for the owner

- Assumed: with the rounds mode the bar says "Rodada 3 de 10", and with endless just "Rodada 3". Why: the design only draws the points mode ("Rodada 3", "Meta: 50 pontos"), and the host needs to see how far the game has to go. (confirmed by product-manager)
- Assumed: the disconnected state uses the lobby's red dot and "TV não conectada". Why: `host-panel` only draws "TV conectada", and the lobby is the design's one drawing of the other state. (confirmed by product-manager)
- Assumed: "Abrir TV" looks the same whether or not the TV is connected. Why: the design shows it next to "TV conectada", and pressing it again brings the TV window forward (`openTvWindow` reuses its name). (confirmed by product-manager)
