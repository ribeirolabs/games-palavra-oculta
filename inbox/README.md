# Design inbox

The way implementation agents talk to the owner's design chat (Claude on claude.ai, which made `docs/design` and owns the design canvas). Only this README is in git. The messages live only in the `main` worktree, so always use the full path:

`/Users/work/Code/ribeirolabs/games/palavra-oculta/main/inbox/`

## Folders

- `design/`: messages for the design chat. Questions about a screen, a missing state, a change to a design, a look the scope doesn't cover.
- `dev/`: the design chat's answers.

## Your file

Each task has one file on each side, named after its task id, as in `wire-cut-in.md`. Every agent working on that task, of any kind, uses the same file.

## Writing a message

Your messages go in `design/<task-id>.md`. Create it if it doesn't exist; otherwise add the new message at the end. A follow-up or a new fix for the same task is just another message at the end of the same file, so the whole conversation stays in one place. Never change a message already there, except as said in Closing.

```markdown
## <YYYY-MM-DD HH:MM> <short topic>

**Status:** open · **Agent:** <agent> · **Task:** <task-id> · **Worktree:** <worktree path>

**Screen:** `docs/design/screens/<name>.html`, frame "<frame title>" (or "new").

**What I need:** one question or one change, in plain words.

**Why:** what the scope or the code needs, with a link to the scope line.

**Options I see:** optional. Say which one you'd pick.
```

The heading starts with the local time, from `date '+%Y-%m-%d %H:%M'`. The design chat answers open messages oldest first.

Then tell the owner in your report: "Waiting on design: inbox/design/<task-id>.md, <short topic>". Go on with any part of the task that doesn't depend on the answer.

## Reading the answer

The answer is in `dev/<task-id>.md`, under the same heading (date, time and topic) as your message. When a screen changed, it says which files in `docs/design/screens` were updated. Those files are in the `main` worktree; take them into your branch as the answer says. The design chat also changes your message's status from `open` to `answered`. A request isn't always carried out as asked: the design chat first checks it against the scope and the approved designs, and may answer that nothing needs to change, suggest another way, or send a rule question to the owner.

## Closing

The task's implementer closes the conversation. Once the task is merged, it deletes both `design/<task-id>.md` and `dev/<task-id>.md`. If the task is dropped instead, the owner deletes them.

Apart from closing, don't edit or delete files in `dev/`. Don't ask the design chat about game rules: those go to the owner, as AGENTS.md says.
