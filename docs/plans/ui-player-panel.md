# Plan: ui-player-panel

## Goal

Everyone sees each player's score as the biggest number in their panel, with their cards, how many wrong letters and word guesses they have left, and marks for a curse or a block. The current player's panel is larger and warmer, shows the points they made this round and holds the turn timer and the streak tray. A player who is out turns grey with dimmed cards. The admin gets a compact row per player with "Joga agora", "Próximo" or "Fora da rodada". Eight players still fit across the TV.

## Scope

- [technical.md](../scope/technical.md) (Timer on the TV): "a gold bar at the bottom of the current player's panel shrinks as time runs out. For the last 15 seconds it turns red and a round countdown appears below it."
- [screens.md](../scope/screens.md): both setups show "scores, hands, streaks, expiry counters". Card details: "Clicking any card opens a modal".
- [rules.md](../scope/rules.md) (Turns): the wrong-guess limit and the optional wrong-letter limit.
- [cards.md](../scope/cards.md): face-down defenses stay face down everywhere.
- Design `tv-round` and `single-screen` (TV panels: Bia, Leo cursed, Nina current, Davi blocked, Rui out), `host-panel` (the admin's left column).
- AGENTS.md: components get everything through props; the TV never shows a face-down defense.

## Files owned

From the roadmap: `src/components/PlayerPanel/`. The task creates:

- `src/components/PlayerPanel/PlayerPanel.tsx` (exports `PlayerPanel` and `PlayerRow`)
- `src/components/PlayerPanel/icons.tsx` (the wrong-letter and word-guess counter icons)
- `src/components/PlayerPanel/variants.ts`
- `src/components/PlayerPanel/PlayerPanel.stories.tsx`
- `src/i18n/pt-BR/ui-player-panel.ts` (the roadmap's translations rule)

## Not included

- **No rules.** The panel never decides who is cursed, blocked, current or next. `cursed` and `blocked` are booleans on `PublicPlayer` (added by `engine-choice-types`); the caller passes `role` from `PublicView.turn` and `nextPlayer`.
- **No streak tray.** The caller puts a `StreakTray` in the `streak` slot (`tv` size on the TV's current panel, `compact` in admin rows), or nothing when the shop is on (`streak: null`).
- **No current player's hand on the TV.** It is in the footer (`ui-stage-footer`), so the TV's current panel has no mini hand, as in `tv-round`.
- **No brass line above the row.** The Stage's `players` slot draws it (ui-stage plan).
- **No animation.** Scores counting up and cards flying in are `anim-letter` and `anim-earn-card`.
- **No admin column.** Scrolling or spacing the admin's list is `screen-admin`.

## Props

```ts
export interface PlayerPanelProps {
  player: PublicPlayer;
  layout: "tv" | "admin";
  /** From PublicView.turn and nextPlayer. */
  role?: "current" | "next";
  /** Settings.maxWrongLetters; null hides the wrong-letter counter. */
  maxWrongLetters: number | null;
  /** TV current panel only. */
  turnTimer?: PublicTimer | null;
  now?: number;
  /** A StreakTray, or nothing. */
  streak?: ReactNode;
  /** Admin only: replaces the role label in a moment, e.g. "Pulou", "Comprou, −2". */
  note?: string;
  /** When given, every card in the panel opens its details. */
  onCardClick?: (index: number) => void;
}
```

`out`, `cursed` and `blocked` come from `player.out`, `player.cursed` and `player.blocked`. Counters show what is left: `player.maxWrongGuesses - player.wrongGuesses` and `maxWrongLetters - player.wrongLetters`, never below 0. `player.hand` is `PublicCard[]`, so a face-down defense has no id to leak.

## Steps

Each step is one commit and leaves all four checks passing.

### 1. Other players' TV panel

- `icons.tsx`: the two counter icons, paths copied from `tv-round.html` (the "A" letter card, `viewBox="-3 -3 86 86"`, and the "ABC" speech bubble, `viewBox="-3.68 9 87.36 62"`), `fill-current`.
- `variants.ts`, `panel = tv({ slots, variants: { layout, current, out } })`, values from `tv-round.html`:
  - Frame: 320×188, `px-[15px] pt-2 border-b-6 border-ink shadow-panel texture-panel`.
  - Name: `font-title font-medium text-[38px]/12 text-cream-300 truncate`. Score: `font-ui font-bold text-[46px]/12 text-cream-110`.
  - Line under the name: 2 px `bg-brass-470`, `mt-1.5 mb-[9px]`.
  - Hand well: `h-24 px-1.5 rounded-xl border border-ink bg-iron-910 shadow-well flex items-center gap-1`, three slots: `Card size="mini"` or an empty 45×76 spacer.
  - Counters column: icon (44 px "A" in a 62 px box, 62×44 bubble) and number `font-ui font-bold text-[46px]/11 text-cream-145`, `aria-label` "Letras erradas restantes: 2 de 3" and "Chutes restantes: 2 de 2".
  - Marks before the name: `CardArt card="curse"` 36 px in `text-cream-300` (`role="img"`, labelled with the card name "Maldição"), `CardArt card="block"` 36 px in `text-wrong-255` ("Bloqueio"). Both can show. The names come from the cards' translations (`i18n-cards`), not new keys.
  - `out: true`: `bg-linear-to-b from-stone to-ink` instead of the texture, name, score and counters `text-iron-480`, the line `bg-iron-740`, the well `bg-ink shadow-well-out`, cards `disabled`.
- `PlayerPanel.tsx` renders `layout: "tv"` without `role: "current"`. `role: "next"` changes nothing on the TV (see Decisions).

Check: `pnpm typecheck && pnpm lint` pass, and a quick story shows Bia, Leo, Davi and Rui as in `tv-round`.

### 2. Current player's TV panel and the row

- `current: true` slots: 440×214, `px-[26px] pt-[18px] texture-wood shadow-float`, name `font-ui font-bold text-[50px]/[58px] text-cream-145`, curse mark 46 px, score `text-[60px]/[58px] font-bold`, then `+{roundPoints}` in `text-[40px]/[58px] text-gold-260` with `aria-label` "Pontos desta vez" when `roundPoints > 0`. Line 2 px `bg-brass-470 my-3.5`.
- Below: a 66 px `grid grid-cols-[1fr_auto_1fr] items-center`: the wrong-letter counter (42 px icon, `text-[47px]/[42px]`), the `streak` slot, the word-guess counter on the right. No mini hand.
- `TurnTimer` (from `C/TurnTimer`) in an `absolute inset-x-0 bottom-0` box when `turnTimer` and `now` are given. The panel keeps `overflow-visible`, so the red disc hangs below it.
- `PlayerRow({ children })`: a `flex items-start` box with `style={{ zoom }}`, `zoom = Math.min(1, 1720 / (440 + 320 × (count − 1)))` from `Children.count`. Five players are exactly 1720 px, as in the design; eight shrink to 0.64.

Check: `pnpm typecheck && pnpm lint` pass.

### 3. Admin row

`layout: "admin"`, values from the player column in `host-panel.html` (read the HTML for the exact sizes; the jpg is only a guide):

- A ~285 px wide row, `texture-panel shadow-panel rounded`, name `font-title text-[26px]/[31px] text-cream-145`, the label under or beside it in `font-ui text-base text-iron-320`: `note`, else "Joga agora" (current), "Próximo" (next), "Fora da rodada" (out). Score on the right, `font-ui font-bold`, with `+{roundPoints}` in `text-gold-260` before it on the current row.
- Second line: the mini hand in a smaller well (the design draws the mini cards smaller; use `Card size="mini"` with `className="[zoom:.7]"` or the design's value), the `streak` slot, then the two counters at the design's small size.
- Current: a 4 px gold left border (`border-l-4 border-gold-260`) and `texture-wood`. Out: text `text-iron-480`, cards `disabled`, as on the TV. Curse and block marks before the name, 22 px.
- The admin row always shows the hand, the current player's too.

Check: `pnpm typecheck && pnpm lint` pass.

### 4. Stories

`PlayerPanel.stories.tsx`, title `Components/PlayerPanel`, players taken from `publicView(makeState({ players: [makePlayer(…), …], … })).players` (`src/engine/view.ts`, `src/fixtures`), not hand-written `PublicPlayer` literals, so the stories follow the view's shape. Cursed and blocked players come from the state's effects, so the view sets the booleans. `now` is fixed so the timer is stable.

Check: `pnpm storybook` next to the design (Visual checks). All four commands pass: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

## Stories

- `TvRow`: the five `tv-round` panels in a `PlayerRow` on a 1920 px stone background: Bia (two cards), Leo (cursed, one card), Nina (current, cursed, +4, 75% timer, tray 1 of 3), Davi (blocked, a rare card), Rui (out, three dimmed cards, 0 and 0).
- `EightPlayers`: eight panels in a `PlayerRow`, shrunk to fit 1720 px.
- `TwoPlayers`: two panels, current and next.
- `FullHand`: three cards, one face-down defense and one rare with 1 round left.
- `EmptyHand`: no cards, three empty slots.
- `Cursed`, `Blocked`, `CursedAndBlocked`: the marks, on a plain and on the current panel.
- `Out`: a player who is out, with cards and with none.
- `LongName`: "Maria Eduarda Albuquerque" on a plain panel, the current panel and an admin row: the name is cut with an ellipsis, the score never moves.
- `NoLetterLimit`: `maxWrongLetters: null`, the wrong-letter counter is gone on both layouts.
- `CurrentTimer`: the current panel at 40 s, at 9 s (red, disc) and paused.
- `ShopOn`: current panel with no `streak`.
- `Admin`: the five `host-panel` rows in a 300 px column, with Bia's cards clickable (Storybook action).
- `AdminNotes`: rows with `note` "Pulou", "Comprou, −2" and "Compra agora".
- `AdminEightPlayers`: eight admin rows in a column the height of the admin panel, to show how much room they take.

## Visual checks

- `TvRow` next to `docs/design/screens/tv-round.html` at 1920 wide: sizes, the warm current panel, Rui's grey panel, the timer bar.
- `Admin` next to the left column of `host-panel.html`.
- The DOM of `FullHand` has no defense id (inspect it).

## Risks and questions

- **Eight players are small.** At 0.64 the names are about 24 px and the score 30 px on a TV. Readable from a sofa, but less so than the design's five. If the owner prefers wider panels with smaller hands, only `PlayerRow` and the panel widths change.
- **`cursed` and `blocked` on `PublicPlayer`.** They come from `engine-choice-types`, so this task starts after it merges (the roadmap row should list it).
- **Long names.** There is no maximum name length (owner decision 10). The ellipsis keeps the layout, but two long names that start alike can look the same.
- **Admin sizes.** `host-panel` is drawn at 1440 px wide; the admin row is sized in real pixels, not the Stage's 1920 canvas.

## Decisions for the owner

- Assumed: on the TV, the next player's panel looks like any other. Why: `tv-round` and `single-screen` draw no mark for the next player; only the admin (`host-panel`) and the target list say "Próximo".
- Assumed: the wrong-letter counter is hidden when there is no wrong-letter limit (the default). Why: "letters left" has no number without a limit, and the design always draws a limit of 3.
- Assumed: "+N" shows only on the current player's panel, and only when they scored this round. Why: the design shows it on Nina only, and on the other panels it would crowd the score.
- Assumed: eight players shrink the whole row to fit (0.64 at eight, 0.8 at six) instead of redesigning the panels. Why: the design has five panels exactly filling 1720 px and no larger table.
- Assumed: the mark labels are the card names, "Maldição" and "Bloqueio". Why: the game doesn't know genders, and the design's "Amaldiçoada" for Nina is gendered.
