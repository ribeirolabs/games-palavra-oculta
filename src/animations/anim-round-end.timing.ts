// Timings of anim-round-end, in seconds. Only the "+2" pop's and those that set
// its length; the rest move here when a task changes them (decision 101).
import type { RoundEnd } from "../engine/types";

/** The "+2" badge pops in this long after its tile starts turning. */
export const POINTS_POP_AT = 0.38;
/** How long the pop lasts. */
export const POINTS_POP = 0.24;

/** The first hidden tile starts turning. */
export const TURN_AT = 0.3;
/** After the pedestals land, the guesser's grows at GROW_AT for GROW. */
export const GROW_AT = 0.45;
export const GROW = 1.1;
/** After a doubled word, Double's band opens DOUBLE_AFTER later for DOUBLE_OPEN. */
export const DOUBLE_AFTER = 0.25;
export const DOUBLE_OPEN = 0.6;
/** After a completed word, who overtakes slides to their place, this long after `passAt`. */
export const PASS_SLIDE_AT = 0.2;
export const PASS_SLIDE = 0.55;
/** Under a Toll it holds, then the Toll's part moves to the players who took it. */
export const TOLL_HOLD = 0.35;
export const TOLL_MOVE = 0.8;
/** The last-place card holds the bar back this long. */
export const FREE_CARD = 1.5;
/** The bar comes in, then everything holds. */
export const BAR = 0.35;
export const HOLD = 2.2;

/** The pedestals' rise: when the first starts, the gap to the next, and how long each takes. */
const RISE = {
  guessed: { after: 0.5, gap: 0.1, duration: 0.6 },
  completed: { after: 0.8, gap: 0.08, duration: 0.7 },
  nobody: { after: 0.95, gap: 0, duration: 0.8 },
};

/** The pedestals' row before the round's points, from the row as it ends. Ties keep their order. */
export const rowBefore = <P extends { score: number; roundPoints: number }>(
  row: P[],
): P[] =>
  [...row].sort((a, b) => b.score - b.roundPoints - (a.score - a.roundPoints));

/** The scene's step times, up to `length`, when it ends. */
export function roundEndSteps({
  end,
  revealed,
  players,
  freeCard,
}: {
  end: RoundEnd;
  /** How many tiles it turns over. */
  revealed: number;
  players: number;
  /** Whether anyone gets a last-place card. */
  freeCard: boolean;
}) {
  const { kind } = end;
  const guessed = kind === "guessed";
  const toll = end.kind === "guessed" && end.tolls ? TOLL_HOLD + TOLL_MOVE : 0;
  const double =
    end.kind === "guessed" && end.doubleTimes ? DOUBLE_AFTER + DOUBLE_OPEN : 0;
  const turning = kind !== "completed" && revealed > 0;
  const turnFor = guessed ? 0.5 : 0.65;
  const turnGap = guessed ? Math.min(0.4, 1.6 / (revealed - 1)) : 0.14;
  /** The tiles are done, and the word travels up. */
  const turned = turning
    ? TURN_AT + turnGap * (revealed - 1) + turnFor + (guessed ? 0.7 : 1.03)
    : 0;
  const titleAt = turned + 0.8;
  const riseAt = titleAt + RISE[kind].after;
  const { gap: riseGap, duration: riseFor } = RISE[kind];
  /** Every pedestal is up. */
  const risen = riseAt + riseGap * (players - 1) + riseFor;
  /** The last-place card, or the bar without one. */
  const freeCardAt =
    kind === "guessed"
      ? risen + GROW_AT + GROW + double + toll + 0.8
      : kind === "completed"
        ? risen + 2.55
        : risen + 0.7;
  const barAt = freeCard ? freeCardAt + FREE_CARD : freeCardAt;
  return {
    turning,
    turnFor,
    turnGap,
    turned,
    titleAt,
    riseAt,
    riseGap,
    riseFor,
    risen,
    /** After a completed word, whoever was overtaken starts to drop. */
    passAt: risen + 0.6,
    freeCardAt,
    barAt,
    length: barAt + BAR + HOLD,
  };
}
