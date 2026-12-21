import type { ActionInput, CardId, PlayerId } from "../engine/types";
import { boardParts, wordIn } from "../animations/attack-board";
import { t } from "../i18n";
import { realHand, shown, stageWord } from "./anim-double";

// A card played onto a pick, and taken back: its actions and what shows, for
// the stories of anim-attack-open and anim-cancel-play.

export const playCard = (card: CardId): ActionInput => ({
  type: "playCard",
  player: "nina",
  card,
});
export const aim = (target: PlayerId): ActionInput => ({
  type: "chooseTarget",
  target,
});
export const pause = (reason: "manual" | "menu"): ActionInput => ({
  type: "setPause",
  reason,
  paused: true,
});
export const heldCard = (root: HTMLElement, card: CardId) =>
  realHand(root)?.querySelector<HTMLElement>(
    `[aria-label="${t(`i18n-cards.${card}.name`)}"]`,
  );
export const pickCard = '[data-part="picker-card"], [data-part="pick-card"]';
/** Every place the played card shows in: the pick, the flight, the hand. */
export const cardsShown = (root: HTMLElement, card: CardId) =>
  [
    ...root.querySelectorAll(`${pickCard}, [data-part="flying-card"]`),
    heldCard(root, card),
  ].filter(shown).length;
export const wordsShown = (root: HTMLElement) =>
  stageWord(root).split("+").length;
export const centre = (el: Element) => {
  const { x, y, width, height } = el.getBoundingClientRect();
  return { x: x + width / 2, y: y + height / 2, width, height };
};
/** Within a pixel, in place and size. */
export const near = (
  a: ReturnType<typeof centre>,
  b: ReturnType<typeof centre>,
): boolean =>
  Math.hypot(a.x - b.x, a.y - b.y, a.width - b.width, a.height - b.height) <
  1.5;

/** Where an attack board's parts under `root` are, in stage widths, and how opaque. */
export function boardNow(root: Element) {
  const { board, bandWord, rows, ...parts } = boardParts(
    root.querySelector<HTMLElement>('[data-part="picker-card"]')!,
  );
  const { width } = board.getBoundingClientRect();
  const x = (el?: Element) => centre(el!).x / width;
  const opacity = (el?: Element) => Number(getComputedStyle(el!).opacity);
  // The x of a half's corner at the top, "polygon(0px 0px, 1040px 0px, …"
  const corner = (el: Element | undefined, i: number) =>
    parseFloat(
      getComputedStyle(el!).clipPath.replace("polygon(", "").split(",")[i]!,
    ) / 1920;
  const word = centre(wordIn(bandWord)!);
  return {
    attack: corner(parts.attackHalf, 1),
    players: corner(parts.playersHalf, 0),
    diagonal: x(parts.diagonal),
    word: word.y / width,
    wordSize: word.width / width,
    band: opacity(parts.band),
    headline: opacity(parts.headline),
    headlineAt: x(parts.headline),
    who: opacity(parts.who),
    caption: opacity(parts.caption),
    row: opacity(rows[0]),
    rowAt: x(rows[0]),
    lastRow: opacity(rows.at(-1)),
  };
}

/** Moves the running scene to `seconds`, to measure it in one go. */
export const seek = (root: HTMLElement, seconds: number) =>
  root
    .querySelector("main")!
    .getAnimations({ subtree: true })
    .filter((a) => !(a instanceof CSSTransition || a instanceof CSSAnimation))
    .forEach((a) => (a.currentTime = seconds * 1000));

/** For `beforeEach`. Only this query is faked, and only while the story runs. */
export const fakeReducedMotion = () => {
  const real = window.matchMedia;
  window.matchMedia = (query) =>
    query === "(prefers-reduced-motion: reduce)"
      ? ({ matches: true } as MediaQueryList)
      : real.call(window, query);
  return () => {
    window.matchMedia = real;
  };
};
