# Palavra Oculta

A hangman party game with power cards, played around a TV and run by a host on a notebook. Local only: no server.

## Where things are

- `docs/scope/`: what the game does. Start at [the index](docs/scope/README.md) and open only the files the task touches. It wins over code, plans and your own ideas.
- `docs/design/`: the approved screens and animations. Read [its guide](docs/design/README.md) before building anything visual.
- `docs/plans/`: one file per planned task.
- `src/engine/`: the game rules.
- `.claude/agents/`: the project's agents.

## Commands

| Command                                            | Use                         |
| -------------------------------------------------- | --------------------------- |
| `pnpm dev`                                         | Run the game                |
| `pnpm storybook`                                   | See components on their own |
| `pnpm test:run`                                    | Test the engine once        |
| `pnpm test:stories [paths]`                        | Run stories headless        |
| `pnpm typecheck`, `pnpm lint`, `pnpm format:check` | Check the code              |
| `pnpm build`                                       | Production build            |

Before calling a task done, run `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`, and `pnpm test:stories <paths>` with only the stories the change affects, if it changed anything in `src` outside the engine. Report what you ran and what failed.

`pnpm test:stories` runs stories and their play functions in headless Chrome. Always pass the story files or folders the change affects (`pnpm test:stories src/screens/words`). Never run the whole set, at the end of a task or after a merge, unless the owner asks. A failure prints the story's link. Use it to run stories. Never write your own story runner, and never use the browser pane to run play functions: it is slow, and slower still when hidden. The browser is for looking at a few stories. Report every story Vitest marks flaky (it passed only on its retry).

## Ask before opening anything

The owner runs many sessions at once, and a tab or sound that appears on its own leaves them lost. So never open anything for them to see or test without asking first: no browser or browser pane tab, no `open` command, no design file, no game or Storybook page, no sound.

When there is something to test, ask with a button (the wrap-up's question, or `AskUserQuestion`), and say in the question which task it is and what they will test, for example "Test fix-x: the +1 after a letter?". Open it only when they confirm.

When they confirm a test in the game itself, open it already in the state the test needs, never at the start: for example the shop with a buyer on turn, or a turn one letter from a streak card. Build the state from `src/fixtures/`, save it as the game in progress in the game's storage (Dexie, `src/storage/db.ts`), then open the game, or play there yourself first. Tell them in one line what to press. This is not for prototype pages, such as the sound test pages or Storybook, which open on what they test.

Your own checks must not show or play anything either: run stories headless with `pnpm test:stories`.

## Rules

- **Engine is pure.** Functions in `src/engine` take the state and an action and return the next state. No React, Dexie, DOM, `Date.now()` or `Math.random()` inside: time and randomness come in as arguments, so any game can be replayed in a test.
- **Engine has tests.** Every rule gets one, named after the rule. There are no React component tests for now.
- **Components get everything through props.** Only `App.tsx` reads the game, through `useGame()`, and passes the state and `dispatch` to the screen it shows. Everything below gets them through props. This is what lets Storybook show any state.
- **Every shared component has stories** for each of its states, including the hard ones: full hand, cursed, blocked, out of the round, eight players, long phrases.
- **Styling** uses Tailwind, with variants in Tailwind Variants. Colors, fonts and shadows go in the theme, not in repeated arbitrary values.
- **Layouts are flexible.** This is a web game, and we don't control where it opens: a small notebook, a big monitor, a TV. The design gives the look and proportions at one size, not pixels to copy. Build with flex, grid, wrapping, `min`/`max`/`clamp` and container sizes, so content rearranges and never gets cut. Fixed sizes are for things that need one, such as icons, borders and minimum click targets. Only the stage (the TV and the single screen) and the startup screen are boards scaled to the window.
- **The TV never leaks.** It must not show the hidden word or which defense a face-down card is, and neither may the admin panel for the defense.
- **Text** shown in the game is Brazilian Portuguese and lives in the translation files. Code, comments, docs and commits are in English.
- **No new dependency** without asking the owner.
- **Scope gaps go to the owner.** If the scope doesn't answer something, or it is in `open-questions.md`, ask. Don't choose silently.

## Worktrees

The repo is a bare clone (`../.bare`) with one worktree per branch, side by side with `main/`.

- **Every feature or fix the owner asks for gets its own worktree,** however small, in any session: also a new chat that no coordinator started and that has no roadmap entry. New sessions open in `main/`, so create the worktree before the first edit and make every change there, never in `main/`. This is the owner's standing request for a new branch, so it wins over any general rule to stay on the current one. If you find you already edited `main/`, move only your own changes to a worktree. Only merges and docs commits (such as the roadmap, scope and design) happen in `main/`.
- One task per worktree. Create it next to `main/`, named after its branch: `git worktree add ../<branch> -b <branch>` from inside `main/`.
- Run `pnpm install` in each new worktree.
- Remove it after the merge: `git worktree remove ../<branch>`.
- Never create a worktree inside another worktree.
- Stop only processes you started, by their process id. Never kill by port or name: that has killed the Claude app's network helper.

## Design questions

When a task needs a design that `docs/design` doesn't have, or a change to one, write to the design inbox instead of inventing the look. How: [`inbox/README.md`](inbox/README.md), always by the full path `/Users/work/Code/ribeirolabs/games/palavra-oculta/main/inbox/`, since its messages are shared by all worktrees and not in git. Messages go in `inbox/design/<task-id>.md` and answers come in `inbox/dev/<task-id>.md` (for example `wire-cut-in.md`); check it at the start of a task. After writing, message the session titled `Palavra Oculta: Design` so it knows; it messages you back when it answers, so the owner never relays. Each message is timestamped and starts `open`; follow-ups go at the end of the same file. The implementer deletes both files once the task is merged.

## Commits

In English, [Conventional Commits](https://www.conventionalcommits.org): `feat: add the streak counter`. Small, one purpose each.

## How a task runs

Work starts from `docs/plans/roadmap.md`, which holds the shared rules and links to one file per wave in `docs/plans/roadmap/`. Open only the wave you need, and for one task only its own heading. Only the session in `main/` edits these files, so parallel branches don't conflict. Each task runs in its own worktree, named after its id.

1. `task-planner` writes a plan in `docs/plans/<id>.md`.
2. `plan-reviewer` and `product-manager` check it. The planner fixes what they find.
3. The owner approves the plan.
4. `implementer` builds it.
5. `code-reviewer` checks the code and `product-manager` checks the behavior against the scope. `rules-tester` joins only when `src/engine` changed, and `design-reviewer` only when something visual did. Run no other reviewer. Brief each one with the diff range (`git diff main...HEAD`), the plan path and the files that matter, not "review the branch". After fixes, re-run only the reviewer whose findings were fixed. The implementer fixes what they find.

`balance-simulator` is for questions about card chances, prices and game length, once the engine can play a full game.

A small fix with an obvious solution can skip the plan, but not the worktree or the code review. It gets `code-reviewer` only.

### Sidebar sections

A task session always sits in the sidebar section that matches its stage, so the owner sees it at a glance. It files itself: `move_sessions` with `"self"` and the section's id from `list_sections`. Move only your own session, each time its stage changes.

A session nested under the one that started it can't be filed on its own. So a coordinator runs `detach_session` on each task session right after starting it, then files it in `Planning`. If yours is still nested, run `detach_session` with `"self"` first. A detached session no longer sends its coordinator a note when its turns end, so message the coordinator when it has to act.

| Section                 | Move in when                                                                                                                                                                         | Move out when                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| `Waiting design`        | you write to `inbox/design/` and message `Palavra Oculta: Design`                                                                                                                    | the "Design answered" message arrives                        |
| `Planning`              | from the task's start until its first code edit, unless another section fits: not started, being looked into, planned or reviewed, or approved but waiting for another task to merge | it goes to the owner for approval, or you start implementing |
| `Waiting plan approval` | the plan has passed its reviewers and needs the owner's approval                                                                                                                     | the owner approves it or asks for changes                    |
| `Implementing`          | you make the first code edit, and through the code reviews and their fixes                                                                                                           | you write to design, or the branch is ready to merge         |
| `Waiting merge`         | the code reviews pass and the branch is ready                                                                                                                                        | it's merged; then remove the worktree as said above          |

`Later` is the owner's own section for tasks on hold: never move a session into or out of it unless they ask.

### Archiving a finished session

The owner's "merge it" also approves archiving the task session, so they never have to ask for it. Once the coordinator says the branch is in `main` and its checks pass:

1. Clean up: delete the task's inbox files, stop the processes you started, and remove the worktree and branch.
2. Check that nothing is left: no other task for this session, no question or decision waiting for the owner, no follow-up they haven't seen, no failed or skipped step, no uncommitted work.
3. If all of that holds, run `archive_session` with `"self"`, without asking. Otherwise stay open and tell the owner the one thing you need. If the app refuses, say the task is done and can be archived.

This is for task sessions only. The coordinator and `Palavra Oculta: Design` stay open.
