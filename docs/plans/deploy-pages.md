# Plan: deploy-pages

## Goal

Anyone can open the game at https://ribeirolabs.github.io/games-palavra-oculta/, and every merge to main updates it within a few minutes.

## Scope

- [technical.md](../scope/technical.md), "Hosting": "the game is a static site on GitHub Pages, at https://ribeirolabs.github.io/games-palavra-oculta/. It still runs entirely in the browser, with no server."
- [Roadmap](roadmap.md), Risks, "GitHub Pages (deploy-pages)": the owner enables Pages with "GitHub Actions" as the source, and every asset path must work under `/games-palavra-oculta/`.

## Files owned

From the roadmap: `vite.config.ts` (the `base` setting only), `.github/workflows/pages.yml`.

## Not included

- No Storybook deploy.
- No `404.html` or routing fallback: the app has one page and picks the view from `?view=tv`.
- No lint or test gate in the workflow (see Decisions).
- No custom domain.
- Enabling Pages in the repo settings: the owner does it (Settings → Pages → Source: GitHub Actions). Until then the deploy job fails, and the build job still shows whether the build works.

## Steps

### 1. The base path

- `vite.config.ts`: add `base: "/games-palavra-oculta/"` to the config object. Nothing else changes.
- It applies to `pnpm dev` too, which then serves at `http://localhost:5173/games-palavra-oculta/`, so a root path that would break on Pages breaks in dev first.
- Check:
  - `pnpm build && pnpm preview`, then open `http://localhost:4173/games-palavra-oculta/`. In DevTools Network, nothing fails: the JS and CSS bundles, the stone texture, `favicon.ico`, `apple-touch-icon.png`, `site.webmanifest` and its icons (relative paths in the manifest), and the fonts if `fonts` has merged (absolute Google URLs). `dist/index.html` shows the `/favicon.ico`, `/apple-touch-icon.png` and `/site.webmanifest` links rewritten with the base.
  - `?view=tv` under the base shows the TV placeholder.
  - `grep -rn "['\"]/[a-z]" src --include=*.ts --include=*.tsx` finds no root-relative asset or fetch path in code.
  - `pnpm storybook` still starts and shows the `Theme` stories with the stone texture.
  - All four commands pass.

### 2. The workflow

`.github/workflows/pages.yml`, following GitHub's own Pages workflow for static sites:

- `on`: `push` to `main`, and `workflow_dispatch` to run it by hand.
- `permissions`: `contents: read`, `pages: write`, `id-token: write`.
- `concurrency`: group `pages`, `cancel-in-progress: false`, so a deploy in progress finishes.
- Job `build` on `ubuntu-latest`:
  1. `actions/checkout`
  2. `pnpm/action-setup` with no version: it reads `packageManager` from `package.json`.
  3. `actions/setup-node` with `node-version-file: .nvmrc` and `cache: pnpm`.
  4. `pnpm install --frozen-lockfile`
  5. `pnpm build` (which runs `tsc -b` first)
  6. `actions/upload-pages-artifact` with `path: dist`
- Job `deploy`, `needs: build`, on `ubuntu-latest`, with `environment: { name: github-pages, url: ${{ steps.deployment.outputs.page_url }} }`, one step `actions/deploy-pages` with `id: deployment`.
- Use the latest major version of each action, checked on its releases page when writing the file, pinned by major tag (`@vN`).
- Check: a careful read against GitHub's "Deploy static content to Pages" starter workflow, and `actionlint .github/workflows/pages.yml` if it is installed on the machine (it is not a project dependency). `pnpm format:check` passes (Prettier formats YAML). After the merge and the owner enabling Pages, the Actions tab shows both jobs green and the URL serves the game.

## Stories

None.

## Risks and questions

- **Pages not enabled yet.** The first push to main runs the workflow and the deploy job fails until the owner enables Pages with "GitHub Actions" as the source. Re-run it with `workflow_dispatch` afterwards.
- **Root paths in later tasks.** Any later code that writes `"/x.png"` or `fetch("/x")` breaks on Pages. With the base also in dev, it breaks in `pnpm dev` first, where it is seen. Imported assets and `import.meta.env.BASE_URL` are safe. `tv-connection` already opens the TV with `location.pathname`, which keeps the base.
- **Shared origin.** All `ribeirolabs.github.io` sites share localStorage and IndexedDB, so the TV heartbeat key and the database name keep their `palavra-oculta` prefix (already done in `tv-connection` and planned in `storage-game-record`).

## Decisions for the owner

- Assumed: the base `/games-palavra-oculta/` applies in `pnpm dev` too, not only in the build. Why: a path that would break on Pages then breaks where it is built and seen. (confirmed by product-manager)
- Assumed: the workflow only builds (`tsc -b` and `vite build`) and deploys; it doesn't run lint or tests. Why: every task runs all four checks before merging, and the roadmap asks only for build and deploy. (confirmed by product-manager)
- Assumed: Node comes from `.nvmrc` (22) and pnpm from `packageManager` in `package.json`. Why: the same versions as local development, written in one place. (confirmed by product-manager)
