# Plan: ui-x-ray-pick

## Goal

The X-Ray pick gets its approved look, built so Banned Letter can reuse it:

- **Stage (TV and single screen).** A dark veil covers everything except the word. A block sits above it and reads "Nina usa Raio-X / Qual posição? / 38 segundos". The card and the question are props, so the same block reads "Nina usa Letra proibida / Qual letra?".
- **Pickable tiles.** Hidden tiles get a gold number tab and lift on hover. Open tiles dim. While the game is paused, the whole word goes grey.
- **Admin center.** The pick's head (ring, title, hint, Cancelar, Continuar) with the card and "Carta de {name}" on the left and a body passed in beside them. For X-Ray, that body is the card's three short rules.

These are components and stories only. `wire-card-position` and `wire-card-letter` wire them.

## Scope

- Roadmap row `ui-x-ray-pick` (row 199), as widened: the pieces work for any card, and the veil has no `z-index`.
- Design frames in `docs/design/screens/`:
  - `tv-x-ray-position`
  - `single-screen-x-ray-position`
  - `single-screen-x-ray-position-wrapped`
  - `single-screen-x-ray-position-paused`
  - `host-panel-x-ray-position`

  The design notes are in `main/inbox/dev/wire-card-position.md`. They also describe the admin's paused state, which has no frame. Banned Letter's values are in `main/inbox/dev/wire-card-letter.md` and its frames, `*banned-letter*`. `host-panel-x-ray-position-details` is not built (owner decision 111).

- [cards.md](../scope/cards.md), Card list, X-Ray: the source for the three admin rules.
- The rule from `admin-space-pause`: a key chip shows only for a key the caller binds. The admin binds no new keys, so `AdminPick` draws no chips, even though the frame shows "Esc" on Cancelar.

## Files owned

From the roadmap:

- New `src/components/XRayPick/`: `XRayPick.tsx`, `variants.ts`, `XRayPick.stories.tsx`.
- New `src/i18n/pt-BR/ui-x-ray-pick.ts`.
- `src/components/WordBoard/WordBoard.tsx`, `variants.ts` and `WordBoard.stories.tsx` (the pick state only).
- `src/components/HostControls/HostControls.tsx` and `variants.ts` (`detailTone: "prize"` only).
- `src/components/HostControls/HostControls.stories.tsx` (the `PrizeDetail` story only).
- `src/i18n/pt-BR/ui-position-picker.ts` (the label only).
- `src/theme/colors.css` (`--color-prize-160: #d9c6ea`).

## Names

`XRayPick.tsx` exports `StagePick`, `AdminPick` and `XRayRules`. The first two work for any card, so neutral names keep Banned Letter from importing an `XRay*` name. The folder stays `C/XRayPick/` as the roadmap fixes it, and `XRayRules` is the only X-Ray-specific piece.

## Not included

- **No wiring.** The moments, `AdminScreen.tsx`, the card-details guard and Cancelar as undo belong to `wire-card-position` and `wire-card-letter`.
- **No key bindings.** The components take callbacks. Chips show only on the `HostControls` actions where the caller lists `keys`.
- **No Banned Letter body.** The admin `Alphabet` (`size="admin"`) already exists. `wire-card-letter` adds its pick look and the line under it. Here, Banned Letter shows only in stories, through props, with the plain admin `Alphabet`.
- **No motion.** The card's flight in and out comes later (`anim-cancel-play` and the play animation).
- **No details frame.** `host-panel-x-ray-position-details` is excluded by decision 111.
- **No click on the admin card.** Neither consumer opens details from it.

## Props

```ts
// C/WordBoard, added to both looks
/** Existing. It now also draws the pick look: gold tabs on hidden tiles, open tiles dimmed, a lift on hover. */
onPick?: (position: number) => void;
/** The paused pick: every tile grey, no tabs, no buttons. It wins over onPick. */
dimmed?: boolean;
/**
 * Called with a pickable tile's position on pointer enter and focus, and with null on leave and blur.
 * Also called with null when the pick turns off while a tile is hovered or focused:
 * the tile stops being a button, so no leave or blur fires.
 */
onPickHover?: (position: number | null) => void;

// C/HostControls, status
detailTone?: "plain" | "gold" | "prize";

// C/XRayPick
export interface StagePickProps {
  card: CardId;
  /** "Qual posição?", "Qual letra?". */
  question: string;
  playerName: string;
  /** view.turnTimer. When null, there is no timer line. When endsAt is null, the line adds "· parado". */
  turnTimer: PublicTimer | null;
  now: number;
  /** The WordBoard shown above the veil, at the stage's word slot. */
  word: ReactNode;
}

export interface AdminPickProps {
  card: CardId;
  /** "Raio-X: qual posição?", "Letra proibida: qual letra?". */
  title: string;
  hint: string;
  playerName: string;
  turnTimer: PublicTimer | null;
  now: number;
  /** The host's manual pause. Continuar shows, and the hint and Cancelar grey out. The ring doesn't read it (see below). */
  paused: boolean;
  /** When missing, Cancelar is disabled. */
  onCancel?: () => void;
  onResume: () => void;
  /** The body right of the card: a 760 px wide box at the card's top. */
  children: ReactNode;
}

/** X-Ray's three rules, as AdminPick's children. No props. */
export function XRayRules(): ReactNode;
```

`CardId` and `PublicTimer` come from `src/engine/types.ts`. The props use `playerName`, as `AdminTurn` and `wire-card-position` do, so `wire-card-letter` renames its `name` prop.

**Two kinds of pause, on purpose.** The ring and the stage's timer line read `turnTimer.endsAt === null`, which is true for any pause, the menu included. `paused` is only the host's manual pause, the one Continuar can clear, and it drives only Continuar, the hint and Cancelar. Neither is derived from the other: the caller passes `paused = pauseReasons.includes("manual")`, as both consumer plans already do. So with the menu held, the ring is grey but there is no Continuar, which is what wire-card-letter's `MenuHeld` expects.

## For the consumers

After this task merges, the two plans pass exactly these props.

**`wire-card-position`** imports `StagePick`, `AdminPick` and `XRayRules` in place of `XRayStagePick` and `XRayAdminPick`.

- `StagePick`: `card="x-ray"`, `question={t("ui-x-ray-pick.question")}`, plus `playerName`, `turnTimer`, `now` and `word`, as it does today.
- `AdminPick`:
  - `card="x-ray"`
  - `title={t("ui-x-ray-pick.title", { card: t("i18n-cards.x-ray.name") })}`
  - `hint={t("ui-x-ray-pick.hint")}`
  - `playerName`, `turnTimer`, `now`, `paused`, `onCancel` and `onResume`, as it does today
  - children: `<XRayRules />`
- Its star hint still reads `ui-x-ray-pick.starRule`.

**`wire-card-letter`** renames `name` to `playerName` in both pieces. Everything else stays as its plan says:

- `StagePick`: `card="banned-letter"`, `question`, `playerName`, `turnTimer`, `now` and `word`.
- `AdminPick`: `card="banned-letter"`, `title`, `hint`, `playerName`, `turnTimer`, `now`, `paused`, `onCancel` and `onResume`. Its children are the existing admin `Alphabet` (`size="admin"`, with the pick look it adds) and the `until` line. The children box starts at the card's top (190 px) and is 760 px wide.
- The stage block's root has no `z-index`, transform, filter or opacity. So an element rendered after it in the overlay paints above the veil, **if that element is positioned** (an unpositioned element paints below every positioned one, the veil included). The planned alphabet copy sits in `stage().footer()`, which is `absolute`, so it works.
- "usa {card}" and the timer line come from the block, so it passes neither.

## Steps

### 1. Token, label and HostControls tone

- `src/theme/colors.css`: add `--color-prize-160: #d9c6ea` between `prize-105` and `prize-225`. Every other design value is already a token:

  | Design value             | Token                                                                             |
  | ------------------------ | --------------------------------------------------------------------------------- |
  | `#f0d48a`                | `gold-260`                                                                        |
  | `#c09a52`                | `gold-465`                                                                        |
  | gold gradient            | `bg-linear-to-b from-gold-260 to-gold-465` (as on the gold `HostControls` button) |
  | `#1f1b14`                | `wood-900`                                                                        |
  | `#f4f1ea`                | `cream-65`                                                                        |
  | `#d8d1c0`                | `cream-300`                                                                       |
  | `#c4b9a1`                | `brass-305`                                                                       |
  | `#f0eadb`                | `cream-100`                                                                       |
  | `#aab1ae`                | `iron-320`                                                                        |
  | veil `rgba(9,10,10,.96)` | `bg-iron-975/96` (as in `AfterMissPrompt` and `PeekWord`)                         |

- `C/HostControls/HostControls.tsx` and `variants.ts`: `detailTone` gains `"prize"`, which is `text-prize-160` in `detail`.
- `C/HostControls/HostControls.stories.tsx`: add the `PrizeDetail` story (see Stories). No other story changes.
- Check: all four commands. The Theme story lists the new token, which it reads from `colors.css`. The existing HostControls stories look the same.

### 2. The pick state on WordBoard

The changes go in `variants.ts` (`tile`, `hostTile`), `WordBoard.tsx`, `WordBoard.stories.tsx` and `src/i18n/pt-BR/ui-position-picker.ts`.

**The label.** `pick` becomes `"Posição {n}"`, the frames' button name. `WordBoard` still adds the prize text after it. The plays that look for "Escolher a posição N" (`PickPrize`, `PickClicks`, `PickSecondRow`) change in the same step.

**One class per property.** tailwind-merge isn't installed, so two classes for the same property can't override each other. Every tile gets exactly one font size, one text colour and one background for each slot:

- `tile.tab`: the base keeps only the box (position, size, radius, font and alignment). Its font size, line height, text colour and background move out of the base and the `state` variants, into compound variants:
  - `pickable: false` (all states): today's `text-[46px] leading-[70px] text-advantage-to`, plus each state's current background (`bg-brass-420` for hidden and hiddenPrize, `bg-gold-260` for typed and caret).
  - `pickable: true` with `state` hidden or hiddenPrize: the gold tab below.
  - `defaultVariants` gets `pickable: false`, so `anim-letter` and `anim-earn-card`, which import `tile` and never pass `pickable`, get the same classes as today. Check their stories.
- `hostTile`: the corner tab is a new `tab` slot, rendered instead of `number` on a pickable hidden tile. `number` stays as it is.
- The filter sits on the tile's wrapper, and each wrapper gets at most one: `grayscale brightness-50` when `dimmed`, otherwise `brightness-45` for an open tile while picking.

**Stage look with `onPick`:**

- Hidden tiles, the star tile included: the tab is `bg-linear-to-b from-gold-260 to-gold-465`, with the number in `wood-900` at 50 px. The tab stays 76×74.
- Open tiles (revealed, prize, and spaces or hyphens if drawn): `brightness-45` on the tile's wrapper. Use a filter, not opacity, because the tiles overlap.
- Hover and `focus-visible`: `-translate-y-[30px]`, border `gold-260`, `z-10`, and no glow. This replaces the `pickable` hover from `ui-position-picker` (decision 66).

**Host look with `onPick`:**

- Hidden tiles get a gold corner tab in place of the plain number. The tab is 30 px tall, `rounded-[10px_0_10px_0]`, with the same gradient and the number in `wood-900` at 20 px. Its width comes from the frame.
- Open tiles: `brightness-45`.
- Hover and focus: a 3 px solid `gold-260` border instead of the dashed one, and `-translate-y-[10px]`.

**`dimmed`, on both looks:**

- Every tile gets `grayscale brightness-50`.
- The tabs keep their normal brass colours. No tile is a button, even when `onPick` is given.

**`onPickHover`:**

- On a pickable tile, `pointerenter` and `focus` call it with the tile's position.
- `pointerleave` and `blur` call it with `null`.
- It is ignored wherever `onPick` is: while `guess` is given, and when `dimmed`.
- When the pick turns off (`dimmed`, or no `onPick`), `WordBoard` calls `onPickHover(null)` once, in an effect. The hovered tile stops being a button, so no leave or blur would fire.

**`WordBoard.stories.tsx`:** see Stories.

- `PickClicks` gets its own args, since it used `PickStage.args`: "pão de queijo" with A, O and E called, as today. Its play keeps 6 buttons and `onPick(7)`, and clicks "Posição 6".
- `PickSecondRow` clicks "Posição 14". `PickWhileGuessing` stays as it is.
- `PickPrize` and `PickLongPhrase` give way to the new stories.

Check: all four commands. The stories that don't pick (`TvRound`, `Raised*`, `Wrap*`, the guess stories and `Host*`) look the same.

### 3. StagePick

`src/i18n/pt-BR/ui-x-ray-pick.ts`. The generic keys come first:

| Key         | Text                                              | Used by                         |
| ----------- | ------------------------------------------------- | ------------------------------- |
| `uses`      | "usa {card}"                                      | `StagePick`, any card           |
| `stopped`   | "parado"                                          | `StagePick`'s paused timer line |
| `question`  | "Qual posição?"                                   | wire-card-position              |
| `title`     | "{card}: qual posição?"                           | wire-card-position              |
| `hint`      | "Clique numa letra escondida na palavra acima"    | wire-card-position              |
| `effect`    | "A letra aparece em toda a palavra"               | `XRayRules`                     |
| `points`    | "Repetida: 1 ponto por posição. Uma vez só: nada" | `XRayRules`                     |
| `starLabel` | "Estrela"                                         | `XRayRules`                     |
| `starRule`  | "Se revelar a estrela, a carta dela se perde"     | `XRayRules`, wire-card-position |

Reused keys:

- `i18n-cards.{card}.name`
- `ui-target-picker.seconds`, `ui-target-picker.cardOf` and `ui-target-picker.cancel`
- `ui-host-controls.resume`
- `i18n-cards.section.effect` and `i18n-cards.section.points`

`StagePick` fills the stage's `overlay` slot. Its root is `absolute inset-0`, with no `z-index`, transform, filter or opacity, so it opens no stacking context. Inside, in this order:

1. **The veil:** `absolute inset-0 bg-iron-975/96`, `aria-hidden`.
2. **The word:** `word` inside a div with `stage().word()` (`C/Stage/variants.ts`). It sits exactly where the stage's word is, on one row or two and at any canvas height.
3. **The top block:** `absolute inset-x-0 top-4 h-[280px]`, a centred row with a 48 px gap.
   - The `card`'s `Card`, face up, at `[zoom:1.05]`, with a 4 px `gold-260` ring and a 24 px radius.
   - Beside it, a column with a 6 px gap:
     - `playerName` (`font-title`, 84 px, `cream-65`) and `t("ui-x-ray-pick.uses", { card: name })` (`font-ui` bold, 44 px, `cream-300`), on one baseline with a 20 px gap. The name truncates; "usa {card}" never shrinks. The column is capped so the block stays inside the stage's 100 px side margins.
     - `question` (`font-title`, 60 px, `gold-260`).
     - When `turnTimer` is set: `Math.ceil(timeLeft(turnTimer, now) / 1000)` (`font-ui` bold, 40 px, `gold-260`), then "segundos" (26 px, `cream-300`), with a 10 px gap. When `turnTimer.endsAt === null`, the line reads "38 segundos · parado", with only the number in `iron-320`, as in the paused frame.

The positions come from `single-screen-x-ray-position.html`.

Check: all four commands. The stage stories match `tv-x-ray-position`, `single-screen-x-ray-position`, `-wrapped` and `-paused`.

### 4. AdminPick and XRayRules

**`AdminPick`** is built for `AdminCenter`. Its root is `relative h-[636px] w-[1000px] font-ui`, as `TargetPicker`'s admin layout.

- **Head:** at `top-4.5`, full width. It reuses `adminTurn`'s `head`, `title` and `button` from `C/AdminTurn/variants.ts`, so it matches the turn's head. It doesn't reuse `adminTurn.subtitle`, whose `late` variant always sets a colour.
  - A `CountdownRing` at `size="xs"`, when `turnTimer` is set. It greys itself whenever `endsAt` is null.
  - `title`, then `hint`, in a `hint` slot of `XRayPick/variants.ts`: `truncate text-xl/[25px]`, with a `paused` variant that sets the one colour, `brass-305` or `iron-440`.
  - On the right:
    - While `paused`, the stone Continuar comes first: the play icon, `ui-host-controls.resume` and `onResume`, as in `AdminTurn`'s paused head.
    - Then the stone Cancelar, with the ✕ icon. It is disabled (`adminTurn`'s `disabled` look) when `onCancel` is missing or `paused`.
  - Neither button gets a chip or `aria-keyshortcuts`.
- **Card:** at `top-[190px] left-0`, 186 px wide. It holds the `card`'s `Card`, face up and not clickable, with "Carta de {playerName}" under it (20 px, `brass-305`, truncated).
- **Body:** `children` in `absolute top-[190px] left-[240px] w-[760px]`.

**`XRayRules`:** three label/text pairs in a column with a 22 px gap, and 10 px of top padding to match the frame's `top: 200px`:

- each label is 18 px bold `brass-305`;
- each text is 22 px `cream-100`;
- the pairs are Efeito / `effect`, Pontos / `points` and `starLabel` / `starRule`.

Check: all four commands. `Admin` matches the center of `host-panel-x-ray-position`, and `AdminBannedLetter` matches the head and card of `host-panel-banned-letter`.

## State

No engine change.

## Tests

No engine tests, because nothing in `src/engine` changes. The stories' `play` functions check the components.

## Stories

### `Components/WordBoard`

The sample is "aeroporto" with A, O and T shown and the star on T (index 7), with `fn()` callbacks.

- `PickStage` (frame `single-screen-x-ray-position`): gold tabs on E, R, P, R, with the open tiles dimmed. Its play checks that there are 4 buttons and that clicking "Posição 3" calls `onPick(2)`.
- `PickWrapped` (frame `-wrapped`): a two-row phrase.
- `PickHoverStar`: the star on a hidden tile. Its play hovers that tile and checks that `onPickHover` got its position, then `null` on leave. It does the same with focus and blur.
- `PickPaused` (frame `-paused`): `dimmed` with `onPick`. Its play checks there are no buttons.
- `PickNoStar`: `prizePosition: null`.
- `PickHost` (frame `host-panel-x-ray-position`, the top word): corner tabs, with the open tiles dimmed.
- `PickHostPaused`: the host look, `dimmed`.
- Kept: `PickClicks` and `PickSecondRow`, with their names changed to "Posição N", and `PickWhileGuessing`.

### `Components/HostControls`

In `HostControls.stories.tsx` (step 1):

- `PrizeDetail`: "Escolha uma posição · Se revelar a estrela, a carta dela se perde" in `prize-160`, with Cancelar Esc.

### `Components/XRayPick`

The stage stories render `StagePick` in the `overlay` of a real `Stage`. The `players`, `info` and `footer` slots hold placeholder blocks, as in `Stage.stories.tsx`, and the stage's `word` slot holds the same `WordBoard`.

- `Stage` (frames `tv-x-ray-position` and `single-screen-x-ray-position`): X-Ray with 38 s running, and a `WordBoard` with no `onPick`, as the TV passes it. Its play checks:
  - the copy's word group has the same box as the stage's word group;
  - the copy has no `button` and no gold tab (no `from-gold-260` class), so the TV shows no pick styling.
- `StageWrapped`: two rows.
- `StagePaused`: "38 segundos · parado".
- `StageTimeUp` (decision 113): the timer at 0 and still running. The line reads "0 segundos", the block stays, and the word, passed with `onPick`, still has its buttons.
- `StageNoTimer`: `turnTimer: null`, so there is no timer line.
- `StageLongName`: "Maria Eduarda Albuquerque". The name truncates, and the block stays inside the margins.
- `StageTall`: fitted to 1920×1200. The two word boxes still match.
- `StageBannedLetter` (frame `tv-banned-letter`'s top): `card="banned-letter"` and "Qual letra?". A placeholder block sits after `StagePick` in the overlay, `absolute` at the footer's alphabet, as wire-card-letter's copy is. Its play checks that `document.elementFromPoint` at that block's centre returns the block, so it paints above the veil.
- `Admin` (frame `host-panel-x-ray-position`, center): `XRayRules` as children, with Cancelar enabled.
- `AdminPaused` (no frame): `paused` with `endsAt: null`. A grey ring and a greyed hint, Cancelar disabled and Continuar shown. Clicking Continuar calls `onResume`.
- `AdminHeld`: `endsAt: null` but `paused: false`, as with the menu open. The ring is grey, there is no Continuar, and the hint keeps its colour.
- `AdminTimeUp` (decision 113): the ring at 0, still running. Cancelar stays enabled and calls `onCancel`.
- `AdminNoCancel`: `onCancel` is missing, so Cancelar is disabled.
- `AdminLongName`: "Carta de Maria Eduarda Albuquerque" truncates under the card.
- `AdminBannedLetter` (frame `host-panel-banned-letter`): `card="banned-letter"`, "Letra proibida: qual letra?", "Clique numa letra livre". The children are a plain admin `Alphabet` and the "Ninguém mais pede a letra até quando seria a vez de Nina" line.

Every admin story's play checks that there is no `[aria-keyshortcuts]` and no "Esc" text. The Banned Letter strings are sample text in the story args; `wire-card-letter` owns their keys.

## Risks and questions

- **The admin's Continuar is stone, not gold.** The draft had it gold. The design notes say the admin's paused state is "same as the turn's paused state", and `AdminTurn`'s Continuar is the stone `button`.
- **The hover changes decision 66.** That look (a gold border, raised) becomes the design's: a 30 px lift on the stage, 10 px on the host, and the gold tabs.
- **For design-reviewer:**
  - The admin Cancelar has no Esc chip, unlike the frame. This is intended under `admin-space-pause`.
  - The admin's paused state has no frame and follows the design notes.
  - The long-name truncation, on the stage and under the admin card, has no frame either.
- **`stage().word()` is used outside `Stage`.** `StagePick` borrows the slot's classes so the copy lines up. If the slot changes, both move together, and `Stage` and `StageTall` would show a mismatch.
- **Shared variants.** `tile` is imported by `anim-letter` and `anim-earn-card`, and `adminTurn` is now also imported by `XRayPick`. Their existing output must not change.
- **Two purples stay arbitrary values.** The hidden prize tile's existing `#a88bc4` and `#33263f` are left as they are.
- **The consumers' plans need small edits** (see For the consumers): new import names, `card`, `question`, `title`, `hint` and `XRayRules` for `wire-card-position`, and `name` → `playerName` for `wire-card-letter`.
