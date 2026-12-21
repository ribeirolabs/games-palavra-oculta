// Builds one HTML page that plays sound options over an approved animation.
// How to use it: docs/design/sound-workflow.md
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const sounds = new URL("src/sounds/", root);
const out = new URL("tmp/sound-test.html", root);

const configPath = process.argv[2];
if (!configPath) {
  console.error("Usage: node tools/sound-test/build.mjs <config.json>");
  process.exit(1);
}
const config = JSON.parse(readFileSync(configPath, "utf8"));

// Every version in the folder: letter-right-1.mp3, letter-right-2.mp3..., then letter-right.mp3
const files = readdirSync(sounds);
const data = {};
const rows = config.sounds.map((sound) => {
  const versions = files
    .map((name) => name.replace(/\.mp3$/, ""))
    .filter((name) => new RegExp(`^${sound.file}(-\\d+)?$`).test(name))
    .sort(
      (a, b) =>
        (a === sound.file) - (b === sound.file) ||
        a.localeCompare(b, "en", { numeric: true }),
    );
  for (const name of versions)
    data[name] = readFileSync(new URL(`${name}.mp3`, sounds)).toString(
      "base64",
    );
  return {
    ...sound,
    options: versions.map((name) => {
      const n = name.slice(sound.file.length + 1);
      const note = sound.names?.[n];
      return [name, n ? (note ? `${n}: ${note}` : `Version ${n}`) : "Final"];
    }),
  };
});

let html = readFileSync(
  new URL("docs/design/animations/index.html", root),
  "utf8",
);
/** The page is the design's own, so a changed line there must fail here, not go silent. */
function swap(from, to) {
  if (html.split(from).length !== 2)
    throw new Error(`The animation page changed, not found once: ${from}`);
  html = html.replace(from, () => to);
}
if (!new RegExp(`\\b${config.scene}(\\(\\)\\{|:)`).test(html))
  throw new Error(`No scene "${config.scene}"`);

// Where the game's scene differs from the design's
for (const [from, to] of config.swaps ?? []) swap(from, to);
swap(
  '<div id="ui">',
  `<style>#gs{display:none!important}#snd{display:grid;gap:8px}#snd b{min-width:110px}#snd button:disabled{opacity:.45;cursor:default}</style><div id="ui"><div id="snd"></div>`,
);
// Tell the sounds which stretch of the scene each frame crosses
swap(
  "if(run&&t<end){t=Math.min(end,t+d*speed);",
  "if(run&&t<end){const p=t;t=window.__now?.()??Math.min(end,t+d*speed);window.__cross?.(p,t);",
);
// Browsers stay silent until a click, so the scene waits for one
swap(
  "load(ALL[h0]?h0:Object.keys(ALL)[0],!matchMedia('(prefers-reduced-motion:reduce)').matches);",
  `const SCENE=${JSON.stringify(config.scene)};load(SCENE,false);window.__go=(from=0,play=true)=>{if(!window.__now)load(SCENE,false);t=from;run=play;draw(t);ui()};`,
);
// The page's own controls start the scene from 0, which for a countdown is a long silence
if (rows.some((row) => row.last))
  swap(
    "#gs{display:none!important}",
    "#ui>:not(#snd){display:none!important}#box{pointer-events:none}",
  );
// Room for the buttons under the stage
swap(
  "(H-250)",
  `(H-${(rows.some((row) => row.last) ? 90 : 300) + rows.reduce((n, r) => n + 1 + !!r.patterns + !!r.last, 0) * 60})`,
);

/** Runs in the page. */
function page(rows, data) {
  const ctx = new AudioContext();
  const clips = {};
  const pick = {};
  // What played, for checking the page without hearing it
  const log = (window.__log = []);
  // A click waits for this, or an early one would be silent
  const ready = Promise.all(
    Object.keys(data).map(async (name) => {
      const bytes = Uint8Array.from(atob(data[name]), (c) => c.charCodeAt(0));
      const buffer = await ctx.decodeAudioData(bytes.buffer);
      const peak = buffer
        .getChannelData(0)
        .reduce((max, x) => Math.max(max, Math.abs(x)), 0);
      clips[name] = { buffer, peak: peak || 1 };
    }),
  );
  const playing = new Set();
  let timers = [];
  let clicks = 0;
  const later = (run, ms) => timers.push(setTimeout(run, ms));
  // Every click stops what the last one started, then begins once the sounds can play
  const fresh = async (run) => {
    const click = ++clicks;
    timers.forEach(clearTimeout);
    timers = [];
    playing.forEach((source) => source.stop());
    window.__now = null;
    window.__go(begin(), false);
    await Promise.all([ctx.resume(), ready]);
    if (click === clicks) run();
  };
  // Every version plays at its row's peak level, or the louder one always seems better
  const play = (row, i, speed = speedOf(row, i), when = 0) => {
    const name = pick[row.file];
    const clip = clips[name];
    if (!clip) return;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = clip.buffer;
    source.playbackRate.value = speed;
    gain.gain.value = row.level / clip.peak;
    source.connect(gain).connect(ctx.destination);
    source.onended = () => playing.delete(source);
    playing.add(source);
    source.start(when);
    log.push(name);
  };
  window.__cross = (from, to) => {
    if (window.__now) return;
    for (const row of rows)
      row.at.forEach(
        (at, i) => i >= first(row) && from < at && to >= at && play(row, i),
      );
  };
  // A countdown row can be heard with only its last few times, and with other speeds
  const last = {};
  const pattern = {};
  const first = (row) => row.at.length - (last[row.file] ?? row.at.length);
  const speedOf = (row, i) =>
    (row.patterns?.[pattern[row.file]] ?? row.speeds)?.[i] ?? 1;
  const begin = () => {
    const row = rows.find((r) => r.last);
    return row ? Math.max(0, row.at[first(row)] - 0.3) : 0;
  };
  // A countdown is planned on the audio clock and the picture follows it, so a slow frame
  // never delays or drops a tick
  const countdown = rows.some((row) => row.last);
  const scene = (times = 1) => {
    const from = begin();
    const span = window.__end() - from;
    const start = ctx.currentTime + 0.05;
    for (let n = 0; n < times; n++)
      for (const row of rows)
        row.at.forEach(
          (at, i) =>
            i >= first(row) &&
            play(row, i, undefined, start + n * span + at - from),
        );
    window.__now = () => {
      const passed = Math.max(0, ctx.currentTime - start);
      return passed < times * span ? from + (passed % span) : window.__end();
    };
    window.__go(from);
  };
  const go = () => fresh(() => (countdown ? scene() : window.__go()));

  const box = document.getElementById("snd");
  const addRow = (label) => {
    const el = document.createElement("div");
    el.className = "r";
    const name = document.createElement("b");
    name.textContent = label;
    el.append(name);
    box.append(el);
    return (text, onclick) => {
      const button = document.createElement("button");
      button.textContent = text;
      button.onclick = onclick;
      el.append(button);
      return button;
    };
  };
  for (const row of rows) {
    const add = addRow(row.label);
    if (!row.options.length) {
      add("Not made yet").disabled = true;
      continue;
    }
    pick[row.file] = row.start ? `${row.file}-${row.start}` : row.options[0][0];
    const buttons = [...row.options, [null, "Off"]].map(([name, text]) => {
      const button = add(text, () => {
        pick[row.file] = name;
        buttons.forEach((b) => b.setAttribute("aria-pressed", b === button));
        go();
      });
      button.setAttribute("aria-pressed", name === pick[row.file]);
      return button;
    });
    const choose = (label, options, state) => {
      const add = addRow(label);
      state[row.file] = options[0][0];
      const buttons = options.map(([value, text], i) => {
        const button = add(text, () => {
          state[row.file] = value;
          buttons.forEach((b) => b.setAttribute("aria-pressed", b === button));
          go();
        });
        button.setAttribute("aria-pressed", i === 0);
        return button;
      });
    };
    if (row.patterns)
      choose(
        "Pattern",
        Object.keys(row.patterns).map((name) => [name, name]),
        pattern,
      );
    if (row.last)
      choose(
        "How long",
        row.last.map((n) => [n, `Last ${n}`]),
        last,
      );
  }
  const add = addRow("Try it");
  add("Play it all", go);
  for (const row of rows)
    if (row.options.length)
      add(`Only ${row.label}`, () =>
        fresh(() => {
          const from = first(row);
          row.at.forEach(
            (at, i) =>
              i >= from &&
              later(() => play(row, i), (at - row.at[from]) * 1000),
          );
        }),
      );
  // A sound that climbs over several turns, heard step after step
  for (const row of rows)
    if (row.options.length && row.climb)
      add(`${row.label}: ${row.climb.length} steps`, () =>
        fresh(() =>
          row.climb.forEach((speed, i) =>
            later(() => play(row, 0, speed), i * 600),
          ),
        ),
      );
  add("Three times in a row", () =>
    fresh(() =>
      countdown
        ? scene(3)
        : [0, 1, 2].forEach((n) =>
            later(() => window.__go(), n * window.__end() * 1000),
          ),
    ),
  );
  add("Stop", () => fresh(() => {}));
}

const script = `<script>(${page})(${JSON.stringify(rows)},${JSON.stringify(data)})</script>`;
const end = html.lastIndexOf("</body>");
mkdirSync(new URL("./", out), { recursive: true });
writeFileSync(out, html.slice(0, end) + script + html.slice(end));
console.log(`${Object.keys(data).length} sounds: ${out.pathname}`);
