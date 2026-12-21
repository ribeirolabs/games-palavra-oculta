import {
  FIRST_TILE_AT,
  POINTS_AFTER,
  RIGHT_SHOWS_AT,
  STAR_POINTS_AFTER,
  STAR_TURN_AFTER,
  TILE_GAP,
  WORD_SHAKES_AT,
} from "../animations/anim-letter.timing";
import type { PublicGameEvent, PublicView } from "../engine/types";

// Which sounds each event makes and when, as in docs/design/sounds.md.

/** Every sound the game plays. Each has a file with its name in this folder. */
const names = [
  "letter-right",
  "letter-wrong",
  "card-turn",
  "points-up",
] as const;
export type SoundName = (typeof names)[number];

const urls = import.meta.glob<string>("./*.mp3", {
  eager: true,
  query: "?url",
  import: "default",
});
export const files = Object.fromEntries(
  names.map((name) => [name, urls[`./${name}.mp3`]]),
) as Record<SoundName, string>;

export interface Cue {
  name: SoundName;
  /** Seconds from the scene's start. */
  at: number;
  /** Faster is also higher. */
  speed: number;
}

/** Each step of a sound that repeats is higher than the one before, up to the last. */
const steps = [1, 1.12, 1.26, 1.5, 1.68];

function sceneSounds(
  event: PublicGameEvent,
  { prizePosition }: Pick<PublicView, "prizePosition">,
): Cue[] {
  switch (event.kind) {
    case "letterRevealed": {
      const { positions, points, prize } = event;
      const whole = Number.isInteger(points / positions.length);
      return [
        { name: "letter-right", at: RIGHT_SHOWS_AT, speed: 1 },
        ...positions.flatMap((position, i): Cue[] => {
          const at = FIRST_TILE_AT + TILE_GAP * i;
          const star = prize && position === prizePosition;
          // Points that don't divide evenly all arrive with the last tile.
          const scores = points > 0 && (whole || i === positions.length - 1);
          return [
            {
              name: "card-turn",
              at: at + (star ? STAR_TURN_AFTER : 0),
              speed: 1,
            },
            ...(scores
              ? [
                  {
                    name: "points-up" as const,
                    at: at + (star ? STAR_POINTS_AFTER : POINTS_AFTER),
                    speed: whole ? (steps[i] ?? steps.at(-1)!) : 1,
                  },
                ]
              : []),
          ];
        }),
      ];
    }
    case "letterMissed":
      return [{ name: "letter-wrong", at: WORD_SHAKES_AT, speed: 1 }];
    default:
      return [];
  }
}

/** The sounds of one event's scene. Reduced motion skips it: each sound plays once, at once. */
export function soundsFor(
  event: PublicGameEvent,
  view: Pick<PublicView, "prizePosition">,
  reduced: boolean,
): Cue[] {
  const cues = sceneSounds(event, view);
  return reduced
    ? [...new Set(cues.map((cue) => cue.name))].map((name) => ({
        name,
        at: 0,
        speed: 1,
      }))
    : cues;
}

/** A sound later than this, in seconds, is worse than none. */
const MAX_LATE = 0.2;

/** In how many seconds to start a sound due `at`, after waiting `waited` for its file; null is too late. */
export const startIn = (at: number, waited: number): number | null =>
  waited - at > MAX_LATE ? null : Math.max(0, at - waited);
