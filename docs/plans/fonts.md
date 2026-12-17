# Plan: fonts

## Goal

Every screen and story shows the design's real lettering: Frank Ruhl Libre for titles and names, Share for the interface, Bree Serif for position numbers and Work Sans for the big letters. Until now they fell back to Georgia, Trebuchet MS and Arial.

## Scope

- [technical.md](../scope/technical.md): "Fonts: the four design fonts load from Google Fonts, so the game needs internet the first time it opens."
- [design/README](../design/README.md): open the HTML in a browser to see the real fonts. Every design file loads the same Google Fonts URL:
  `https://fonts.googleapis.com/css2?family=Bree+Serif&family=Frank+Ruhl+Libre:wght@500;700&family=Share:wght@400;700&family=Work+Sans:wght@800&display=swap`
- [Roadmap](roadmap.md), "Theme" row: `src/index.css` already imports `src/theme/fonts.css` and defines the `font-title`, `font-ui`, `font-position` and `font-letter` tokens. This task only fills `fonts.css`.

## Files owned

From the roadmap: `src/theme/fonts.css`, `public/fonts/*`.

`public/fonts/` stays empty: the fonts come from Google, not from the repo.

## Not included

- No self-hosted font files and no offline fallback. The scope accepts needing internet on first open.
- No change to the font tokens in `src/index.css` or to `Theme.stories.tsx` (theme-tokens owns both). The existing `Fonts` story is the check.
- No `<link>` in `index.html` (see Decisions).
- No extra weights beyond the design's: Frank Ruhl Libre 500 and 700, Share 400 and 700, Work Sans 800, Bree Serif 400.

## Steps

### 1. `@font-face` rules from Google Fonts

- Fetch the design's URL above with a current Chrome user agent, so Google answers with `woff2` files:
  `curl -A "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36" "<url>"`.
- Replace the comment in `src/theme/fonts.css` with:
  - A comment naming the source URL, so the rules can be fetched again.
  - The `/* latin */` block of each family and weight from Google's answer, copied as is (`font-family`, `font-style`, `font-weight`, `font-display: swap`, `src: url(https://fonts.gstatic.com/...) format('woff2')`). Drop the `unicode-range` line, since only one subset is kept. Latin covers every Portuguese letter (á, â, ã, à, é, ê, í, ó, ô, õ, ú, ç). Skip the `latin-ext`, `vietnamese`, `hebrew` and `cyrillic` blocks.
  - The family names must match the tokens exactly: `"Frank Ruhl Libre"`, `"Share"`, `"Bree Serif"`, `"Work Sans"`.
- Check:
  - `pnpm storybook`, story `Theme` → `Fonts`: each line is drawn in its font. Open `docs/design/screens/tv-round.html` in the same browser and compare the letterforms (the Share digits, the Frank Ruhl names, the Work Sans tile letters, the Bree Serif position numbers).
  - DevTools Network in `pnpm dev`: the `woff2` files load from `fonts.gstatic.com` with no error.
  - `pnpm build && pnpm preview`: same. The URLs are absolute, so the GitHub Pages base (`deploy-pages`) doesn't affect them.
  - `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run` pass (Prettier formats CSS: run `pnpm prettier --write src/theme/fonts.css`).

## Stories

None added. The `Fonts` story from theme-tokens shows the four families.

## Risks and questions

- **Versioned URLs.** The `fonts.gstatic.com` paths include a font version. Google keeps old versions online, so they keep working. To update, fetch the URL again and paste the new blocks.
- **Default weight in the story.** The `Fonts` story draws at weight 400. Frank Ruhl Libre and Work Sans have no 400 here, so the browser uses the nearest loaded weight (500 and 800). That is expected: components set the design's weight.
- **First open offline** shows the fallback fonts, as the scope accepts.

## Decisions for the owner

- Assumed: `fonts.css` holds the `@font-face` rules copied from Google's CSS (latin subset), pointing at `fonts.gstatic.com`, instead of `@import url(https://fonts.googleapis.com/...)` or a `<link>` in `index.html`. Why: `index.css` imports `fonts.css` after `@import "tailwindcss"`, and a browser ignores an `@import` that comes after other rules; a `<link>` in `index.html` would not reach Storybook, where the `Fonts` story is the check. The fonts still load from Google Fonts, as the scope says. (confirmed by product-manager)
- Assumed: `public/fonts/` stays empty. Why: the scope says the fonts load from Google Fonts, so nothing is self-hosted. (confirmed by product-manager)
