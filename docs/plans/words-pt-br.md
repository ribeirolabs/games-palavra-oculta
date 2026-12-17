# Plan: words-pt-br

## Goal

Each round draws from a real Portuguese list of about 320 words and phrases in the eight scope categories, and the hint shows the category's name. The owner can review the whole list in one Storybook page that also flags any entry that breaks the rules.

## Scope

- [rules.md](../scope/rules.md), "Words and hints": the eight categories, "one JSON file in the code, generated beforehand (an LLM may write it) and reviewed by the owner", the characters rule ("only letters (accents and ç included), spaces and hyphens. No apostrophes, digits or other symbols"), phrases, no difficulty levels.
- [technical.md](../scope/technical.md), "Languages": "Word lists are kept per language."
- [Roadmap](roadmap.md), "Words" row: `src/words/index.ts` and `src/i18n/pt-BR/categories.ts` are replaced here. Done when: "Every entry has a category, phrases are included, and no word appears twice (no test: tests stay engine-only)."

## Files owned

From the roadmap: `src/words/`, `src/i18n/pt-BR/categories.ts`. That is:

- `src/words/pt-BR.json` (new): the list.
- `src/words/index.ts`: reads the JSON and keeps the `WordEntry` and `words` exports.
- `src/words/Words.stories.tsx` (new): the review page and the check.
- `src/i18n/pt-BR/categories.ts`: the eight category names.

## Not included

- No picking of words: `engine-start-round` does that from `words`.
- No difficulty, no per-game "used words" memory, no other language.
- No test: the roadmap keeps tests in the engine. The story is the check.

## Steps

### 1. Categories and the JSON shape

- `src/i18n/pt-BR/categories.ts`: eight keys, in the scope's order, keeping the file's format (`declare module` with `categories: typeof messages`):

  ```ts
  animals: "Animal",
  food: "Comida",
  places: "Lugar",
  objects: "Objeto",
  jobs: "Profissão",
  sports: "Esporte",
  moviesTv: "Filme e TV",
  expressions: "Expressão brasileira",
  ```

  Names are singular because the hint reads "Dica: Lugar" (`tv-round`). `animals` and `food` keep their keys, so the fixtures (`makeRound` uses `"food"`) still match.

- `src/words/pt-BR.json`: one object, one key per category, each an array of strings. For now it holds the ten sample entries from `index.ts`, under their categories. Keyed by category, an entry can't lack a category.
- `src/words/index.ts`:
  - Keeps `WordEntry` and `words: WordEntry[]` exactly as they are typed now.
  - `import list from "./pt-BR.json"`, then `words = Object.entries(list).flatMap(([category, entries]) => entries.map((word) => ({ word, category })))`, with one cast of the keys to `keyof Messages["categories"]`.
  - Before the cast, `list satisfies Record<keyof Messages["categories"], string[]>`, so a category missing from the JSON fails `pnpm typecheck`.
  - It still imports no i18n code, so the engine can import it.
- Check: `pnpm typecheck && pnpm lint && pnpm format:check && pnpm test:run`.

### 2. The review story

`src/words/Words.stories.tsx`, title `Words/List`, one story `All`:

- **Problems** at the top, one line per problem, or "No problems" when there are none. These are developer labels in a story, not game text, so they aren't translated. It lists:
  - A word that appears twice, compared after `fold()` from `src/engine/word.ts` (so "maçã" and "maca" collide), across all categories.
  - A character that isn't a lowercase letter, a space or a hyphen: every position must be a space, a hyphen or have `letterAt() !== null`, and the word must equal its `toLocaleLowerCase("pt-BR")` and its `normalize("NFC")`. A leading, trailing or doubled space or hyphen is also a problem.
  - A word with fewer than 4 or more than 20 letters (`letterCount()`).
  - A category with no name in `categories.ts`, a name with no words, or a category with fewer than 40 entries.
- **The list**: one section per category, with its translated name (`t("categories.<key>")`), its count and its words, phrases marked so the owner sees how many there are.
- Styling uses theme tokens only (no Tailwind default palette, theme-tokens removed it).
- Check: the story shows the ten samples and their problems (counts below 40). All four commands pass.

### 3. Fill the list

The implementer writes the words into `pt-BR.json`, following the rules below, then fixes everything the Problems section reports.

- **40 entries per category**, 320 in all. Each category has at least 5 phrases, and `expressions` and `moviesTv` are mostly phrases.
- **Form:** lowercase, accents as written in Portuguese, NFC. Only letters, single spaces and single hyphens. 4 to 20 letters.
- **Known to a Brazilian family**, from children to grandparents: everyday words, nothing rude, sexual, violent, political or religious, and no person's name.
- **By category:**
  - `animals`: Brazilian and well-known animals ("tamanduá", "bicho-preguiça").
  - `food`: dishes, fruits and drinks ("pão de queijo", "brigadeiro").
  - `places`: Brazilian cities, states and landmarks, well-known countries, and everyday places ("padaria", "pão de açúcar").
  - `objects`: things found at home, school or work ("guarda-chuva").
  - `jobs`: professions ("bombeiro", "cabeleireiro").
  - `sports`: sports and well-known sports words ("vôlei de praia", "escanteio").
  - `moviesTv`: films, series, novelas and cartoons by their Brazilian title, popular across ages ("o rei leão", "tropa de elite", "chaves"). Titles with digits, colons or apostrophes are left out.
  - `expressions`: idioms everyone uses ("pisar na bola", "engolir sapo", "quebrar o galho").
- Keep the ten sample entries.
- Check: the story's Problems section is empty and every category shows 40. All four commands pass. The owner reviews the list in the story (see Decisions).

## Stories

- `Words/List` → `All`: the problems and the whole list by category.

## Risks and questions

- **Importing JSON.** `tsconfig.app.json` doesn't set `resolveJsonModule`. If `pnpm typecheck` refuses the import in step 1, don't edit the tsconfig (not owned): load it with `import.meta.glob("./pt-BR.json", { eager: true, import: "default" })`, cast it to `Record<keyof Messages["categories"], string[]>`, and rely on the story's category check instead of `satisfies`. Report which one was used.
- **Engine tests that read `words`.** `engine-start-round` runs in the same wave. If its tests assert which word a seed picks from the real list, this list breaks them on merge. Its plan should pass its own list or assert only that the word is one of `words`.
- **Quality of an LLM-written list.** Some words may be too obscure or too regional. The owner's review is the fix: a changed word is a one-line JSON edit.
- **Long phrases.** 20 letters plus spaces can need two lines on the board. `ui-word` covers long phrases.

## Decisions for the owner

- Assumed: category keys `animals`, `food`, `places`, `objects`, `jobs`, `sports`, `moviesTv`, `expressions`, named "Animal", "Comida", "Lugar", "Objeto", "Profissão", "Esporte", "Filme e TV" and "Expressão brasileira". Why: the scope's list, in the singular to match the design's hint "Dica: Lugar". (changed by product-manager: singular instead of plural)
- Assumed: the JSON is one object keyed by category (`{ "animals": ["jacaré", …] }`), not a list of `{ word, category }`. Why: every entry has a category by construction, and it is easier to review. (confirmed by product-manager)
- Assumed: the implementer writes 40 entries per category (320), which the owner reviews afterwards in the `Words/List` story. Why: the scope allows an LLM to write the list and asks for the owner's review; the owner is away. (confirmed by product-manager)
- Assumed: entries have 4 to 20 letters, are lowercase, family-friendly and contain no person's name. Why: the scope sets no length; short words are too easy to guess, and longer phrases crowd the board. (confirmed by product-manager)
- Assumed: "appears twice" is checked after removing accents and across categories, so "maçã" and "maca" count as the same word. Why: players call letters without accents, so the two would play the same. (confirmed by product-manager)
- Assumed: movies and TV use the Brazilian title, and titles with digits, colons or apostrophes are left out. Why: the characters rule. (confirmed by product-manager)
