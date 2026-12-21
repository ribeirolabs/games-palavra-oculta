import { expect } from "storybook/test";

import { t } from "../../i18n";

const sizes = [
  "480x600",
  "960x450",
  "960x600",
  "1024x768",
  "1440x900",
  "2560x1080",
  "2880x1800",
] as const;

/** For a story file's `parameters.viewport`: the windows `at` can take. */
export const viewport = {
  options: Object.fromEntries(
    sizes.map((size) => {
      const [width, height] = size.split("x");
      return [
        size,
        {
          name: `${width}×${height}`,
          styles: { width: `${width}px`, height: `${height}px` },
          type: "desktop",
        },
      ];
    }),
  ),
};

/** A story's `globals`: its window. */
export const at = (size: (typeof sizes)[number]) => ({
  viewport: { value: size, isRotated: false },
});

const overlap = (a: DOMRect, b: DOMRect) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
const within = (r: DOMRect, box: DOMRect) =>
  r.left >= box.left - 1 &&
  r.top >= box.top - 1 &&
  r.right <= box.right + 1 &&
  r.bottom <= box.bottom + 1;

const scrolls = (el: Element, axis: "X" | "Y") =>
  ["auto", "scroll"].includes(getComputedStyle(el)[`overflow${axis}`]);
const scrollBox = (el: Element) => {
  let box = el.parentElement;
  while (box && !scrolls(box, "Y")) box = box.parentElement;
  return box;
};
const name = (el: Element) =>
  `<${el.tagName.toLowerCase()}> ${el.getAttribute("aria-label") ?? el.textContent}`;

/** Why a line of text can't be read whole, or null. Text scrolled out of view is fine. */
function cut(text: Text, rect: DOMRect): string | null {
  let scrolled = false;
  for (let el = text.parentElement; el; el = el.parentElement) {
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    const clips = style.overflowX !== "visible" || el.matches("button");
    if (clips && (rect.left < box.left - 1 || rect.right > box.right + 1))
      return `cut at the side by ${el.tagName}`;
    // A line's rect is taller than its letters.
    if (
      clips &&
      !scrolled &&
      !scrolls(el, "Y") &&
      (rect.top < box.top - 4 || rect.bottom > box.bottom + 4)
    )
      return `cut at the top or bottom by ${el.tagName}`;
    if (scrolls(el, "Y")) scrolled = true;
  }
  return null;
}

/**
 * Checks the admin page in the story's window: nothing scrolls sideways, no
 * text is cut except inside `data-cut` (names and notes cut on purpose), and
 * every button, tile and star can be reached, with nothing over it.
 */
export async function expectPage(root: HTMLElement) {
  await document.fonts.ready;
  // The word is fitted again once the fonts are in.
  await new Promise((resolve) => setTimeout(resolve, 100));
  const problems: string[] = [];

  const all = [...root.querySelectorAll("*")];
  const boxes = all.filter((el) => scrolls(el, "Y") || scrolls(el, "X"));
  const positions = boxes.map((el) => el.scrollTop);
  for (const el of [document.documentElement, ...boxes])
    if (el.scrollWidth > el.clientWidth + 1)
      problems.push(`scrolls sideways: ${el.tagName} ${el.className}`);

  const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode as Text;
    if (!text.data.trim() || text.parentElement!.closest("[data-cut]"))
      continue;
    const range = document.createRange();
    range.selectNodeContents(text);
    for (const rect of range.getClientRects()) {
      const why = cut(text, rect);
      if (why) problems.push(`"${text.data}" is ${why}`);
    }
  }

  // The words page has no word board.
  const word = root.querySelector(`[aria-label="${t("ui-word.board")}"]`);
  // An invisible control can't be clicked, so it can't be covered either.
  const controls = [
    ...root.querySelectorAll("button"),
    ...(word?.querySelectorAll('[role="img"], svg') ?? []),
  ].filter((el) => el.checkVisibility({ visibilityProperty: true }));
  for (const el of controls) {
    el.scrollIntoView({ block: "nearest" });
    const r = el.getBoundingClientRect();
    const view = new DOMRect(0, 0, window.innerWidth, window.innerHeight);
    const box = scrollBox(el)?.getBoundingClientRect() ?? view;
    if (!within(r, view) || !within(r, box))
      problems.push(`out of view: ${name(el)}`);
    const hit = document.elementFromPoint(
      r.left + r.width / 2,
      r.top + r.height / 2,
    );
    if (!el.contains(hit)) problems.push(`covered: ${name(el)}`);
  }
  boxes.forEach((el, i) => (el.scrollTop = positions[i]!));

  const buttons = [...root.querySelectorAll("button")];
  buttons.forEach((a, i) => {
    for (const b of buttons.slice(i + 1))
      if (
        scrollBox(a) === scrollBox(b) &&
        overlap(a.getBoundingClientRect(), b.getBoundingClientRect())
      )
        problems.push(`overlap: ${name(a)} and ${name(b)}`);
  });

  await expect(problems.join("\n")).toBe("");
}
