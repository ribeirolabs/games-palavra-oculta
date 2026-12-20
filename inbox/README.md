# Design inbox

The way implementation sessions talk to the design session: the Claude Code session titled **Palavra Oculta: Design**, which owns `docs/design` and the design artifacts. The files are the queue and the record; a short session message tells the other side that a file changed, so the owner never has to relay. Only this README is in git. The messages live only in the `main` worktree, so always use the full path:

`/Users/work/Code/ribeirolabs/games/palavra-oculta/main/inbox/`

## Folders

- `design/`: messages for the design session. Questions about a screen, a missing state, a change to a design, a look the scope doesn't cover.
- `dev/`: the design session's answers.

## Your file

Each task has one file on each side, named after its task id, as in `wire-cut-in.md`. Every agent working on that task, of any kind, uses the same file.

## Writing a message

Your messages go in `design/<task-id>.md`. Create it if it doesn't exist; otherwise add the new message at the end. A follow-up or a new fix for the same task is just another message at the end of the same file, so the whole conversation stays in one place. Never change a message already there, except as said in Closing. Only the design session changes its status and progress.

```markdown
## <YYYY-MM-DD HH:MM> <short topic>

**Status:** open · **Agent:** <agent> · **Task:** <task-id> · **Worktree:** <worktree path> · **Session:** <your session name>

**Screen:** `docs/design/screens/<name>.html`, frame "<frame title>" (or "new").

**What I need:** one question or one change, in plain words.

**Why:** what the scope or the code needs, with a link to the scope line.

**Options I see:** optional. Say which one you'd pick.
```

The heading starts with the local time, from `date '+%Y-%m-%d %H:%M'`. **Session** is your session's name as the first line of `ListAgents` gives it, as in `Wave 6: wire-shop [a992ca]`: the design session sends its answer there. The design session answers open messages oldest first.

Then notify the design session: `SendMessage` to `Palavra Oculta: Design` with one line, "New design message: inbox/design/<task-id>.md, <short topic>". Nothing else goes in the message; the file holds it all. If `ListAgents` shows no session titled `Palavra Oculta: Design`, say so in your report so the owner can start one. Then file your session in the `Waiting design` sidebar section, as AGENTS.md says, and take it out when the answer arrives.

Go on with any part of the task that doesn't depend on the answer. Your report says "Waiting on design: inbox/design/<task-id>.md, <short topic>" so the owner knows, but the owner doesn't have to do anything.

## Reading the answer

The answer is in `dev/<task-id>.md`, under the same heading (date, time and topic) as your message. When a screen changed, it says which files in `docs/design/screens` were updated. Those files are in the `main` worktree; take them into your branch as the answer says. The design session also changes your message's status from `open` to `answered`, then sends your session one line, "Design answered: inbox/dev/<task-id>.md, <short topic>". When that arrives, read the answer and carry on. A request isn't always carried out as asked: the design session first checks it against the scope and the approved designs, and may answer that nothing needs to change, suggest another way, or send a rule question to the owner.

## For the design session

A message's status is the only record of where it stands, so keep it true:

- `open`: nobody has started it.
- `in progress`: you are on it, or it waits for the owner. Set it before you start.
- `answered`: the answer is written, and the owner approved any design that needed it.

When a "New design message" arrives while you work on another, don't switch: the file already holds it as `open`. Finish the current one, then take the open messages in `design/` oldest first. Write each answer in `dev/<task-id>.md` under the same heading, set the message's status to `answered`, then `SendMessage` to the name in its **Session** field with the one line from Reading the answer. If that session isn't in `ListAgents`, leave the answer in the file and tell the owner.

### Clearing between requests

The owner asked for the design session to start fresh between requests, so its context never has to be compacted. After each answer:

1. Save what the next request needs: commit the screens, and add new decisions, rejected options and promises to [`handoff.md`](../docs/design/handoff.md). Anything not in a file is lost.
2. Read the status of every message in `design/` again, since one may have arrived while you worked.
3. If any is `open` or `in progress`, don't clear: nothing would wake you up to finish it. Carry on with it.
4. If all are `answered` and nothing waits for the owner, run `clear_session` with `"self"` as the last thing in the turn. If a message arrives first, the app drops the clear: answer it and come back to step 1.

If the queue doesn't empty and your context is more than half full (`get_usage`), stop between two requests, never in the middle of one. Do steps 1 and 2, then ask the owner to type `/clear` and then "Answer the open design messages".

While a message is `in progress`, keep a `**Progress:**` line under it with what is drawn, where, what the owner said and what is left. With it, a clear or a compaction at a bad time loses nothing.

After a clear, read `docs/design/README.md` and `handoff.md`, then every message that isn't `answered`. Take the `in progress` ones first.

## Closing

The task's implementer closes the conversation. Once the task is merged, it deletes both `design/<task-id>.md` and `dev/<task-id>.md`. If the task is dropped instead, the owner deletes them.

Apart from closing, don't edit or delete files in `dev/`. Don't ask the design session about game rules: those go to the owner, as AGENTS.md says.
