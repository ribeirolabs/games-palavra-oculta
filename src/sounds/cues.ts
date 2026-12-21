import {
  DIAMONDS_LIGHT_AT,
  FLIP_AT,
  TRAY_FLIP_AT,
} from "../animations/anim-earn-card.timing";
import {
  FIRST_TILE_AT,
  POINTS_AFTER,
  RIGHT_SHOWS_AT,
  STAR_POINTS_AFTER,
  STAR_TURN_AFTER,
  TILE_GAP,
  WORD_SHAKES_AT,
  letterSteps,
} from "../animations/anim-letter.timing";
import { moves, nextSlide, travelOf } from "../animations/turn-slide.timing";
import type { PlayerId, PublicGameEvent, PublicView } from "../engine/types";
import { sceneSeconds } from "../hooks/useRevealing";

// Which sounds each event makes and when, as in docs/design/sounds.md.

/** Every sound the game plays. Each has a file with its name in this folder. */
const names = [
  "letter-right",
  "letter-wrong",
  "card-turn",
  "points-up",
  "streak-step",
  "streak-full",
  "turn-slide",
  "turn-change",
  "click",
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

const isStreakCard = (event: PublicGameEvent) =>
  event.kind === "cardEarned" && event.source === "streak";

/** Which streak diamond the player's letter lands in the tray, from 1; 0 is none. */
function diamondOf(view: PublicView, player: PlayerId): number {
  // The round's last letter takes the tray away, and X-Ray doesn't count.
  if (!view.turn || view.lastActionType === "choosePosition") return 0;
  // The state already spent a full streak on its card.
  if (view.events.some(isStreakCard)) return view.settings.streakLength;
  return view.players.find((p) => p.id === player)?.streak ?? 0;
}

function sceneSounds(
  event: PublicGameEvent,
  view: PublicView,
  reduced: boolean,
): Cue[] {
  switch (event.kind) {
    case "letterRevealed": {
      const { player, positions, points, prize } = event;
      const diamond = diamondOf(view, player);
      const whole = Number.isInteger(points / positions.length);
      return [
        { name: "letter-right", at: RIGHT_SHOWS_AT, speed: 1 },
        ...positions.flatMap((position, i): Cue[] => {
          const at = FIRST_TILE_AT + TILE_GAP * i;
          const star = prize && position === view.prizePosition;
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
        ...(diamond > 0
          ? [
              {
                name: "streak-step" as const,
                at: letterSteps(positions.length, prize).diamondAt,
                speed: steps[diamond - 1]!,
              },
            ]
          : []),
      ];
    }
    case "letterMissed":
      return [{ name: "letter-wrong", at: WORD_SHAKES_AT, speed: 1 }];
    case "cardEarned": {
      if (!isStreakCard(event)) return [];
      // Its scene waits for those before it.
      const before = view.events
        .filter((e) => e.id < event.id)
        .reduce((sum, e) => sum + sceneSeconds(e, view, false), 0);
      return [
        { name: "streak-full", at: before + DIAMONDS_LIGHT_AT, speed: 1 },
        // Reduced motion shows the card already face up.
        ...(reduced
          ? []
          : [
              {
                name: "card-turn" as const,
                // Once the round is over, the card has no tray to leave.
                at: before + (view.turn ? TRAY_FLIP_AT : FLIP_AT),
                speed: 1,
              },
            ]),
      ];
    }
    default:
      return [];
  }
}

/** The sounds of one event's scene. Reduced motion skips it: each sound's first plays, at once. */
export function soundsFor(
  event: PublicGameEvent,
  view: PublicView,
  reduced: boolean,
): Cue[] {
  const cues = sceneSounds(event, view, reduced);
  return reduced
    ? cues
        .filter((cue, i) => cues.findIndex((c) => c.name === cue.name) === i)
        .map((cue) => ({ ...cue, at: 0 }))
    : cues;
}

/**
 * The sounds of the turn passing from `before` to `view`: the wooden plate sets
 * off, then lands. Only a new turn has a higher timer id: an undo restores a
 * lower one, and a new round comes from a round end, which has no timer.
 */
export function turnSounds(
  before: PublicView,
  view: PublicView,
  reduced: boolean,
): Cue[] {
  if (
    !before.turnTimer ||
    !view.turnTimer ||
    Number(view.turnTimer.id) <= Number(before.turnTimer.id)
  )
    return [];
  // From time 0, so its start is how long it waits.
  const slide = nextSlide(null, before, view, 0, 0, false);
  if (!slide || !moves(slide)) return [];
  // Held only when nothing plays before it, so it sets off at once.
  const at = (slide.start ?? 0) / 1000;
  const lands = { name: "turn-change" as const, speed: 1 };
  if (reduced) return [{ ...lands, at: 0 }];
  return [
    // From above, when the turn's player left, it doesn't slide.
    ...(slide.from === null
      ? []
      : [{ name: "turn-slide" as const, at, speed: 1 }]),
    { ...lands, at: at + travelOf(slide) },
  ];
}

/** A sound later than this, in seconds, is worse than none. */
const MAX_LATE = 0.2;

/** In how many seconds to start a sound due `at`, after waiting `waited` for its file; null is too late. */
export const startIn = (at: number, waited: number): number | null =>
  waited - at > MAX_LATE ? null : Math.max(0, at - waited);
