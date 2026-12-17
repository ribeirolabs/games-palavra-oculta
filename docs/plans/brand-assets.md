# Plan: brand-assets

## Goal

The browser tab shows "Palavra Oculta" with the design's favicon, including its own 16 px drawing. A shared link gets the design's preview image (the gold-framed card with PALAVRA OCULTA). The home-screen icons already match the design and stay as they are.

## Scope

- Design `brand`: the app icon (rounded, iPhone and Android versions), the favicon at 32 px and 16 px, and the 1200×630 link image ("Imagem do link").
- [design/README](../design/README.md): "Take the values from the HTML, not its structure".
- [technical.md](../scope/technical.md): Hosting, "a static site on GitHub Pages, at https://ribeirolabs.github.io/games-palavra-oculta/".

## What is already there

The repo already has most of this. Checked against `brand.html`:

| File                                  | State                                                                                                                     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `index.html`                          | `lang="pt-BR"`, title "Palavra Oculta", `theme-color` `#121414`, links to the icons and the manifest. No link-image tags. |
| `public/icon-512.png`, `icon-192.png` | Match the "Ícone" (rounded square, outlined).                                                                             |
| `public/icon-maskable-512.png`        | Matches "Android" (full bleed, card at 75 %).                                                                             |
| `public/apple-touch-icon.png`         | Matches "iPhone" (full bleed, card at 90 %).                                                                              |
| `public/favicon.svg`                  | The same markup as the design's 32 px favicon.                                                                            |
| `public/favicon.ico`                  | Unknown: which sizes it holds can't be read here. Step 1 checks it.                                                       |
| `public/site.webmanifest`             | Name, `pt-BR`, colors and the three icons. Fine.                                                                          |
| `public/og.png`                       | Missing.                                                                                                                  |

## Files owned

From the roadmap: `index.html`, `public/icon*`, `public/favicon*`, `public/og.png`.

`public/apple-touch-icon.png` and `public/site.webmanifest` aren't covered by those patterns. Both already match the design, so the plan doesn't touch them.

## Not included

- No new icons: the three app icons already match.
- No description tag. The design's preview card shows only the image and the title, and a description would be Portuguese text outside the translation files.
- No PWA work (offline, install prompt).
- No new dependency. The images are made once, with a browser and a throwaway script in the scratchpad, and only the resulting files are committed.

## Steps

### 1. Favicon with the 16 px drawing

The design draws the 16 px favicon differently from the 32 px one: a simpler, thicker question mark (`brand.html`, the `viewBox="0 0 16 16"` svg, and its pixel version "16 px, ampliado", a 16×16 PNG embedded as a `data:image/png;base64,…` URI). Today `index.html` also links `favicon.svg`, and Chrome and Firefox prefer an SVG favicon, so the tab shows the 32 px drawing shrunk to 16 px instead of the 16 px drawing.

- Run `file public/favicon.ico` to see which sizes it holds.
- If it doesn't hold the design's 16 px image and the 32 px one, rebuild it:
  - 16 px: decode the `data:` URI from `brand.html` to a PNG. That is the design's own pixel drawing.
  - 32 px: render `public/favicon.svg` at 32×32 (open it in Chrome and save a 32×32 screenshot of it, or use the existing ico frame if it is already right).
  - Pack both PNGs into `public/favicon.ico` with a short Node script in the scratchpad. The ICO format accepts PNG frames: a 6-byte header, one 16-byte entry per frame, then the PNG bytes. The script isn't committed.
- In `index.html`, keep `<link rel="icon" href="/favicon.ico" sizes="16x16 32x32" />` and remove the `favicon.svg` link. Delete `public/favicon.svg`, which nothing else uses: the design draws its own 16 px favicon, which an SVG shrunk to 16 px can't show.
- Check: `pnpm dev`, then the tab shows the 16 px drawing on a normal screen and the 32 px one on a retina screen. Use a private window, since browsers cache favicons.

### 2. Link image

- Make `public/og.png`, 1200×630, from the "Imagem do link" block in `brand.html`:
  - Copy that block (the `div role="img" aria-label="Palavra Oculta"` 1200×630, with its two SVGs and the PALAVRA / OCULTA lettering) into a throwaway HTML file in the scratchpad, with `body { margin: 0 }` and the design's Google Fonts `<link>`.
  - Screenshot it at exactly 1200×630 once the fonts have loaded, for example `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --hide-scrollbars --window-size=1200,630 --virtual-time-budget=5000 --screenshot=og.png file://…`. If Chrome isn't installed, use any browser's "capture node screenshot" in its developer tools.
  - Its inline `background` overrides the `.stone` class, so the image has the gradient and no texture, as the design renders it.
- Keep it under 300 KB (WhatsApp drops larger preview images). A flat PNG of these few colors should be well under.
- Check: open `public/og.png` next to `brand.html` in a browser: the frame, the oval with the question mark and the lettering in Frank Ruhl Libre bold match.

### 3. Link tags

Add to `index.html`, after the title:

```html
<meta property="og:type" content="website" />
<meta property="og:title" content="Palavra Oculta" />
<meta property="og:locale" content="pt_BR" />
<meta
  property="og:image"
  content="https://ribeirolabs.github.io/games-palavra-oculta/og.png"
/>
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="Palavra Oculta" />
<meta name="twitter:card" content="summary_large_image" />
```

- `og:image` is a full URL because link previews ignore relative paths. The other links in `index.html` (`/favicon.ico`, `/apple-touch-icon.png`, `/site.webmanifest`) stay root paths: Vite adds the `base` from `deploy-pages` to them at build. The manifest's icon paths are already relative.
- Check: `pnpm build` copies `og.png` and `favicon.ico` to `dist/`, the built `index.html` has the tags, and `pnpm format:check` passes (Prettier formats `index.html`). All four commands pass.

## Stories

None. These are files for the browser, not components.

## Risks and questions

- **Previews work only once deployed.** The `og:image` URL answers only after `deploy-pages` merges and the owner enables Pages. Locally it is just a tag.
- **Base path.** If the favicon or manifest is missing in `pnpm preview` after `deploy-pages`, Vite didn't rewrite that link; make it relative (`favicon.ico`) instead.
- **Fonts in the link image.** The image bakes in Frank Ruhl Libre from Google Fonts at the time it's made. That doesn't depend on G3, which is about how the app itself loads its fonts.
