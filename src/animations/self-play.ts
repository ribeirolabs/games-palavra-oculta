import { waitingOf, type Waiting } from "../components/StageFooter/wells";
import type { PlayerId, PublicView } from "../engine/types";
import { t } from "../i18n";
import { ease, place, toLayer, track, type Box, type Play } from "./motion";
import { handOf } from "./undone-play";

// Second Chance and Extra Life are played on the player's own turn with nothing
// to pick, and emit no event: their scenes are told by what changed.

/**
 * Segunda chance, `SG` in docs/design/animations: the words and the ring fade
 * (`text`), the veil fades, the card flies to the name (`fly`) at `size` of a
 * 186 px card and fades over its last `gone`.
 */
export const SG = { text: 0.15, veil: 0.3, fly: 0.5, size: 0.3, gone: 0.1 };

/** Vida extra, `VD`: the card flies to the guesses left. `pop` is the number's swell: its scale, seconds up and back. */
export const VD = {
  fly: 0.5,
  size: 0.24,
  gone: 0.1,
  pop: [1.5, 0.12, 0.26] as const,
};

export interface SelfPlay {
  before: PublicView;
  after: PublicView;
  card: "second-chance" | "extra-life";
  player: PlayerId;
  /** Its place in the hand it left. */
  index: number;
  /** The cards still in that hand. */
  held: number;
  waiting: Waiting;
}

/** A rect of the page in `layer`'s canvas px, as `toLayer` measures an element. */
function rectIn(rect: DOMRect, layer: Element): Box {
  const base = layer.getBoundingClientRect();
  const k = base.width / 1920;
  return {
    x: (rect.x - base.x) / k,
    y: (rect.y - base.y) / k,
    w: rect.width / k,
    h: rect.height / k,
  };
}

const limitOf = (view: PublicView, id: PlayerId) =>
  view.players.find((p) => p.id === id)?.maxWrongGuesses ?? 0;

/** The turn player's Second Chance or Extra Life that this change played, if any. */
export function selfPlay(
  before: PublicView,
  after: PublicView,
): SelfPlay | null {
  const player = after.turn?.player;
  const card = after.lastCard;
  if (
    !player ||
    before.turn?.player !== player ||
    after.lastActionType !== "playCard" ||
    (card !== "second-chance" && card !== "extra-life")
  )
    return null;
  const [was, now] = [handOf(before, player), handOf(after, player)];
  const count = (hand: typeof was) =>
    hand.filter((c) => !c.faceDown && c.card === card).length;
  if (count(now) >= count(was)) return null;
  const phases = [before.phase.kind, after.phase.kind].join(" ");
  if (
    card === "second-chance"
      ? phases !== "afterMiss turn"
      : phases !== "turn turn" ||
        limitOf(after, player) <= limitOf(before, player)
  )
    return null;
  // The first place where the hands differ is the one it left.
  const index = was.findIndex(
    (c, i) => JSON.stringify(c) !== JSON.stringify(now[i]),
  );
  return {
    before,
    after,
    card,
    player,
    index,
    held: now.length,
    waiting: waitingOf(after.players.find((p) => p.id === player)),
  };
}

/** The player's panel in the stage's row. */
export const panelOf = (
  main: HTMLElement,
  view: PublicView,
  player: PlayerId,
) =>
  main.querySelector<HTMLElement>(
    `[data-part="players"] > :nth-child(${view.players.findIndex((p) => p.id === player) + 1})`,
  ) ?? undefined;

/** The guesses left in `within`, a player's panel or row, as `view` counts them. */
export function counterOf(
  within: Element | null | undefined,
  view: PublicView,
  player: PlayerId,
) {
  const p = view.players.find((p) => p.id === player);
  if (!p) return undefined;
  const label = t("ui-player-panel.guesses", {
    left: guessesLeft(view, player),
    max: p.maxWrongGuesses,
  });
  return [...(within?.querySelectorAll('[role="img"]') ?? [])].find(
    (el) => el.getAttribute("aria-label") === label,
  );
}

/** The wrong word guesses the player has left, as the panel shows them. */
export function guessesLeft(view: PublicView, player: PlayerId) {
  const p = view.players.find((p) => p.id === player);
  return p ? Math.max(0, p.maxWrongGuesses - p.wrongGuesses) : 0;
}

/**
 * The box, in `layer`, of a 186 × 252 card at the card's size, centred on the
 * player's name (Second Chance) or guesses counter (Extra Life) in the stage's row.
 */
export function target(
  main: HTMLElement,
  layer: HTMLElement,
  view: PublicView,
  player: PlayerId,
  card: SelfPlay["card"],
): Box | undefined {
  let box: Box | undefined;
  if (card === "second-chance") {
    const name = panelOf(main, view, player)?.querySelector(
      ":scope > :first-child > :first-child > :last-child",
    );
    if (!name) return undefined;
    // The div is `flex-1`: its text is narrower.
    const range = document.createRange();
    range.selectNodeContents(name);
    const text = rectIn(range.getBoundingClientRect(), layer);
    const div = toLayer(name, layer);
    box = {
      x: Math.max(text.x, div.x),
      y: text.y,
      w: Math.min(text.w, div.w),
      h: text.h,
    };
  } else {
    const counter = counterOf(panelOf(main, view, player), view, player);
    if (!counter) return undefined;
    box = toLayer(counter, layer);
  }
  const size = card === "second-chance" ? SG.size : VD.size;
  const [w, h] = [186 * size, 252 * size];
  return {
    x: box.x + box.w / 2 - w / 2,
    y: box.y + box.h / 2 - h / 2,
    w,
    h,
  };
}

/** The idle amount a card at rest moves by: shown on its own, or in the hand. */
export type IdleAmount = "--idle-card" | "--idle-hand";

/** `el`'s idle loops freeze where they are, and it flattens in 0.1 s. */
export function flatten(play: Play, el: Element, amount: IdleAmount) {
  const now = getComputedStyle(el).getPropertyValue(amount) || "0";
  for (const loop of el.getAnimations({ subtree: true }))
    if (loop instanceof CSSAnimation) loop.pause();
  track(play, el, { [amount]: now }, [[0, 0.1, { [amount]: 0 }]]);
}

/**
 * The card at `el`, whose box at rest is `rest`, flies from `from` to `to` in
 * `fly` seconds and fades over its last `gone`. Its idle motion, by `amount`,
 * freezes where it is and flattens.
 */
export function flyTo(
  play: Play,
  el: HTMLElement,
  rest: Box,
  from: Box,
  to: Box,
  fly: number,
  gone: number,
  amount: IdleAmount = "--idle-card",
) {
  play(
    el,
    [
      place(rest, from.x, from.y, from.w / 186),
      place(rest, to.x, to.y, to.w / 186),
    ],
    0,
    fly,
    ease.io,
  );
  play(el, [{ opacity: 1 }, { opacity: 0 }], fly - gone, gone);
  flatten(play, el, amount);
}
