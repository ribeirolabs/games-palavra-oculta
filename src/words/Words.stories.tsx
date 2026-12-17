import type { Meta, StoryObj } from "@storybook/react-vite";
import { fold, letterAt, letterCount } from "../engine/word";
import type { MessageKey } from "../engine/types";
import { t } from "../i18n";
import names from "../i18n/pt-BR/categories";
import list from "./pt-BR.json";

const meta: Meta = { title: "Words/List" };
export default meta;

const MIN_ENTRIES = 40;
const MIN_LETTERS = 4;
const MAX_LETTERS = 20;

// Developer labels for the owner's review, not game text.
function problems(): string[] {
  const found: string[] = [];
  const lists: Record<string, string[]> = list;
  const seen = new Map<string, string>();

  for (const key of Object.keys(names)) {
    if (!(key in lists))
      found.push(`Category "${key}" has a name but no words`);
  }

  for (const [category, entries] of Object.entries(lists)) {
    if (!(category in names))
      found.push(`Category "${category}" has no name in categories.ts`);
    if (entries.length < MIN_ENTRIES)
      found.push(
        `Category "${category}" has ${entries.length} entries, fewer than ${MIN_ENTRIES}`,
      );

    for (const word of entries) {
      const at = `"${word}" (${category})`;
      const key = fold(word);
      const first = seen.get(key);
      if (first) found.push(`${at} repeats ${first}`);
      else seen.set(key, at);

      const bad = Array.from(word).filter(
        (char, i) => char !== " " && char !== "-" && letterAt(word, i) === null,
      );
      if (bad.length > 0)
        found.push(
          `${at} has characters that aren't allowed: ${bad.join(" ")}`,
        );
      if (word !== word.toLocaleLowerCase("pt-BR"))
        found.push(`${at} isn't lowercase`);
      if (word !== word.normalize("NFC")) found.push(`${at} isn't NFC`);
      if (/^[ -]|[ -]$|[ -]{2}/.test(word))
        found.push(`${at} has a leading, trailing or doubled space or hyphen`);

      const letters = letterCount(word);
      if (letters < MIN_LETTERS || letters > MAX_LETTERS)
        found.push(
          `${at} has ${letters} letters, outside ${MIN_LETTERS} to ${MAX_LETTERS}`,
        );
    }
  }
  return found;
}

function isPhrase(word: string): boolean {
  return word.includes(" ");
}

function WordList() {
  const found = problems();
  return (
    <div className="flex flex-col gap-8 text-cream-100">
      <section aria-label="Problems">
        <h2 className="text-lg font-bold">Problems</h2>
        {found.length === 0 ? (
          <p className="text-correct-405">No problems</p>
        ) : (
          <ul className="list-disc pl-6 text-wrong-420">
            {found.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        )}
      </section>

      {Object.entries(list).map(([category, entries]: [string, string[]]) => (
        <section key={category} aria-label={category}>
          <h2 className="text-lg font-bold">
            {t(`categories.${category}` as MessageKey)}{" "}
            <span className="text-iron-480">
              ({category}): {entries.length} entries,{" "}
              {entries.filter(isPhrase).length} phrases
            </span>
          </h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {entries.map((word) => (
              <li
                key={word}
                className={isPhrase(word) ? "text-brass-300" : undefined}
              >
                {word}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export const All: StoryObj = { render: () => <WordList /> };
