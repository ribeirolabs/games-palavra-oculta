// Live progress page: `pnpm progress`, then open the printed address.
// Reads the roadmap, the worktrees and the Claude desktop app's own files.
// `--check` compares what was parsed with the count table in roadmap.md.
import { execFile } from "node:child_process";
import { glob, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { homedir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const here = import.meta.dirname;
const root = path.resolve(here, "../..");
const roadmap = path.join(root, "docs/plans/roadmap");
// ponytail: these are the app's private files (macOS path), so an app update can
// move them. The page then still works from the roadmap and worktrees alone.
const app = path.join(homedir(), "Library/Application Support/Claude");
const run = promisify(execFile);
const git = async (cwd, ...args) =>
  (await run("git", ["-C", cwd, ...args])).stdout;

async function readTasks() {
  const tasks = [];
  for (const wave of ["1", "2", "3", "4", "5", "6", "7", "8", "later"]) {
    const file = wave === "later" ? "later.md" : `wave-${wave}.md`;
    let done = false;
    for (const line of (await readFile(path.join(roadmap, file), "utf8")).split(
      "\n",
    )) {
      const task = tasks.at(-1);
      if (line.startsWith("## ")) done = line === "## Done";
      else if (line.startsWith("### "))
        tasks.push({
          id: line.slice(4).trim(),
          wave,
          done,
          goal: "",
          deps: [],
        });
      else if (line.startsWith("- **Goal:**"))
        task.goal = line.slice(11).trim().replaceAll("`", "");
      else if (line.startsWith("- **Depends on:**"))
        task.deps = line
          .slice(17)
          .replace(/\([^)]*\)/g, "")
          // What follows the first sentence is commentary, not dependencies
          .split(". ")[0]
          .replace(/\bscreens\b/, "screen-single, screen-admin, screen-tv")
          .match(/[a-z][a-z0-9-]+/g);
    }
  }
  const ids = new Set(tasks.map((task) => task.id));
  for (const task of tasks)
    task.deps = (task.deps ?? []).filter((id) => ids.has(id));
  return tasks;
}

/** The sidebar section each session is filed in, by session id. */
async function readSections() {
  const config = JSON.parse(
    await readFile(path.join(app, "claude_desktop_config.json"), "utf8"),
  );
  const scopes = Object.values(
    config.preferences?.epitaxyPrefs?.["dframe-group-scopes"] ?? {},
  );
  const names = new Map(
    scopes.flatMap((scope) => scope.groups ?? []).map((g) => [g.id, g.name]),
  );
  return new Map(
    scopes
      .flatMap((scope) => Object.entries(scope.assignments ?? {}))
      .map(([key, group]) => [key.replace(/^code:/, ""), names.get(group)]),
  );
}

/** The newest session for each task, matched by a title like "Wave 6: <id>". */
async function readSessions() {
  const sections = await readSections();
  const found = new Map();
  for await (const file of glob("claude-code-sessions/*/*/local_*.json", {
    cwd: app,
  })) {
    let session;
    try {
      session = JSON.parse(await readFile(path.join(app, file), "utf8"));
    } catch {
      continue; // being written right now: the next refresh gets it
    }
    if (!session.cwd?.startsWith(path.dirname(root))) continue;
    const id = session.title?.split(": ").at(-1);
    const rank = (s) => (s.isArchived ? 0 : 1e15) + s.lastActivityAt;
    if (found.has(id) && rank(found.get(id)) > rank(session)) continue;
    found.set(id, {
      ...session,
      section: sections.get(session.sessionId),
    });
  }
  return found;
}

/** Branch name -> whether it changed anything outside docs. */
async function readWorktrees() {
  const list = await git(root, "worktree", "list", "--porcelain");
  const trees = [
    ...list.matchAll(/^worktree (.+)\nHEAD .+\nbranch refs\/heads\/(.+)$/gm),
  ];
  return new Map(
    await Promise.all(
      trees.map(async ([, dir, branch]) => {
        const changed = await Promise.all([
          git(dir, "diff", "--name-only", "main...HEAD"),
          git(dir, "--no-optional-locks", "status", "--porcelain").then((out) =>
            out.replace(/^.../gm, ""),
          ),
        ]).catch(() => []);
        const files = changed.join("\n").split("\n").filter(Boolean);
        return [branch, files.some((file) => !file.startsWith("docs/"))];
      }),
    ),
  );
}

const SECTIONS = {
  "Waiting merge": "merge",
  "Waiting plan approval": "approve",
  "Waiting design": "design",
  Implementing: "building",
  Planning: "planning",
};

function statusOf(task, session, worktrees, unfinished) {
  const open = session && !session.isArchived;
  if (task.done) return "done";
  if (open && SECTIONS[session.section]) return SECTIONS[session.section];
  if (open) return worktrees.get(task.id) ? "building" : "planning";
  if (worktrees.has(task.id)) return "parked";
  if (task.deps.some((id) => unfinished.has(id))) return "blocked";
  return task.wave === "later" ? "later" : "ready";
}

async function snapshot() {
  const warnings = [];
  const [tasks, sessions, worktrees] = await Promise.all([
    readTasks(),
    readSessions().catch(() => {
      warnings.push("Could not read the Claude app's sessions.");
      return new Map();
    }),
    readWorktrees(),
  ]);
  const unfinished = new Set(tasks.filter((t) => !t.done).map((t) => t.id));
  return {
    warnings,
    tasks: tasks.map((task) => {
      const session = sessions.get(task.id);
      return {
        ...task,
        deps: task.deps.filter((id) => unfinished.has(id)),
        status: statusOf(task, session, worktrees, unfinished),
        working: Boolean(session?.turnOpenAt && !session.isArchived),
        link: session && `claude://claude.ai/epitaxy/${session.sessionId}`,
      };
    }),
  };
}

async function check() {
  const { tasks } = await snapshot();
  const table = await readFile(
    path.join(root, "docs/plans/roadmap.md"),
    "utf8",
  );
  let ok = true;
  for (const [, file, todo, done] of table.matchAll(
    /\(roadmap\/(?:wave-)?(\w+)\.md\)\s*\|\s*(\d+)\s*\|\s*(\d+)/g,
  )) {
    const wave = tasks.filter((task) => task.wave === file);
    const got = [
      wave.filter((t) => !t.done).length,
      wave.filter((t) => t.done).length,
    ];
    const same = got[0] === +todo && got[1] === +done;
    ok &&= same;
    console.log(
      `${same ? "ok" : "MISMATCH"} ${file}: to do ${got[0]}, done ${got[1]}`,
    );
  }
  for (const t of tasks.filter((t) => !t.done))
    console.log(t.status.padEnd(9), t.id, t.deps.length ? `<- ${t.deps}` : "");
  process.exitCode = ok ? 0 : 1;
}

if (process.argv.includes("--check")) await check();
else {
  const port = 4170;
  const files = {
    "/": [path.join(here, "index.html"), "text/html; charset=utf-8"],
    "/stone.png": [path.join(root, "src/theme/stone.png"), "image/png"],
  };
  createServer(async (request, response) => {
    try {
      if (request.url === "/data") {
        const body = JSON.stringify(await snapshot());
        response.setHeader("content-type", "application/json");
        return response.end(body);
      }
      // The app's embedded browser ignores claude:// links, so macOS opens them
      const session = /^\/open\/(local_[0-9a-f-]+)$/.exec(request.url)?.[1];
      if (session) {
        const ours = request.headers["sec-fetch-site"] === "same-origin";
        if (request.method !== "POST" || !ours)
          return response.writeHead(403).end();
        await run("open", [`claude://claude.ai/epitaxy/${session}`]);
        return response.writeHead(204).end();
      }
      const file = files[request.url];
      if (!file) return response.writeHead(404).end();
      const body = await readFile(file[0]);
      response.setHeader("content-type", file[1]);
      response.end(body);
    } catch (error) {
      console.error(error);
      response.writeHead(500).end();
    }
  }).listen(port, "127.0.0.1", () =>
    console.log(`Progress: http://localhost:${port}`),
  );
}
