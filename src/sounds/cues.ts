import {
  DEFENDED_CLASH,
  DIRECT_HIT,
  HIT_CLASH,
} from "../animations/anim-attack-defend.timing";
import {
  CLASH,
  FALLBACK_LENGTH,
  REVERSE_LENGTH,
  REVERSE_TURN_AT,
} from "../animations/anim-attack-redirect.timing";
import { discardSteps } from "../animations/anim-discard.timing";
import {
  DIAMONDS_LIGHT_AT,
  FLIP_AT,
  TRAY_FLIP_AT,
} from "../animations/anim-earn-card.timing";
import { CLOSE, FIRST_AT } from "../animations/anim-last-place.timing";
import { LANDS_AT } from "../animations/anim-played-card.timing";
import { HOME_LANDS_AT } from "../animations/anim-steal.timing";
import { podiumSteps } from "../animations/anim-podium.timing";
import { landsAt } from "../animations/anim-remove-letters.timing";
import { FLY_UP } from "../animations/anim-card-play.timing";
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
import {
  GROW_AT,
  PASS_SLIDE,
  PASS_SLIDE_AT,
  POINTS_POP_AT,
  roundEndSteps,
  rowBefore,
  TURN_AT,
} from "../animations/anim-round-end.timing";
import {
  closesShop,
  NOTICE_OUT,
  noticeCloses,
  SHOP_CLOSE,
} from "../animations/anim-shop-skip.timing";
import {
  boughtSeconds,
  boughtSteps,
  shopHold,
} from "../animations/anim-shop.timing";
import { FLY_DOWN } from "../animations/anim-ban-letter.timing";
import { LANDED_AT } from "../animations/card-details.timing";
import { selfPlay, SG, VD } from "../animations/self-play";
import {
  missedGuess,
  moves,
  nextSlide,
  travelOf,
} from "../animations/turn-slide.timing";
import { roundBands, tilePoints } from "../engine/roundPoints";
import type {
  GameState,
  PlayerId,
  PublicGameEvent,
  PublicTimer,
  PublicView,
} from "../engine/types";
import { publicView } from "../engine/view";
import { sceneSeconds } from "../hooks/useRevealing";

// Which sounds each event makes and when, as in docs/design/sounds.md.

/** Every sound the game plays. Each has a file with its name in this folder. */
const names = [
  "letter-right",
  "letter-wrong",
  "word-wrong",
  "card-turn",
  "card-play",
  "card-help",
  "boost",
  "card-spread",
  "letter-out",
  "card-arrive",
  "points-up",
  "streak-step",
  "streak-full",
  "word-right",
  "turn-slide",
  "turn-change",
  "round-start",
  "round-end",
  "score-grow",
  "card-free",
  "pedestal-rise",
  "podium-roll",
  "podium-win",
  "click",
  "timer-tick",
  "timer-up",
  "attack-hit",
  "attack-open",
  "attack-warning",
  "defense-block",
  "defense-capture",
  "defense-return",
  "letter-ban",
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

/** An event's scene waits for those before it. */
const secondsBefore = (event: PublicGameEvent, view: PublicView) =>
  view.events
    .filter((e) => e.id < event.id)
    .reduce((sum, e) => sum + sceneSeconds(e, view, false), 0);

/** A card leaves the hand, at once. */
const cardPlay: Cue = { name: "card-play", at: 0, speed: 1 };
const cardTurn = (at: number): Cue => ({ name: "card-turn", at, speed: 1 });

/** The sword of an attack's board, as the owner heard it: its drum lands just after the halves' clash. */
export const SWORD_AT = 0.79;
/** A countdown's low hit after the pick, as the list closes. */
export const PICK_AFTER = 0.45;

/** `attack-hit` swings this long before its chord, the impact. */
const SWING = 0.3;

/** An earned card appears this long into anim-earn-card, unless it leaves the streak tray. */
const ARRIVES_AT = 0.45;
/** Podium groups that start this close, in seconds, share one sound. */
const TOGETHER = 0.2;

/** The same for every card, so it never tells a face-down defense. */
const cardArrive = (at: number): Cue => ({
  name: "card-arrive",
  at,
  speed: 1,
});

function sceneSounds(
  event: PublicGameEvent,
  view: PublicView,
  reduced: boolean,
  fromDetails: boolean,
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
            cardTurn(at + (star ? STAR_TURN_AFTER : 0)),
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
    case "roundEnded": {
      const { end } = event;
      const scene = roundEndSteps({
        end,
        revealed: event.revealed.length,
        players: view.players.length,
        freeCard: false,
      });
      const before = secondsBefore(event, view);
      const guessed = end.kind === "guessed";
      // Only a guess pays for the letters it turns: each one's points pop in, on the same note.
      const pays = (tilePoints(end, event.revealed.length) ?? 0) > 0;
      const turned = scene.turning ? event.revealed : [];
      const tiles = turned.flatMap((_, i): Cue[] => {
        const at = before + TURN_AT + scene.turnGap * i;
        return [
          // The owner wants no flips under a right guess's own sound.
          ...(guessed ? [] : [cardTurn(at)]),
          ...(pays
            ? [
                {
                  name: "points-up" as const,
                  at: at + POINTS_POP_AT,
                  speed: 1,
                },
              ]
            : []),
        ];
      });
      const sound = (name: SoundName, at: number): Cue => ({
        name,
        at: before + at,
        speed: 1,
      });
      // Nothing grows or changes place with reduced motion.
      const grows =
        !reduced && view.players.some((p) => roundBands(p, end).word);
      // After a guess the pedestals rise already in order.
      const row = [...view.players].sort((a, b) => b.score - a.score);
      const passes =
        !reduced &&
        end.kind === "completed" &&
        rowBefore(row).some((p, i) => p !== row[i]);
      const passAt = scene.passAt + PASS_SLIDE_AT;
      return [
        ...(guessed ? [sound("word-right", 0)] : []),
        ...tiles,
        ...(end.kind === "nobody" ? [] : [sound("round-end", scene.titleAt)]),
        ...(grows ? [sound("score-grow", scene.risen + GROW_AT)] : []),
        ...(passes
          ? [
              sound("turn-slide", passAt),
              sound("turn-change", passAt + PASS_SLIDE),
            ]
          : []),
        ...(view.afterRound?.lastPlace.length
          ? [sound("card-free", scene.freeCardAt)]
          : []),
      ];
    }
    case "podium": {
      const before = secondsBefore(event, view);
      const { places, rise, winnersAt, titleAt } = podiumSteps(
        view.players.map((p) => p.score),
      );
      const win: Cue = { name: "podium-win", at: before + titleAt, speed: 1 };
      // Nothing rises with reduced motion.
      if (reduced) return [win];
      // The worst groups can start almost together: one sound for all of them.
      const starts = places
        .map((place) => rise(place)[0])
        .filter((at, i, all) => i === 0 || at - all[i - 1]! > TOGETHER);
      return [
        ...starts.map((at, i): Cue => ({
          name: "pedestal-rise",
          at: before + at,
          speed: steps[i]!,
        })),
        { name: "podium-roll", at: before + winnersAt, speed: 1 },
        win,
      ];
    }
    case "cardEarned": {
      const { source, card } = event;
      // The shop's own scene turns its card, and the others aren't drawn.
      if (source === "shop" || source === "start") return [];
      if (source === "lastPlace" && view.lastPlaceCards) return [];
      const before = secondsBefore(event, view);
      // It never turns over, and arrives in the thief's hand.
      if (source === "steal") return [cardArrive(before + HOME_LANDS_AT)];
      const streak = isStreakCard(event);
      // Once the round is over, a streak's card has no tray to leave.
      const flipAt = streak && view.turn ? TRAY_FLIP_AT : FLIP_AT;
      return [
        ...(streak
          ? [
              {
                name: "streak-full" as const,
                at: before + DIAMONDS_LIGHT_AT,
                speed: 1,
              },
            ]
          : []),
        // A captured card's own scene already sounds.
        ...(source === "prize" || source === "lastPlace"
          ? [cardArrive(before + ARRIVES_AT)]
          : []),
        // A face-down defense never turns, and reduced motion shows any card as it ends.
        ...(card.faceDown || reduced ? [] : [cardTurn(before + flipAt)]),
      ];
    }
    case "lastPlaceShown":
      // Once for all the cards, as the first one pops in.
      return [cardArrive(secondsBefore(event, view) + FIRST_AT)];
    case "shopBought": {
      const earned = view.events.find(
        (e) =>
          e.id > event.id && e.kind === "cardEarned" && e.source === "shop",
      );
      if (earned?.kind !== "cardEarned") return [];
      const { m, flipAt } = boughtSteps(event, view);
      return [
        cardArrive(m),
        ...(earned.card.faceDown || reduced ? [] : [cardTurn(flipAt)]),
      ];
    }
    case "doublePlayed":
    case "allOrNothingPlayed": {
      // The icon reaches the word's value, after the big card lands when it came from its details.
      const lands =
        secondsBefore(event, view) + LANDS_AT + (fromDetails ? LANDED_AT : 0);
      return [cardPlay, { name: "boost", at: lands, speed: 1 }];
    }
    case "cardPlayed":
      return [cardPlay];
    case "lettersRemoved": {
      const count = event.letters.length;
      return [
        cardPlay,
        // Several cards spread at the top first; reduced motion shows no card.
        ...(count > 1 && !reduced
          ? [{ name: "card-spread" as const, at: FLY_UP, speed: 1 }]
          : []),
        ...event.letters.map((_, i): Cue => ({
          name: "letter-out",
          at: landsAt(i, count),
          speed: steps[i] ?? steps.at(-1)!,
        })),
      ];
    }
    case "letterBanned":
      // The card lands on the letter; `card-play` sounded when it was played.
      return [
        {
          name: "letter-ban",
          at: secondsBefore(event, view) + FLY_DOWN,
          speed: 1,
        },
      ];
    case "attackHit": {
      // A Reverse, or a Deflect with nobody to pick, sent it back in this same
      // action: the hit's scene waits for theirs. A picked target's comes later.
      const redirect = view.events.find(
        (e) => e.id < event.id && e.kind === "attackRedirected",
      );
      const wait =
        redirect?.kind !== "attackRedirected"
          ? 0
          : redirect.defense === "reverse"
            ? REVERSE_LENGTH
            : FALLBACK_LENGTH;
      // As anim-attack-defend picks its scene: only a let-through had a countdown.
      const impact =
        view.lastActionType === "letAttackThrough" ? HIT_CLASH : DIRECT_HIT;
      return [{ name: "attack-hit", at: wait + impact - SWING, speed: 1 }];
    }
    case "attackDefended":
      return [
        {
          name:
            event.defense === "capture" ? "defense-capture" : "defense-block",
          at: DEFENDED_CLASH,
          speed: 1,
        },
      ];
    case "attackRedirected":
      return [
        { name: "defense-return", at: CLASH, speed: 1 },
        ...(event.defense === "reverse" && !reduced
          ? [cardTurn(REVERSE_TURN_AT)]
          : []),
      ];
    default:
      return [];
  }
}

/** The sounds of one event's scene. Reduced motion skips it: each sound's first plays, at once. */
export function soundsFor(
  event: PublicGameEvent,
  view: PublicView,
  reduced: boolean,
  /** The card was played from its open details, by `playedFromDetails`. */
  fromDetails = false,
): Cue[] {
  const cues = sceneSounds(event, view, reduced, fromDetails);
  return reduced
    ? cues
        .filter((cue, i) => cues.findIndex((c) => c.name === cue.name) === i)
        .map((cue) => ({ ...cue, at: 0 }))
    : cues;
}

/**
 * The sword as the turn player's card opens its attack board, by
 * `anim-card-play`'s test for it. Reduced motion opens no board. It plays on
 * its own: what the pick leads to must never cut it, or it would tell a defense.
 */
export const attackOpenSounds = (
  event: PublicGameEvent,
  view: PublicView,
  reduced: boolean,
): Cue[] =>
  !reduced &&
  event.kind === "cardPlayed" &&
  view.phase.kind === "choosingTarget" &&
  event.player === view.turn?.player
    ? [{ name: "attack-open", at: SWORD_AT, speed: 1 }]
    : [];

/**
 * The low hit as a defense countdown opens, the same for every defense. New:
 * another id, with all its time left, which an undo's restored one hasn't.
 * After a Reverse, or a Deflect with nobody to pick, it waits for their scene.
 */
export function attackWarningSounds(
  before: PublicView,
  view: PublicView,
  reduced: boolean,
): Cue[] {
  const timer = view.countdown;
  if (
    timer?.kind !== "reaction" ||
    timer.id === before.countdown?.id ||
    timer.remainingMs !== timer.durationMs
  )
    return [];
  const redirect = view.events.find((e) => e.kind === "attackRedirected");
  const at = reduced
    ? 0
    : redirect?.kind !== "attackRedirected"
      ? PICK_AFTER
      : redirect.defense === "reverse"
        ? REVERSE_LENGTH
        : FALLBACK_LENGTH;
  return [{ name: "attack-warning", at, speed: 1 }];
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

/** A wrong word guess, at once. No event says it. */
export const wrongWordSounds = (before: PublicView, view: PublicView): Cue[] =>
  missedGuess(before, view) === null
    ? []
    : [{ name: "word-wrong", at: 0, speed: 1 }];

/**
 * A Second Chance or an Extra Life played, at once, and its help as the card
 * lands. No event says it. With reduced motion, both at once.
 */
export function selfPlaySounds(
  before: PublicView,
  view: PublicView,
  reduced: boolean,
): Cue[] {
  const scene = selfPlay(before, view);
  if (!scene) return [];
  const at = reduced ? 0 : scene.card === "second-chance" ? SG.fly : VD.fly;
  return [cardPlay, { name: "card-help", at, speed: 1 }];
}

/** How long an event's scene covers the round that its action started. */
function secondsToRound(
  event: PublicGameEvent,
  view: PublicView,
  reduced: boolean,
): number {
  switch (event.kind) {
    case "lastPlaceClosed":
      return reduced ? 0 : CLOSE;
    case "incomingCardResolved":
      return reduced ? 0 : discardSteps(event.discard, true).length;
    case "shopBought": {
      if (!reduced)
        return (
          boughtSeconds(event, view) +
          (closesShop(event, view) ? SHOP_CLOSE : 0)
        );
      // Its result still shows, without moving.
      const earned = view.events.find(
        (e) => e.kind === "cardEarned" && e.source === "shop",
      );
      return shopHold(
        false,
        earned?.kind === "cardEarned" && earned.card.faceDown,
      );
    }
    default:
      return sceneSeconds(event, view, reduced);
  }
}

/** How long the last action's scenes play, by `pick`'s length for each. */
const totalSeconds = (
  view: PublicView,
  reduced: boolean,
  pick: typeof sceneSeconds,
): number =>
  view.events.reduce((sum, event) => sum + pick(event, view, reduced), 0);

const shoppersLeft = (view: PublicView) =>
  view.phase.kind === "shop" ? view.phase.order.length - view.phase.index : 0;

/**
 * The turn's pop for each new buyer, once the scene before them ends: when the
 * shop opens, or when fewer shoppers are left. An undo raises that count or
 * comes from another phase, and a pause or a reload keeps it.
 */
export function buyerSounds(
  before: PublicView,
  view: PublicView,
  reduced: boolean,
): Cue[] {
  if (
    view.phase.kind !== "shop" ||
    // The "nobody can buy" notice has no buyer.
    view.phase.nobodyCanBuy ||
    (before.phase.kind !== "roundEnd" &&
      shoppersLeft(before) <= shoppersLeft(view))
  )
    return [];
  // The shop opens as the round's scenes end; in it, a purchase with a buyer
  // after it holds its result shorter, as `sceneSeconds` counts it.
  const at = totalSeconds(
    view,
    reduced,
    before.phase.kind === "roundEnd" ? secondsToRound : sceneSeconds,
  );
  return [{ name: "turn-change", at, speed: 1 }];
}

/**
 * The sound of a new word, as the turn's plate sets off. Only a new round adds
 * a used word and has a turn: Play Again keeps the words, and an undo never
 * brings back a turn with more of them.
 */
export function roundStartSounds(
  before: GameState,
  state: GameState,
  reduced: boolean,
): Cue[] {
  if (!state.turn || state.usedWords.length <= before.usedWords.length)
    return [];
  const view = publicView(state);
  // The notice's Continuar sends no event: it leaves, and the veil lifts.
  const notice = noticeCloses(before, view) && !reduced ? NOTICE_OUT : 0;
  const at = view.events.reduce(
    (sum, event) => sum + secondsToRound(event, view, reduced),
    notice,
  );
  return [{ name: "round-start", at, speed: 1 }];
}

/** A sound later than this, in seconds, is worse than none. */
const MAX_LATE = 0.2;

/** In how many seconds to start a sound due `at`, after waiting `waited` for its file; null is too late. */
export const startIn = (at: number, waited: number): number | null =>
  waited - at > MAX_LATE ? null : Math.max(0, at - waited);

/** A tick as each of a running turn's last `seconds` appears, down to 1, then the buzzer at zero, also with no ticks. Every other countdown is silent. */
export function ticksFor(
  timer: PublicTimer | null,
  seconds: number,
  now: number,
): Cue[] {
  if (!timer || timer.kind !== "turn" || timer.endsAt === null) return [];
  const { endsAt, durationMs, remainingMs, heldUntil = -Infinity } = timer;
  const ticks = Array.from({ length: seconds }, (_, i) => (seconds - i) * 1000)
    .filter((left) => left <= durationMs && endsAt - left >= heldUntil)
    .map((left) => ({ left, at: (endsAt - left - now) / 1000 }))
    .filter(
      // The first tick of a whole countdown is due a moment before the screen hears of it.
      // A resumed one has less left, so it doesn't tick again.
      ({ left, at }) =>
        at >= (left === remainingMs && left === durationMs ? -MAX_LATE : 0),
    )
    .map(({ at }): Cue => ({ name: "timer-tick", at, speed: 1 }));
  // A turn waits at zero for the host, so a resume there has nothing left to announce.
  const upAt = (endsAt - now) / 1000;
  return remainingMs > 0 && upAt >= 0
    ? [...ticks, { name: "timer-up", at: upAt, speed: 1 }]
    : ticks;
}
