// Timings of the marks leaving a player's name, in seconds (decision 101), and
// when each one starts. Values from MK in docs/design/animations/index.html.
import type { PlayerId, PublicView } from "../engine/types";
import { showsAt } from "../hooks/useBeforeLetter";
import { FIRST_TILE_AT } from "./anim-letter.timing";
import { boughtSeconds } from "./anim-shop.timing";

/**
 * The mark swells, then shrinks and fades; then its space closes. After a
 * turn change it waits a little before it starts.
 */
export const MARK_EXIT = {
  swell: 0.16,
  swellTo: 1.45,
  shrink: 0.24,
  shrinkTo: 0.3,
  close: 0.25,
  wait: 0.25,
} as const;
/** From the start, when the space starts closing, and when it is gone. */
export const MARK_CLOSES_AT = MARK_EXIT.swell + MARK_EXIT.shrink;
export const MARK_GONE_AT = MARK_CLOSES_AT + MARK_EXIT.close;

/** A right letter lifts a Curse where the first tile's "+1" would have shown. */
export const CURSE_LEAVES_AT = FIRST_TILE_AT + 0.45;

type MarkCard = "curse" | "block" | "toll" | "pressure";

const flags = [
  ["curse", "cursed"],
  ["block", "blocked"],
  ["toll", "tolled"],
  ["pressure", "pressured"],
] as const;

/** A mark leaving: `start` in document-timeline ms, or `null` while it waits for the next round. */
export interface LeavingMark {
  card: MarkCard;
  start: number | null;
}

export type Leaving = Record<PlayerId, LeavingMark[]>;

const waits = (v: PublicView) =>
  v.players.some((p) => p.waitingDouble || p.waitingAllOrNothing);

/** Seconds from `now` until a mark that `player` lost between the views leaves; null holds it. */
function delayOf(
  card: MarkCard,
  player: PlayerId,
  before: PublicView,
  view: PublicView,
  stage: boolean,
): number | null {
  if (!stage) return 0;
  if (
    card === "curse" &&
    view.events.some((e) => e.kind === "letterRevealed" && e.player === player)
  )
    return CURSE_LEAVES_AT;
  if (!view.turn) return null;
  // Every turn start makes a fresh turn timer with the next id; an undo brings back a lower one.
  const id = (v: PublicView) => Number(v.turnTimer?.id ?? -1);
  if (view.turnTimer && id(view) > id(before)) {
    // The last purchase starts the round: the mark waits for its scene to clear.
    const bought = view.events.find((e) => e.kind === "shopBought");
    if (bought?.kind === "shopBought")
      return boughtSeconds(bought, view) + MARK_EXIT.wait;
    const event = view.events.find(
      (e) => showsAt(e, view.events, false) !== null,
    );
    const lost = waits(before) && !waits(view);
    return ((event && showsAt(event, view.events, lost)) ?? 0) + MARK_EXIT.wait;
  }
  return 0;
}

/**
 * The marks leaving after `view`, from those leaving after `before`. A mark
 * leaves once its player's flag goes off, and an entry goes when its flag is
 * back on, or once the next turn is drawn if it is held or done.
 */
export function nextLeaving(
  leaving: Leaving,
  before: PublicView,
  view: PublicView,
  now: number,
  stage: boolean,
  reduced: boolean,
): Leaving {
  const done = (m: LeavingMark) =>
    m.start === null || now >= m.start + MARK_GONE_AT * 1000;
  const next: Leaving = {};
  for (const player of view.players) {
    const was = before.players.find((p) => p.id === player.id);
    const kept = (leaving[player.id] ?? []).filter(
      (m) =>
        !player[flags.find(([c]) => c === m.card)![1]] &&
        !(view.turn && done(m)),
    );
    const added =
      reduced || before.phase.kind === "podium" || !was
        ? []
        : flags
            .filter(([, flag]) => was[flag] && !player[flag])
            .map(([card]): LeavingMark => {
              const delay = delayOf(card, player.id, before, view, stage);
              return {
                card,
                start: delay === null ? null : now + delay * 1000,
              };
            });
    const all = [
      ...kept.filter((m) => !added.some((a) => a.card === m.card)),
      ...added,
    ];
    if (all.length > 0) next[player.id] = all;
  }
  return next;
}
