import type { MessageKey } from "../engine/types";

const modules = import.meta.glob<Record<string, string>>(
  ["./pt-BR/*.ts", "!./pt-BR/*.test.ts"],
  { eager: true, import: "default" },
);

// './pt-BR/i18n-cards.ts' becomes 'i18n-cards'
const messages: Record<string, Record<string, string>> = Object.fromEntries(
  Object.entries(modules).map(([path, file]) => [
    path.slice("./pt-BR/".length, -".ts".length),
    file,
  ]),
);

/** Splits the key at the first `.`; returns the key itself when the text is missing. */
export function t(
  key: MessageKey,
  vars?: Record<string, string | number>,
): string {
  const dot = key.indexOf(".");
  const text = messages[key.slice(0, dot)]?.[key.slice(dot + 1)];
  if (text === undefined) return key;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    vars && Object.hasOwn(vars, name) ? String(vars[name]) : match,
  );
}
