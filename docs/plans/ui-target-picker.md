# Plan: ui-target-picker

## Goal

When an attack needs a target, the stage splits along a gold diagonal: "Nina ataca" and the big attack card on the brown left, "Quem?" and the other players on the dark right, each with their cards and score. Players who are out are dimmed but still listed. On the single screen each pickable player is a button with a number key; on the TV the list is only for viewing. The admin gets a row of player tiles to click. The same view serves a Deflect's "where does the attack go".

## Scope

- [cards.md](../scope/cards.md) (Hidden defenses, Choosing a target): "a split view like the countdown screen below, with the attack card on the left and the players on the right, each with their cards and score. Players who are out of the round are dimmed, but can still be picked unless the card's limit says otherwise. On the TV the list is only for viewing, and the host picks the target in the admin panel." Chaining: a Deflect sends the attack "to a player you choose, other than the attacker".
- [screens.md](../scope/screens.md) (Choosing a target).
- Owner decision 20: out players can be targeted, except by Toll.
- Design `tv-attack` ("Escolhendo o alvo", top frame), `single-screen` ("Escolhendo o alvo de um ataque", with number keys), `host-panel` ("Escolhendo o alvo de um ataque" and "Desvio: para quem vai o ataque").
- AGENTS.md: the TV never shows a face-down defense.

## Files owned

From the roadmap: `src/components/TargetPicker/`. The task creates:

- `src/components/TargetPicker/TargetPicker.tsx`
- `src/components/TargetPicker/variants.ts`
- `src/components/TargetPicker/TargetPicker.stories.tsx`
- `src/i18n/pt-BR/ui-target-picker.ts`

## Not included

- **No target rules.** Who can be picked is `HostView.targets` (engine-public-view runs each card's `canTarget`). The caller passes it as `pickable`; the component only draws it.
- **No keyboard handling.** The number keys are drawn here; `wire-card-target` listens for them with `useShortcuts` (key `n` picks `pickable[n − 1]`).
- **No stealing a card.** Card Steal picks a card from the target's hand after the defense step (`choosingSteal`). That is not a list of players, and this component has no card picking (reported as a roadmap gap for `wire-card-steal`).
- **No admin header.** The ring and "Bloqueio em quem?" above the admin tiles belong to the admin moment (`wire-card-target`), like every admin moment header.

## Props

```ts
export interface TargetPickerProps {
  /** The card being aimed: the attack, or Deflect when `redirect`. */
  card: CardId;
  /** Who chooses: the attacker, or the defender who deflects. Left out of the list. */
  chooser: PlayerId;
  /** Deflect: "Davi desvia" instead of "Nina ataca". */
  redirect?: boolean;
  /** PublicView.players, in turn order. */
  players: PublicPlayer[];
  nextPlayer: PlayerId | null;
  /** HostView.targets. Absent on the TV: nothing is clickable. */
  pickable?: PlayerId[];
  onPick?: (player: PlayerId) => void;
  /** The design's Cancelar; the wire task dispatches undo. Absent on the TV: no button. */
  onCancel?: () => void;
  layout?: "stage" | "admin";
  /** Stage only: the bottom strip. */
  tiles?: (string | null)[];
  prizePosition?: number | null;
  turnTimer?: PublicTimer | null;
  now?: number;
}
```

The curse and block marks read `player.cursed` and `player.blocked` from `PublicPlayer` (added by `engine-choice-types`).

A row is **pickable** when `onPick` is given and its id is in `pickable`, **unavailable** when `onPick` is given and it isn't, and **view only** when there is no `onPick` (the TV).

## Steps

Each step is one commit and leaves all four checks passing.

### 1. Player rows

`variants.ts`, `row = tv({ slots, variants: { dim, pickable } })`, values from `tv-attack.html`:

- Row: `h-[133px] px-7 rounded-[18px] border-3 border-brass-420 bg-linear-to-b from-iron-745 to-iron-840 shadow-card-soft flex items-center gap-[26px]`.
- Name `font-title font-medium text-[54px]/[60px] text-white whitespace-nowrap truncate`, the curse mark (`CardArt card="curse"`, 44 px, white, `role="img"` labelled "Maldição") and block mark (`CardArt card="block"`, `text-wrong-255`, "Bloqueio") before it, the labels being the card names from `i18n-cards`, then the label in `font-ui text-[30px]`: "Próximo" in `text-gold-260` for `nextPlayer`, "Fora da rodada" for an out player, "Não pode ser alvo" for an unavailable one, in `text-iron-440`.
- On the right, `ml-auto flex items-center gap-[30px]`: the hand well (as in the player panels: `h-24 px-1.5 rounded-xl border border-ink bg-iron-910 shadow-well`, three `Card size="mini"` or empty 45×76 slots), then the score `font-ui font-bold text-[80px] leading-none text-white w-[110px] text-right`.
- `dim` (out or unavailable): `border-iron-800 bg-ink/50`, text `text-iron-440`, cards `disabled`, as Rui's row.
- Pickable: the row is a `<button type="button">` with `aria-label` "Atacar Bia" (or "Mandar para Bia" when `redirect`), a number chip before the name (`font-ui` in a 44 px `rounded-md border-2 border-brass-420` box, as `single-screen`), and a gold `focus-visible` ring. Chip `n` is the player's index in `pickable` plus 1. Unavailable rows get `aria-disabled="true"`, no chip and no button. An out player who is pickable is dimmed and still a button with a chip.

Check: `pnpm typecheck && pnpm lint` pass.

### 2. Stage layout

`layout: "stage"` fills the Stage's `overlay` slot (1920×1080), values from the top frame of `tv-attack.html`:

- Left: `absolute` 1920×784 with `bg-linear-[100deg] from-rust-910 via-rust-740 via-62% to-rust-555` and `[clip-path:polygon(0_0,1040px_0,880px_784px,0_784px)]`. Right: `bg-linear-[260deg] from-iron-905 via-iron-770 via-62% to-iron-540`, `[clip-path:polygon(1040px_0,1920px_0,1920px_784px,880px_784px)]`. The line: an SVG path `M1040 -20L880 804` stroked `stroke-ink` 26 then `stroke-gold-260` 8.
- Header: at 70,28, the chooser's name `font-ui font-bold text-[112px]/[124px] text-white text-shadow-title` and "ataca" (or "desvia") `text-[50px] text-wrong-255`. "Quem?" at right 70, `text-[76px] text-gold-260 text-shadow-title`.
- Card: at 348,176, a 372×504 box `rotate-[-4deg] rounded-[44px] shadow-glow-attack` holding `<Card card={{ faceDown: false, card, roundsLeft: null }} className="[zoom:2]" />`; under it at 250,706, 568 wide, the card's `short` text `font-ui font-bold text-[40px]/[52px] text-cream-95 text-center`.
- Rows: from `left-[1070px] right-[70px] top-[176px]`, 133 px tall every 149 px. More than four rows shrink as one block with `zoom = Math.min(1, 580 / (149 × count − 16))`, so 7 rows (eight players) fit above the strip at about 0.57.
- Bottom strip: `absolute inset-x-0 top-[784px] h-[296px] border-t-8 border-iron-605 bg-linear-to-b from-iron-805 to-iron-895`. On the left, the turn time: `{seconds}` in bold `text-gold-260` and "segundos", or a pause sign, the seconds and "vez em pausa" when `turnTimer.endsAt === null` (seconds from `timeLeft` in `src/engine/timer.ts`). In the middle at 535,826, 855 wide, `opacity-80`: `<WordBoard look="stage" tiles prizePosition maxWidth={855} />`.
- Cancelar: when `onCancel` is given, a button "Cancelar" where the `single-screen` frame draws it (read its place and look from the HTML), calling `onCancel`. On the TV there is no `onCancel`, so no button.

Check: `pnpm typecheck && pnpm lint` pass.

### 3. Admin layout

`layout: "admin"`, values from the "Escolhendo o alvo" and "Desvio" frames of `host-panel.html` (read the HTML; the jpg is only a guide):

- The card at hand size, small, with "Carta de Nina" (or "Defesa de Davi" when `redirect`) under it.
- One tall tile per listed player: name, the score large, the label under it ("Maldição", "Bloqueio", "Próximo a jogar", "Está fora", "Não pode ser alvo"), and the number chip at the bottom. Pickable tiles are buttons, others are dimmed with `aria-disabled`. No mini hand, as the design draws it.
- Cancelar, as the design's admin frames draw it, when `onCancel` is given.

Check: `pnpm typecheck && pnpm lint` pass.

### 4. Stories

`TargetPicker.stories.tsx`, title `Components/TargetPicker`. Stage stories render in the `Stage` component's `overlay` slot at 1920×1080. Players taken from `publicView(makeState({ players: [makePlayer(…), …], … })).players` (`src/engine/view.ts`, `src/fixtures`), not hand-written `PublicPlayer` literals; cursed and blocked players come from the state's effects. `onPick` and `onCancel` are Storybook actions.

Check: `pnpm storybook` next to the design. All four commands pass: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Stories

- `TvViewOnly`: the `tv-attack` frame: Nina plays Block on Bia, Leo (cursed), Davi (next, a face-down defense and a rare card), Rui (out, dimmed). No `onPick`: no chips, no buttons.
- `SingleScreen`: the same with `onPick`, `onCancel` and every player pickable: chips 1 to 4, Rui dimmed but clickable, Cancelar shown.
- `Unavailable`: Block with Davi already blocked, left out of `pickable`: dimmed, "Não pode ser alvo", no chip, and the chips renumber (Bia 1, Leo 2, Rui 3).
- `TollOutPlayer`: Toll, with Rui out and not pickable.
- `Redirect`: Davi deflects Block; Nina (the attacker) unavailable, Davi left out, "Davi desvia".
- `EightPlayers`: seven rows shrunk to fit, with long names.
- `TwoPlayers`: one row.
- `TimerPaused`: the strip with the turn time paused.
- `LongPhrase`: the strip with "cada macaco no seu galho".
- `Admin`, `AdminRedirect`, `AdminEightPlayers`: the admin layout.

## Visual checks

- `TvViewOnly` next to the top frame of `docs/design/screens/tv-attack.html`: the diagonal, the tilted card, row sizes, Rui's dimmed row, the strip.
- `SingleScreen` next to "Escolhendo o alvo de um ataque" in `single-screen.html`.
- `Admin` next to the matching frame in `host-panel.html`.
- No face-down defense id in the DOM of `TvViewOnly` (inspect it).

## Risks and questions

- **The card's text under it.** The design writes "Perde a próxima vez" for Block; the component shows Block's `short` text from `i18n-cards.ts` ("O alvo perde a próxima vez."), so the screens never drift from the card list.
- **Same strip as the countdown.** `ui-attack-countdown` draws the same bottom strip. Each task draws its own few lines; a later cleanup can share them.
- **`cursed` and `blocked` on `PublicPlayer`.** They come from `engine-choice-types`, so this task starts after it merges (the roadmap row should list it).
- **TV shows no "unavailable".** The TV has only `PublicView`, with no `targets`, so it lists everyone the same way. It is view-only, so nothing can be picked wrongly.

## Decisions for the owner

- Assumed: an out player's row shows their cards, dimmed. Why: cards.md lists "each with their cards and score"; the design's out row has no cards.
- Assumed: a player the card refuses stays in the list, dimmed with "Não pode ser alvo" and no number. Why: the roadmap asks for unavailable players shown but not clickable, and the design has no such state.
- Assumed: number keys count only the pickable players, in turn order. Why: `single-screen` numbers the pickable rows 1, 2, 3 and leaves the out row without a number.
- Assumed: more than four rows shrink as one block instead of scrolling. Why: the TV can't scroll and the design fits four rows above the strip.
- Assumed: Cancelar only calls `onCancel`; the wire task dispatches undo. Why: the design draws it, the engine has no action to take a played card back, and undo (storage-undo) returns the game to before the play.
- Assumed: the admin layout and the Deflect wording are part of this task. Why: `wire-card-target` and `wire-reaction` both use this component, and `host-panel` draws both.
