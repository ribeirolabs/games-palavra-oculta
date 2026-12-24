import { reduce } from "../engine/reduce";
import { startTimer } from "../engine/timer";
import type {
  ActionInput,
  CardId,
  GameState,
  HeldCard,
  PauseReason,
  Player,
  PlayerId,
  ScreenMode,
} from "../engine/types";
import { makePlayer, makeRound, makeState, sampleSettings } from ".";
import { crowd, longRound } from "./ui-admin-moments-smaller";

export const up = (card: CardId): HeldCard => ({
  card,
  faceUp: true,
  roundsLeft: null,
});
export const down = (card: CardId): HeldCard => ({
  card,
  faceUp: false,
  roundsLeft: null,
});

/** How far the attack went. */
export type ReactionPath =
  /** Nina blocks Davi, whose countdown opens. */
  | "countdown"
  /** Davi deflects. With `two`, it falls back on Nina instead of a pick. */
  | "pick"
  /** Davi sends it to Leo, whose countdown opens. */
  | "deflected"
  /** Leo sends it back to Davi, whose second countdown opens. */
  | "reversed";

const attack = (card: CardId): ActionInput[] => [
  { type: "playCard", player: "nina", card },
  { type: "chooseTarget", target: "davi" },
];
const pick: ActionInput[] = [{ type: "playDefense", card: "deflect" }];
const deflected: ActionInput[] = [
  ...pick,
  { type: "chooseRedirectTarget", target: "leo" },
];

/** The actions after the attack that reach each path. */
const steps: Record<ReactionPath, ActionInput[]> = {
  countdown: [],
  pick,
  deflected,
  reversed: [...deflected, { type: "playDefense", card: "reverse" }],
};

const davi = [down("deflect"), down("shield")];
const leo = [down("reverse")];

const cast: Player[] = [
  makePlayer("nina", { name: "Nina", score: 8 }),
  makePlayer("davi", { name: "Davi", score: 4, hand: davi }),
  makePlayer("leo", { name: "Leo", score: 2, hand: leo }),
  makePlayer("bia", { name: "Bia", score: 6 }),
  makePlayer("rui", { name: "Rui", score: 3, out: true }),
];

export interface ReactionSetup {
  path: ReactionPath;
  /** The attack, instead of Block. Nina holds it, unless `hands` has hers. */
  card?: CardId;
  /** Hands that replace the cast's. */
  hands?: Record<PlayerId, HeldCard[]>;
  /** A player who already carries a waiting Block. */
  blocked?: PlayerId;
  /** How long ago the last countdown started, or a pick opened. */
  elapsedMs?: number;
  /** Instead, how long ago the last step was played: its defenses may still be turning up. */
  sinceMs?: number;
  /** Only Nina and Davi. */
  two?: boolean;
  /** Who leaves after the path. */
  leaves?: PlayerId;
  /** A pause added last. */
  pause?: PauseReason;
  /** Eight players with the longest names, and the longest phrase. */
  long?: boolean;
}

/**
 * An attack waiting for its target, with 45 s of the turn left, played through
 * `reduce`. In turn order: Nina (to play), Davi, Leo, Bia, Rui (out).
 */
export function reacting(
  {
    path,
    card = "block",
    hands = {},
    blocked,
    elapsedMs = 0,
    sinceMs,
    two = false,
    leaves,
    pause,
    long = false,
  }: ReactionSetup,
  screenMode: ScreenMode,
  now: number,
): GameState {
  const all = long
    ? crowd(card).map((p) => ({
        ...p,
        hand: { davi, leo }[p.id] ?? p.hand,
        out: p.id === "rui",
      }))
    : cast.map((p) => (p.id === "nina" ? { ...p, hand: [up(card)] } : p));
  const players = (two ? all.slice(0, 2) : all).map((p) => ({
    ...p,
    hand: hands[p.id] ?? p.hand,
  }));
  const start = (playedAt: number) =>
    startTimer(
      makeState({
        settings: { ...sampleSettings, screenMode },
        players,
        round: makeRound({
          revealed: [0, 1, 2, 4, 5, 9, 12],
          called: ["P", "A", "O", "D", "E"],
          startingPlayer: "nina",
          ...(long && longRound),
        }),
        turn: { player: "nina" },
        effects: blocked
          ? [
              {
                id: 1,
                card: "block",
                from: "bia",
                on: blocked,
                sinceRound: 1,
                spent: false,
              },
            ]
          : [],
        nextId: 10,
      }),
      "turnTimer",
      { kind: "turn", owner: "nina", durationMs: 60_000 },
      playedAt - 15_000,
    );
  const play = (state: GameState, action: ActionInput, at: number) =>
    reduce(state, { ...action, now: at, seed: 1 });
  const playedFrom = (at: number) =>
    [...attack(card), ...steps[path]].reduce(
      (state, action) => play(state, action, at),
      start(at),
    );
  const wait = (playedFrom(0).countdown?.heldUntil ?? 0) + elapsedMs;
  const played = playedFrom(now - (sinceMs ?? wait));
  const left = leaves
    ? play(played, { type: "playerLeaves", player: leaves }, now)
    : played;
  return pause
    ? {
        ...play(left, { type: "setPause", reason: pause, paused: true }, now),
        // As useGame keeps it.
        lastAction: left.lastAction,
      }
    : left;
}
