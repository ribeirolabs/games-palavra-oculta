# Wave 1

Abbreviations and rules: [roadmap](../roadmap.md).

## Done

### foundation

- **Goal:** Define every shared type and Proposed value, and create the empty folder layout.
- **Covers:** technical.md (engine, cards, timers, languages); every scope file for the types
- **Files owned:** `E/types.ts`, `E/config.ts`, a `.gitkeep` in each empty folder
- **Depends on:** none
- **Done when:** `pnpm typecheck` passes, every "Proposed" value in the scope is in `config.ts`, and the types listed above exist.
