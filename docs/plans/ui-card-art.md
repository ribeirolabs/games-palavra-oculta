# Plan: ui-card-art

## Goal

Every card gets its picture: the 18 card icons, the defense back's helmet, and the one, two and three diamonds of the common, uncommon and rare backs, drawn exactly as in the design. With them come the back's cross-hatch, the rare cards' frame ornament and the upside-down question mark from the startup card and hidden word tiles. Nobody sees them until `ui-card` and `ui-startup` use them.

## Scope

- Design `cards-table`: the 18 icons (a 76 px icon in an 80×80 `viewBox`), the defense back ("Defesa virada") and the rare frame. Design `tv-shop`: the common, uncommon and rare backs. Design `startup`, `brand` and `tv-round`: the question mark.
- [cards.md](../scope/cards.md) (Hidden defenses): "defense cards have their own back design … The symbol must differ from the Shield card's art." The helmet differs from Shield's shield.
- [getting-cards.md](../scope/getting-cards.md) (Mystery): the four shop options, defense, common, uncommon and rare.
- [screens.md](../scope/screens.md) (Startup screen): "the upside-down question mark from the card backs".

## Files owned

From the roadmap: `src/components/CardArt/`. The task creates:

- `src/components/CardArt/art.tsx`: the SVG data, with no components.
- `src/components/CardArt/CardArt.tsx`: the components.
- `src/components/CardArt/CardArt.stories.tsx`.

There is no `variants.ts`: the art has no colors, sizes or states (see Not included).

## Not included

- **No colors.** Every shape is `currentColor`, and the caller sets the color, as the design gives each card type its own icon color (`#e9e3e0` attack, `#d9e5ee` reaction, `#bdc3c2` defense, `#f1ebdc` advantage). That is why this task doesn't wait for `theme-tokens`.
- **No card frame.** The border, the gradient background, the oval medallion, the name, the price tag and the rays belong to `ui-card`. The startup card and its two tilted backs belong to `ui-startup`.
- **No text.** The art is decorative (`aria-hidden`). The card's name comes from `i18n-cards` through `ui-card`.
- **No small rarity diamonds** for the card details' footer ("◆◆ Incomum" in `cards-detail`). They sit in a text line and belong to `ui-card` or `ui-card-details`.
- **No 16 px favicon glyph.** That is `brand-assets`, as an image file.

## Steps

### 1. The art data

`src/components/CardArt/art.tsx` exports four plain objects of JSX elements (no components, so `react-refresh` stays quiet):

- `cardArt: Record<CardId, ReactElement>`: the 18 icons. Each value is the content of the design's `<svg viewBox="0 0 80 80">`, copied path for path, with `fill="#…"` removed (the wrapper sets `fill="currentColor"`) and `fill-rule` / `fill-opacity` / `stroke-width` written as React props. Two icons need care:
  - `banned-letter`: its circle and slash are strokes, so they get `fill="none" stroke="currentColor" strokeWidth={6.5}`.
  - `all-or-nothing`: its second path keeps `fillOpacity={0.3}`.
- `backArt: Record<ShopOption, ReactElement>`: the four back icons, also 80×80. `ShopOption` (`src/engine/types.ts`) is exactly the four backs: `defense` (helmet, from `cards-table` "Defesa virada"), `common` (one diamond), `uncommon` (two), `rare` (three, from `tv-shop`).
- `hatch`: the back's cross-hatch, one `<path>` with the design's `d` copied as is (`M-232 0l238 238M6 0l-238 238…M406 0l-238 238`), for a `viewBox="0 0 172 238"`.
- `rareFrame`: the rare cards' inner line and four corner diamonds, from `cards-table` (`M18 4H154A14 14 0 0 0 168 18…` and the four `l4.5 4.5` diamonds), for a `viewBox="0 0 172 238"`.
- `questionMark`: the circle (`cx=50 cy=27 r=12`) and the hook path (`M46 50h9c-1 18 …`), for a `viewBox="0 0 100 155"`, the oval it sits in on the startup card, the icon and the word tiles.

Where each icon comes from in `cards-table.html`, by its `aria-label`:

| `CardId`        | Design label   | `CardId`           | Design label      |
| --------------- | -------------- | ------------------ | ----------------- |
| `block`         | Bloqueio       | `deflect`          | Desvio            |
| `toll`          | Pedágio        | `reverse`          | Reverso           |
| `banned-letter` | Letra proibida | `capture`          | Captura           |
| `pressure`      | Pressão        | `double`           | Dobro             |
| `card-steal`    | Roubo de carta | `x-ray`            | Raio-X            |
| `curse`         | Maldição       | `second-chance`    | Segunda chance    |
| `cut-in`        | Fura-fila      | `extra-life`       | Vida extra        |
| `shield`        | Escudo         | `all-or-nothing`   | Tudo ou nada      |
|                 |                | `remove-1-letter`  | Eliminar 1 letra  |
|                 |                | `remove-3-letters` | Eliminar 3 letras |

Check: `pnpm typecheck` fails if any `CardId` or `ShopOption` is missing, and `pnpm lint` passes.

### 2. The components

`src/components/CardArt/CardArt.tsx` exports five small components. Each renders one `<svg>` with `aria-hidden="true"`, its `viewBox`, the shapes from `art.tsx` and an optional `className` for size and color. None sets a width or height, so the caller sizes them (`className="size-19"`).

```ts
export function CardArt(props: { card: CardId; className?: string });
export function CardBackArt(props: { back: ShopOption; className?: string });
export function CardHatch(props: { className?: string });
export function RareFrame(props: { className?: string });
export function QuestionMark(props: { className?: string });
```

- `CardArt`, `CardBackArt` and `QuestionMark` set `fill="currentColor"` on the `<svg>`.
- `CardHatch` sets `fill="none" stroke="currentColor" strokeWidth={1.5}` and `preserveAspectRatio="xMidYMid slice"`, so it covers a card of another shape. The design's stroke opacity (`.3` on the defense back, `.2` on the others) is the caller's `opacity-30` or `opacity-20`, since the hatch is the svg's only content.
- `RareFrame` draws its line with `stroke="currentColor" strokeWidth={2}` and its diamonds with `fill="currentColor"`.

Check: `pnpm typecheck && pnpm lint` pass.

### 3. Stories

`src/components/CardArt/CardArt.stories.tsx`, title `Components/CardArt`. The story paints its own dark background and icon colors with inline `style`, with the design's hex values in one small object at the top of the file, because the theme tokens may not exist yet. These are display values for the story only. Labels are the `CardId`s, so there's no game text to translate.

Check: `pnpm storybook`, compared side by side with `docs/design/screens/cards-table.html` and `tv-shop.html` open in a browser. All four commands pass.

## Stories

- `Cards`: the 18 icons in the `cards-table` order and rows (Ataque, Reação, Defesa, Vantagem), each 76 px on a 106×128 dark oval, in its type's icon color.
- `Backs`: the four back icons, each over a `CardHatch` box in its design colors (defense `#8b9794` at 30 %, common `#b5b0a4` and uncommon `#d9b866` at 20 %, rare none), with the marks in `#bdc3c2`, `#d8d1c0`, `#e3cf9b` and `#f0d48a`.
- `RareFrame`: the ornament in `#d3c193` on a 172×238 box.
- `QuestionMark`: gold (`#f0d48a`) on `#151817`, as on the startup card, and `#343d3b` on `#1f2322`, as on its tilted backs.
- `Sizes`: one icon at 34 px (mini hand card in `tv-round`), 76 px (hand card) and 140 px (`tv-card-details`), to show it stays sharp.

## Risks and questions

- **Card Steal and Capture share one icon, on purpose** (the owner: same action, taking a card from another player; only the card type differs). `cardArt` can point both ids at one shared element.
- **`ui-word` reuses `QuestionMark`** for hidden tiles (roadmap edge `ui-card-art → ui-word`).
- **Long path data.** `art.tsx` holds about 15 KB of copied path strings. That's expected for hand-drawn icons and is reviewed by comparing the story with the design, not line by line.
