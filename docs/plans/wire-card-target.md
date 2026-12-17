# Plan: wire-card-target

## Goal

When a player plays Block, Curse or Toll, the host picks who it hits. On the single screen the stage splits into the target picker: the host clicks a player or presses their number, or presses Cancelar. In the admin the center shows "Bloqueio em quem?" with the player tiles. The TV shows the same split view as the single screen, with nothing to click. Picking dispatches `chooseTarget`, and the game goes on: to the defense countdown, or straight back to the turn with the effect in place.

## Scope

- [cards.md](../scope/cards.md), Hidden defense cards, "Choosing a target". The exact words matter here: "Players who are out of the round are dimmed, but can still be picked unless the card's limit says otherwise. On the TV the list is only for viewing, and the host picks the target in the admin panel."
- [screens.md](../scope/screens.md): Admin layout (the center shows only the actions that are valid then), Single-screen layout, Choosing a target.
- Owner decisions 20 (out players can be targeted, except by Toll), 41 (the turn timer keeps running while the target is picked) and 18 (undo).
- Design: `tv-attack` (top frame), `single-screen` ("Escolhendo o alvo de um ataque": the control line reads "Clique no jogador ou digite o número"), `host-panel` ("Escolhendo o alvo de um ataque": the turn ring, "Bloqueio em quem?", "O alvo perde a próxima vez", Cancelar Esc).
- AGENTS.md: the TV never shows which defense a face-down card is.
- [ui-target-picker.md](ui-target-picker.md): the number keys and the admin header were left for this task. Cancelar calls `onCancel`, and this task dispatches `undo`.

## Files owned

From the roadmap (`{3}/target.tsx`):

- `src/screens/single/moments/target.tsx`
- `src/screens/admin/moments/target.tsx`
- `src/screens/tv/moments/target.tsx`

The general rules add their stories (`target.stories.tsx` next to each one) and `src/i18n/pt-BR/wire-card-target.ts`.

## Not included

- **No Jogar for target cards in the admin.** That is a separate roadmap row (owner decision). Until it merges, nothing in a real game reaches this moment, so **the admin and the single screen are both checked from sample states only**.
- **No defense countdown or Deflect target.** After a pick on a player holding a defense, the phase becomes `reaction`, and `wire-reaction` (wave 7) draws it. `choosingRedirectTarget` is also `wire-reaction`'s, even though it uses the same `TargetPicker`.
- **No way to play the card on the single screen.** Cartas and its panel are `wire-card-play` (wave 7).
- **No card picking for Card Steal.** Card Steal also has `needs: "target"`, so it goes through this moment with no extra code. Choosing the card afterwards (`choosingSteal`) is `wire-card-steal`'s.
- **No Pressure.** It has `needs: "nothing"` and goes to the next player on its own.
- **No card details from the picker.** `TargetPicker` draws the attack card with no click. The attack card's details are `wire-card-details`'s (from the countdown).
- **No Desfazer label.** The design's "Desfazer letra N" in the control line is `wire-undo`'s.
- **No pause button.** The design's frames for this moment have none. The Partida menu still opens on the single screen.
- **No engine change.** `chooseTarget`, `HostView.targets` and the cards' `canTarget` already exist.

## Steps

Each step is one commit and leaves `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run` passing.

Every moment that uses hooks is split like `S/single/moments/afterMiss.tsx` and `turn.tsx`. The default export checks the phase (and card details, in the admin) and returns `null` or the inner component. All the hooks (`useShortcuts`, `useNow`) live in the inner component, so none is called after an early return.

### 1. TV

`src/screens/tv/moments/target.tsx`, default export `Target: Moment<PublicView>`. It has no hooks, so it needs no split:

- Returns `null` unless `view.phase.kind === "choosingTarget"`.
- `<TargetPicker layout="stage" card={phase.play.card} chooser={phase.play.player} players={view.players} nextPlayer={view.nextPlayer} tiles={view.tiles} prizePosition={view.prizePosition} />`, with no `pickable`, `onPick`, `onCancel` or `turnTimer`, as the screen-tv plan asks. Every row is view only.

`target.stories.tsx` (title `Screens/TV/Target`) renders `TvScreen` with a `choosingTarget` state built from `makeState`/`makePlayer`. A play function checks that there are no buttons named "Atacar …" and that no face-down defense id is in the DOM.

Check: the story beside the top frame of `docs/design/screens/tv-attack.html`.

### 2. Single screen

`src/screens/single/moments/target.tsx`:

- **Default export** `Target: Moment`: returns `null` unless `view.phase.kind === "choosingTarget"`, then renders `<TargetMoment {...props} play={view.phase.play} />`.
- **`TargetMoment`** (all hooks here):
  - `covered = isCovered(view)` (`../covered`). `pick = (target) => dispatch({ type: "chooseTarget", target })`. `cancel = () => dispatch({ type: "undo" })`.
  - `canCancel = view.lastActionType === "playCard"`, so Cancelar never undoes something else, such as a mode switch made from the menu while picking. `useGame` keeps `lastAction` across `noHistory` actions (`setPause`, card details), so opening the menu doesn't hide Cancelar.
  - `useShortcuts(covered ? {} : shortcuts, { capture: true })`: key `String(n)` picks `view.targets[n − 1]` for n = 1 to `view.targets.length`, and `Escape` cancels when `canCancel`. These are the numbers `TargetPicker` draws (pickable rows in turn order).
  - `now = useNow()`.
  - Renders `<SingleStage view inert={covered} overlay={<TargetPicker layout="stage" … pickable={view.targets} onPick={pick} onCancel={canCancel ? cancel : undefined} turnTimer={view.turnTimer} now={now} />} controls={<HostControls status={{ text: t("wire-card-target.hint") }} actions={[]} onMenu={…setPause menu…} />} />`. Cancelar sits in the picker's band (ui-target-picker put it there on purpose), so the control line shows only the hint.

`src/i18n/pt-BR/wire-card-target.ts`: `hint: "Clique no jogador ou digite o número"`.

`target.stories.tsx` (`Screens/Single/Target`) renders the full `SingleScreen` from a sample state held in `useState`. `dispatch` reduces with `now: Date.now()` and `seed: Math.random()`, and also goes to a `fn()` spy so `undo` can be seen (reduce ignores it). Its play functions are listed under Stories.

Check: the story beside "Escolhendo o alvo de um ataque" in `single-screen.html`. Block, Curse and Toll each pick a target with a click and with a number key.

### 3. Admin

`src/screens/admin/moments/target.tsx`:

- **Default export** `Target: Moment`: returns `null` unless `phase.kind === "choosingTarget"` and `view.cardDetails === null`. With card details open, the details center takes over, as `turn.tsx` does. Otherwise it renders the inner `TargetMoment` with `play`.
- **`TargetMoment`** (all hooks here): the same `pick`, `cancel`, `canCancel` and number/Escape shortcuts as step 2 (`{ capture: true }`), and `useNow()`. They are a few lines, so they are written twice rather than shared through a file nobody owns.
- `<AdminCenter>` holding a `relative` box with `<TargetPicker layout="admin" card chooser players nextPlayer pickable={view.targets} onPick={pick} onCancel={canCancel ? cancel : undefined} />` and, over its top left, the header from the `host-panel` frame: `CountdownRing` (`size="xs"`) on `view.turnTimer` when there is one, the title `t("wire-card-target.title", { card: t(`i18n-cards.${card}.name`) })` ("Bloqueio em quem?"), and the card's `short` text under it. It uses the `head`, `title` and `subtitle` slots of `choice` from `C/AdminChoice/variants`, so it matches the other admin centers, and leaves room on the right for the picker's Cancelar.

`wire-card-target.ts` adds `title: "{card} em quem?"`. See question 1 for Card Steal.

`target.stories.tsx` (`Screens/Admin/Target`) renders the full `AdminScreen` from a sample state, the same way as step 2. Play functions check the "Done when":

- Block, Curse and Toll each: click a target with no defense → `data-phase` is `turn`, and the target's row shows the block or curse mark (Toll shows no mark).
- A target holding a face-down defense → `data-phase` is `reaction`.

Check: the story beside "Escolhendo o alvo de um ataque" in `host-panel.html`.

## State

None. The moments read `phase.play`, `HostView.targets`, `turnTimer` and `lastActionType`, and dispatch the existing `chooseTarget` and `undo`.

## Tests

No engine change, so no new Vitest tests. `chooseTarget.test.ts`, `chooseTarget.edge.test.ts` and the Block, Curse and Toll tests already cover the rules. The stories' play functions check the wiring.

## Stories

All of them start from sample states. The single and admin stories share one cast, in turn order: **Nina** (current, plays the card), **Davi** (next by `peekNextPlayer`, holding a face-down defense), **Leo** (cursed), **Bia**, **Rui** (out of the round). With Nina left out, the pickable keys are Davi 1, Leo 2, Bia 3, Rui 4.

Single (`Screens/Single/Target`):

- `Block`: a play function picks Bia with key `3`. The phase goes back to `turn` and Bia is blocked.
- `BlockUnavailable`: Davi is already blocked, so his row is dimmed with "Não pode ser alvo" and the keys skip him (Leo 1, Bia 2, Rui 3).
- `CurseOnOutPlayer`: Rui is out and still pickable. Picking him puts the curse on him.
- `TollOutPlayer`: Rui can't be picked. A Toll on Bia returns to the turn.
- `TollNobodyPickable`: every player but Nina is out, so no row is pickable and no number key works. Cancelar is shown and is the only way out. Toll's `canPlay` stops this in a real game, so it is a guard state built by hand.
- `IntoCountdown`: picking Davi, who holds a defense, gives `reaction`.
- `Cancel`: Escape and the Cancelar button each call `dispatch({ type: "undo" })`.
- `NoCancelAfterOtherAction`: `lastActionType` isn't `playCard`, so there is no Cancelar and Escape does nothing.
- `MenuOpen`: the menu pause is on. The stage is inert and number keys do nothing.
- `EightPlayers`: seven shrunken rows on the real screen.

Admin (`Screens/Admin/Target`): `Block`, `BlockUnavailable`, `CurseOnOutPlayer`, `TollOutPlayer`, `TollNobodyPickable`, `IntoCountdown`, `Cancel` and `CardDetailsOpen` (the target center doesn't show while card details are open).

TV (`Screens/TV/Target`): `ViewOnly` (the same cast: Davi's face-down defense, Rui out) and `TollOutPlayer` (no "Não pode ser alvo" on the TV, which only has `PublicView`).

## Roadmap notes (for main)

- The `wire-card-target` "Done when" should say the admin is checked from sample states, like the single screen. Admin Jogar for choice cards is the new separate row.

## Risks and questions

1. **Admin title for other cards (owner).** The design writes only "Bloqueio em quem?". The plan uses "{card} em quem?": "Maldição em quem?", "Pedágio em quem?". For Card Steal, "Roubo de carta em quem?" reads badly. Proposed: a per-card override for Card Steal, `titleSteal: "Roubar carta de quem?"`, used when `card === "card-steal"`. The owner should approve the wording.
2. **Cancelar is undo (owner).** Kept as written, as the ui-target-picker plan assumed: it restores the state from before `playCard`, and the card goes back to the hand. Two side effects for the owner to accept, or to pick another option:
   - The turn timer comes back with the time it had then, so the seconds spent picking are given back (decision 18).
   - During the pick, `wire-undo`'s Desfazer would read "Desfazer Bloqueio". The design frames show Desfazer naming the letter called before the card ("Desfazer letra N").
3. **Moments call `useShortcuts` themselves.** `useAdminShortcuts` belongs to wire-admin-shortcuts and only handles the turn. This moment's keys use `{ capture: true }`, as `afterMiss.tsx` does, so they win if a screen-level key ever overlaps.
