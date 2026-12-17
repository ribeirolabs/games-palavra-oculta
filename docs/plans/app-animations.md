# Plan: app-animations

## Goal

After each action, the screens play one animation per event it produced (a letter, a card earned, an attack), in order. A reload or an undo never replays an animation. Nobody sees it until the `anim-*` tasks add their files and the `screen-*` tasks render the registry.

## Scope

- Design `animations` (each scene belongs to one `anim-*` file).
- [technical.md](../scope/technical.md), "Game engine": the engine is pure and previous states can be restored (undo).
- [Roadmap](roadmap.md), "Animations" row: "plays one for each event in `state.events` (the events of the last action), in order. After an undo it plays nothing." `GameState.events` holds only the events of the last action, and event ids come from `nextId`.

## Files owned

From the roadmap: `src/animations/index.tsx`. Under the "Tests and stories" rule, also `src/animations/index.stories.tsx`.

## Not included

- No animation. The registry plays nothing until an `anim-*` file exists.
- `anim-startup`: it isn't driven by events, so the registry doesn't list it.
- No rendering in the screens: `screen-single`, `screen-tv` and `screen-admin` render `<Animations view={view} />`.
- No undo: `storage-undo` restores states, under the contract below.
- No tests: only the engine has them. The story is the check.

## Contract with storage-undo

`storage-undo` restores the previous state with `events: []`, in every tab. Every other field, `nextId` and `lastAction` included, is restored as it was. The queue relies on it: an empty list resets `lastId`, so an undo plays nothing and the next action's reused ids play.

## Steps

### 1. The registry

`src/animations/index.tsx`:

- `export interface AnimationProps { event: PublicGameEvent; view: PublicView; onDone: () => void }`. Each `anim-*.tsx` default-exports one component with these props and calls `onDone` when it finishes.
- A table typed `Record<GameEvent["kind"], string>` names the file for each event kind, so TypeScript flags a kind with no entry:
  - `letterRevealed`, `letterMissed` → `anim-letter`
  - `cardEarned` → `anim-earn-card`
  - `attackHit`, `attackDefended` → `anim-attack-defend`
  - `attackRedirected` → `anim-attack-redirect`
  - `roundEnded` → `anim-round-end`
  - `podium` → `anim-podium`
  - `shopBought`, `shopSkipped` → `anim-shop`
- `export function AnimationQueue({ view, files }: { view: PublicView; files: Partial<Record<string, ComponentType<AnimationProps>>> })`. It keeps `lastId`, the id of the last event played or already seen:
  - **Mount:** `lastId` starts at the highest id in `view.events` (0 when empty), so a reload doesn't replay the last action.
  - **Empty list:** when `view.events` is empty, `lastId` becomes 0. Event ids restart from the restored `nextId` after an undo, so the next action's events must not be compared with ids seen before it.
  - **Playing:** it plays the first event with an id above `lastId` whose file exists. An event with no file is skipped and never blocks the queue. It renders that one component, keyed by the event id, and `onDone` sets `lastId` to that id, which moves on to the next event.
  - **A new action during an animation** replaces the list: the queue continues with the new events, and the old ones that hadn't played yet are dropped.
- `export function Animations({ view }: { view: PublicView })`: `AnimationQueue` with the files from `import.meta.glob(["./anim-*.tsx", "!./*.stories.tsx"], { eager: true, import: "default" })`, keyed by file name (`"./anim-letter.tsx"` becomes `anim-letter`).
- Check: `pnpm typecheck && pnpm lint`.

### 2. The story

`src/animations/index.stories.tsx`, title `App/Animations`. It renders `AnimationQueue` with two fake files (`anim-letter` and `anim-earn-card`), each showing its event kind and id for 500 ms, then calling `onDone`. The story keeps a small history of `{ events, nextId }`. Buttons: "Action" (three new events from `nextId`: a letter, an `attackHit` with no fake file, a card), "Action with no events", and "Undo" (restores the previous entry's `nextId` with `events: []`, as `storage-undo` will). The labels are developer text, not game text.

- Check: in `pnpm storybook`, each case below behaves as written. All four commands pass.

## Stories

One interactive story, `Queue`, checked by hand:

- **In order, skipping a missing file:** "Action" plays the letter, then the card. The `attackHit` between them is skipped.
- **Undo:** "Action" twice, then "Undo": nothing plays. The next "Action" reuses the undone ids, and plays.
- **Undo after an action with no events:** "Action", "Action with no events", "Undo": nothing plays, and the next "Action" plays.
- **Mount:** the story starts with one event already in the view, and it doesn't play.

## Risks and questions

- **The contract with `storage-undo`** (above). Without it, undoing an action that had no events (such as a pass) would bring back the letter events before it, and they would play again, since an empty list resets `lastId`. The roadmap's `storage-undo` row should say so.
- **The contract with the `anim-*` tasks** is a default-exported component with `AnimationProps`, in the file the kind table names. An `anim-*` plan that wants another file name or several files needs this table changed, which is a small task of its own.

## Decisions for the owner

- Assumed: undo restores the previous state with an empty `events` list, so the registry has nothing to replay, in every tab. Why: event ids restart from the restored `nextId`, so ids alone can't tell an old event from a new one after an undo. (confirmed by product-manager)
- Assumed: an action that arrives while an animation plays cuts to its own events, and the older events that hadn't played are dropped. Why: the screen must follow the game; a queue that falls behind would show moves that are already over. (confirmed by product-manager)
