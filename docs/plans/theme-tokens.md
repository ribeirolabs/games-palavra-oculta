# Plan: theme-tokens

## Goal

The game gets the design's dark stone table: the background texture, the design's colors, shadows and font families as Tailwind tokens. Players see the stone background right away. Every later `ui-*` task styles itself with `bg-gold`, `shadow-card` or `font-title` instead of copying hex values out of the design HTML.

## Scope

- [design/README](../design/README.md): "Take the values from the HTML, not its structure". `stone.png` is the background texture.
- [technical.md](../scope/technical.md) (Styling, Visual design)
- AGENTS.md (Styling): "Colors, fonts and shadows go in the theme, not in repeated arbitrary values."
- [Roadmap](roadmap.md), "Theme" row: `src/index.css` imports `src/theme/{colors,shadows,textures,fonts}.css`, and `fonts.css` stays empty for the `fonts` task (blocked by G3).

## Files owned

From the roadmap: `src/index.css`, `src/theme/{colors,shadows,textures,fonts}.css`, `src/theme/Theme.stories.tsx`, `src/theme/stone.png`.

The texture lives in `src/theme/`, not `public/`: Storybook has no `staticDirs`, so `url("/stone.png")` would 404 in every story, while a relative `url("./stone.png")` in `textures.css` is bundled by Vite in both the app and Storybook. Being imported, it also follows the GitHub Pages `base` (`deploy-pages`) with no change.

## Not included

- No `@font-face` and no font files. `fonts.css` is created with one comment line. `fonts` (⛔ G3) fills it. Until then the font tokens fall back to Georgia, Trebuchet MS and Arial, as the design HTML does.
- No text sizes, spacing or radius tokens. The roadmap row covers colors, shadows, font families and the stone texture only. Components size themselves.
- No gradients as tokens. Tailwind v4 has no gradient namespace. Components build them from color tokens, for example `bg-linear-to-b from-attack-from to-attack-to`.
- No component and no screen. The hatch on card backs and the rare frame ornament are SVG and belong to `ui-card-art`.

## Steps

### 1. Files, stone texture, fonts and page base

- Copy `docs/design/stone.png` to `src/theme/stone.png`.
- Create `src/theme/colors.css`, `shadows.css` and `textures.css` with an empty `@theme static {}` each, and `fonts.css` with only a comment: `/* @font-face rules: filled by the fonts task (G3). */`.
- Rewrite `src/index.css`:
  - `@import "tailwindcss";`, then `./theme/fonts.css`, `./theme/colors.css`, `./theme/shadows.css`, `./theme/textures.css`.
  - A `@theme static` block that resets Tailwind's default fonts (`--font-*: initial;`) and adds the four families the design uses, with the design's own fallbacks:

    | Token           | Value                                 | Where the design uses it                  |
    | --------------- | ------------------------------------- | ----------------------------------------- |
    | `font-title`    | `"Frank Ruhl Libre", Georgia, serif`  | Headings, player names, prices, the title |
    | `font-ui`       | `"Share", "Trebuchet MS", sans-serif` | Body text, scores, card names, buttons    |
    | `font-position` | `"Bree Serif", Georgia, serif`        | The position numbers on word tiles        |
    | `font-letter`   | `"Work Sans", Arial, sans-serif`      | Letters on word tiles and alphabet keys   |

  - `@layer base`: `body` gets `background-color: var(--color-stone)`, `font-family: var(--font-ui)` and `color: var(--color-cream-300)` (the design's `#d8d1c0` body text). Step 3 adds the texture to it.
- `static` makes Tailwind emit every theme variable, used or not. Components and the story can then use `var(--color-gold)` in SVG `fill` and inline styles, which ui-card's gradients and SVGs need.
- Check: `pnpm dev` shows the `#121414` background, `pnpm storybook` starts, and all four commands pass. Prettier formats CSS, so run `pnpm format` on the new files.

### 2. Colors

In `src/theme/colors.css`, inside `@theme static`:

- `--color-*: initial;` first. This removes Tailwind's default palette, so a class like `bg-gray-800` stops compiling to anything and every color comes from the design. Then `--color-white: #fff;` and `--color-black: #000;` (for `black/55` overlays like the design's `rgba(0,0,0,.55)`).
- **Shared families**, each a lightness ramp named like Tailwind's (`50` light to `950` dark, intermediate numbers such as `925` allowed). The values below are confirmed in `tv-round`, `lobby`, `tv-shop`, `cards-table` and `startup`. Step 2's check finds the rest.

  | Family    | Use                                                                       | Confirmed values                                                                                                                                                               |
  | --------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | `ink`     | One value: `#0c0d0d`, the outline around cards, panels and keys           | `#0c0d0d`                                                                                                                                                                      |
  | `stone`   | One value: `#121414`, the page background under the texture               | `#121414`                                                                                                                                                                      |
  | `iron`    | The green-grey of panels, keys, hand wells, defense cards and out players | `#151817`, `#191c1b`, `#1f2322`, `#222726`, `#252928`, `#262b2a`, `#2b302f`, `#303735`, `#343d3b`, `#39423f`, `#3d4343`, `#424c49`, `#454d4c`, `#4b5654`, `#616d6b`, `#7f8988` |
  | `brass`   | Frames, rules and muted labels                                            | `#5e523c`, `#6b5f49`, `#75674f`, `#7d6f51`, `#857859`, `#9b8966`, `#ab9c7b`, `#c4b9a1`, `#d3c193`                                                                              |
  | `gold`    | Gold accents, the timer bar, the Jogar button, the title                  | `#fbe9b8`, `#f0d48a`, `#d9b866`, `#b99a55`, `#b08d4a`, `#a8874a`                                                                                                               |
  | `cream`   | Light text                                                                | `#f4f1ea`, `#f1ebdc`, `#e9e3e0`, `#e9e3d3`, `#e5dfd0`, `#d8d1c0`                                                                                                               |
  | `wood`    | The brown floor and its dark text                                         | `#524a3f`, `#4a4238`, `#26211a`, `#1a1613`, `#1f1b14`                                                                                                                          |
  | `tile`    | Revealed word tiles                                                       | `#ffffff`, `#f6f7f7`, `#eef0f1`, `#cdd2d4`, `#c9cdce`, `#868d90`, `#8a7a55`                                                                                                    |
  | `correct` | Correct letter keys                                                       | `#cfeedd`, `#9fd8b8`, `#5f9c7f`, `#2f5f49`                                                                                                                                     |
  | `wrong`   | Wrong letter keys and warnings                                            | `#f0a08c`, `#d99b92`, `#7f443d`, `#4e211d`                                                                                                                                     |
  | `prize`   | The prize-star tile                                                       | `#f6f0fa`, `#f3ebf9`, `#eadff3`, `#c6b1da`, `#c4aed9`, `#86699f`, `#7d5f99`, `#4d3466`                                                                                         |

  `cream-300` must be `#d8d1c0`, the body text in step 1. Other numbers are the implementer's choice, ordered by lightness.

- **Card colors**, named by role, with the exact values from `cards-table` and `tv-shop`. `ui-card` builds its variants from these.

  | Tokens                                                                                           | Values                                     |
  | ------------------------------------------------------------------------------------------------ | ------------------------------------------ |
  | `attack-from`, `attack-to`, `attack-icon`                                                        | `#9b7c6f`, `#4b3a33`, `#e9e3e0`            |
  | `attack-rare-from`, `attack-rare-to`, `attack-medallion-from`, `attack-medallion-to`             | `#8a5847`, `#2f1a14`, `#3a211a`, `#170c09` |
  | `reaction-from`, `reaction-to`, `reaction-icon`                                                  | `#3f6483`, `#121f2c`, `#d9e5ee`            |
  | `reaction-medallion-from`, `reaction-medallion-to`                                               | `#1a2e3f`, `#0a131b`                       |
  | `defense-from`, `defense-to`, `defense-icon`, `defense-hatch`                                    | `#616d6b`, `#252928`, `#bdc3c2`, `#8b9794` |
  | `defense-medallion-from`, `defense-medallion-to`                                                 | `#303736`, `#191c1c`                       |
  | `advantage-from`, `advantage-to`, `advantage-icon`                                               | `#ab9c7b`, `#4a412d`, `#f1ebdc`            |
  | `advantage-rare-from`, `advantage-rare-to`, `advantage-medallion-from`, `advantage-medallion-to` | `#8f7a4c`, `#2c2413`, `#33291a`, `#15100a` |
  | `back-common-from`, `back-common-to`, `back-common-hatch`, `back-common-mark`                    | `#77736b`, `#292826`, `#b5b0a4`, `#d8d1c0` |
  | `back-uncommon-from`, `back-uncommon-to`, `back-uncommon-hatch`, `back-uncommon-mark`            | `#8c7040`, `#2e2413`, `#d9b866`, `#e3cf9b` |
  | `back-rare-from`, `back-rare-to`, `back-rare-mark`                                               | `#57482a`, `#14110b`, `#f0d48a`            |
  | `back-medallion-from`, `back-medallion-to`                                                       | `#34312b`, `#1a1815`                       |
  | `card-border`, `card-label`, `card-label-rare`, `price-text`                                     | `#ab9c7b`, `#ffffff`, `#f0d99c`, `#2c261c` |
  | `rare-frame-from`, `rare-frame-via`, `rare-frame-to`                                             | `#ecd69f`, `#cdac64`, `#94743c`            |
  | `rare-ornament`, `rare-ring`, `rare-ring-edge`                                                   | `#d3c193`, `#d3b878`, `#2a2010`            |

  Role tokens may repeat a family value (`card-border` is `brass`'s `#ab9c7b`). They are written as plain hex, not `var()`, so each line reads on its own.

- **Coverage.** List every hex in the design: `grep -ohE '#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b' docs/design/screens/*.html | tr A-F a-f | sort -u`. Every value gets a token, except:
  - The browser and link-preview mock-ups in `brand.html` (`#202124`, `#3c3d40`, `#e8eaed`, `#9aa0a6`, `#dee1e6`, `#5f6368`, `#2a3532`).
  - Values within 2 per channel of an existing token (such as `#191c1c` next to `#191c1b`) may share it. Each such alias is listed in a comment on the token's line, so the coverage check can still find it.
- Check: the grep above finds no value that is missing from `colors.css` (as a token or a listed alias), and all four commands pass.

### 3. Shadows and textures

- `src/theme/shadows.css`, inside `@theme static`: every distinct `box-shadow` in the design screens becomes a `--shadow-*` token, except plain rings (`0 0 0 Npx <color>`), which are `ring-N ring-ink` in Tailwind. Colors inside a shadow stay as the design's literal values. The ones already known:

  | Token                   | Value                                                                                                                                                     |
  | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `shadow-card`           | `0 8px 18px rgb(0 0 0 / .55)`                                                                                                                             |
  | `shadow-card-mini`      | `0 0 0 1px #0c0d0d, 0 4px 6px rgb(0 0 0 / .6)`                                                                                                            |
  | `shadow-medallion`      | `inset 0 4px 10px rgb(0 0 0 / .4), 0 1px 0 rgb(255 255 255 / .13)`                                                                                        |
  | `shadow-medallion-rare` | `inset 0 4px 10px rgb(0 0 0 / .6), 0 0 0 3px #d3b878, 0 0 0 4.5px #2a2010` (`cards-table`); a `-lg` one with `4px` and `6px` (`cards-detail`)             |
  | `shadow-slot`           | `inset 0 5px 10px rgb(0 0 0 / .8), 0 1px 0 #75674f` (empty card slot)                                                                                     |
  | `shadow-well`           | `inset 0 5px 10px rgb(0 0 0 / .75), 0 1px 0 #616d6b` (hand well); a `-sm` one with `0 3px 7px`; an `-out` one with `#303735`                              |
  | `shadow-panel`          | `inset 2px 0 0 #0c0d0d, inset -2px 0 0 #0c0d0d, inset 3px 0 0 #454d4c, inset -3px 0 0 #2b302f, inset 0 -2px 0 #3d4343, inset 0 10px 12px rgb(0 0 0 / .3)` |
  | `shadow-drop-3`, `-4`   | `0 3px 0 #0c0d0d`, `0 4px 0 #0c0d0d` (keys and tiles)                                                                                                     |
  | `shadow-button-gold`    | `inset 0 2px 0 #fbe9b8, 0 5px 12px rgb(0 0 0 / .6)`                                                                                                       |
  | `shadow-hero`           | `0 18px 40px rgb(0 0 0 / .6)` (startup card)                                                                                                              |
  | `shadow-floor`          | `0 -14px 34px rgb(0 0 0 / .6)`                                                                                                                            |

  The design's few `text-shadow` and `filter: drop-shadow` values (13, in `single-screen`, `tv-attack`, `tv-round-end` and `tv-shop`) become `--text-shadow-*` and `--drop-shadow-*` tokens the same way.

- `src/theme/textures.css`:
  - `@utility texture-stone`: `background-color: var(--color-stone); background-image: url("./stone.png");`, repeating at its natural size as in the design's `.stone` class.
  - `@utility texture-rays`: the rare cards' and podium's rays, `repeating-conic-gradient(from -3.75deg at 50% 50%, rgb(236 206 138 / var(--rays-alpha, .26)) 0deg 7.5deg, rgb(20 13 5 / .2) 7.51deg 9.1deg, rgb(20 13 5 / var(--rays-shade, .05)) 9.11deg 15deg)` with the design's `mask-image: radial-gradient(ellipse 50% 50% at 50% 50%, #000 54%, transparent 100%)`. The design uses alpha `.16`, `.26`, `.28` and `.3`, and shade `0` on the podium, so components set `[--rays-alpha:.16]` and the like. The outer fade (`linear-gradient(#000 70%, transparent)`) and the clipping box stay in the component that uses the rays.
- In `src/index.css`, the `body` base rule adds `@apply texture-stone;`, so every screen and every story sits on the stone, as in the design.
- Check: the same kind of grep for `box-shadow:` values finds none missing. The texture shows in `pnpm dev`, in `pnpm storybook` and after `pnpm build && pnpm preview`, which proves Tailwind rewrote the relative `url()` from the imported file. All four commands pass.

### 4. Token story

- `src/theme/Theme.stories.tsx`, title `Theme`. It imports `./colors.css?raw`, `./shadows.css?raw` and `../index.css?raw` (Vite's `?raw`, typed by `vite/client`), and reads each `--name: value;` line with one regular expression, so the story never repeats the token list.
- Each swatch shows the token name, the value written in the CSS and a box painted with `var(--name)`. The box shows the token works, and the value can be compared with the design HTML.
- Check: `pnpm storybook` shows every story below, and all four commands pass.

## Stories

- `Colors`: every color token, grouped by family (the part of the name before the last `-`), with its value and alias comment.
- `Shadows`: one box per shadow token on the stone texture.
- `Fonts`: a sample line ("Palavra Oculta 0123456789 ÁÉÇÃ", in pt-BR as the design is) in each `font-*` token. It shows the fallbacks until `fonts` merges.
- `Textures`: a `texture-stone` panel, and `texture-rays` at alpha `.16` and `.28`.

## Risks and questions

- **Default palette removed.** After this merges, Tailwind's default colors (`gray-800`, `red-500`, …) compile to nothing, with no build error. Other wave-2 tasks (`scaffold-app`, `tv-connection`, `app-shortcuts`) should use no default colors in their placeholders and stories, or their styling vanishes on merge. If the owner prefers to keep the default palette, delete the `--color-*: initial;` line.
- **Shadows don't scale.** The design scales cards with CSS `zoom`, which scales their shadows too. The tokens hold the 1x pixel values. A component drawn at another size may need a size variant of a shadow, and adding it is a change to `shadows.css` (a small theme task).
- **Missing colors later.** Only this task owns `colors.css`. If a later `ui-*` task needs a color that isn't here, it is its own small theme task. The coverage check makes that unlikely.
- **Fonts before G3.** Until `fonts` merges, the app shows the fallback fonts. Text widths differ from the design, as in the `.jpg` previews.
