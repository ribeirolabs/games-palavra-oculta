// Builds one HTML page where the owner reviews the game's words and themes.
// Run: node tools/word-review/build.mjs, then open tmp/word-review.html.
// Choices stay in the page's localStorage (one entry per version of the list); nothing here changes the word list.
// notes.json holds the reviewer's remarks: update it before a new review.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const out = new URL("tmp/word-review.html", root);

const words = JSON.parse(read("src/words/pt-BR.json"));
const names = Object.fromEntries(
  [
    ...read("src/i18n/pt-BR/categories.ts").matchAll(/^ {2}(\w+): "(.+)",$/gm),
  ].map(([, id, name]) => [id, name]),
);
for (const id of Object.keys(words))
  if (!names[id]) throw new Error(`No name for theme "${id}"`);

const notes = JSON.parse(read("tools/word-review/notes.json"));
const all = new Set(Object.values(words).flat());
for (const { word } of notes.doubts)
  if (!all.has(word)) throw new Error(`Doubt about a missing word: ${word}`);
// A suggestion already added to the list is no longer a suggestion
for (const id of Object.keys(notes.ideas))
  notes.ideas[id] = notes.ideas[id].filter((word) => !all.has(word));

// A new list starts a new review, so old choices never mix with it
const version = createHash("sha256")
  .update(JSON.stringify([words, names]))
  .digest("hex")
  .slice(0, 8);
const data = JSON.stringify({
  key: `word-review-${version}`,
  words,
  names,
  ...notes,
}).replace(/</g, "\\u003c");
const page = read("tools/word-review/page.html");
mkdirSync(new URL("./", out), { recursive: true });
writeFileSync(
  out,
  page.replace("/*DATA*/ null", () => data),
);
console.log(
  `${all.size} words, ${notes.doubts.length} doubts: ${out.pathname}`,
);
