import type {
  CardDefinition,
  GameState,
  Player,
  PlayerId,
  PublicPlayer,
} from "../types";

/** How long the TV's scene of lost Doubles lasts. anim-played-card plays it for exactly this long. */
export const DOUBLE_DROP_MS = 350;

const active = (state: GameState, player: PlayerId) =>
  state.effects.filter((e) => e.card === "double" && e.on === player);

/**
 * The wells the player's waiting cards sit in: the Doubles share the first
 * one's, and a bet sharing it (older saves) takes the next one.
 */
export function waitingWells(
  state: GameState,
  player: PlayerId,
): { double: number | null; bet: number | null } {
  const first = active(state, player)[0];
  const bet = state.effects.find(
    (e) => e.card === "all-or-nothing" && e.on === player,
  );
  const double = first ? (first.slot ?? 0) : null;
  const betSlot = bet ? (bet.slot ?? 0) : null;
  return {
    double,
    bet: betSlot !== null && betSlot === double ? betSlot + 1 : betSlot,
  };
}

/** The well a card played from hand `index` waits in: the index-th one no waiting card takes. */
export function waitingWell(
  state: GameState,
  player: PlayerId,
  index: number,
): number {
  const { double, bet } = waitingWells(state, player);
  return [double, bet]
    .filter((well) => well !== null)
    .sort((a, b) => a - b)
    .reduce((well, taken) => (taken <= well ? well + 1 : well), index);
}

/** What the views say about the player's active Doubles. */
export function waitingDouble(
  state: GameState,
  player: PlayerId,
): PublicPlayer["waitingDouble"] {
  const doubles = active(state, player);
  const { double } = waitingWells(state, player);
  return double !== null ? { slot: double, times: 2 ** doubles.length } : null;
}

/** What the player's active Doubles multiply by: `2^n`, 1 with none. */
export const doubleTimes = (state: GameState, player: PlayerId) =>
  2 ** active(state, player).length;

/**
 * Doubles the points once per active Double, which all stay. X-Ray calls it
 * too, so the stacking rule lives here.
 */
export const doubled = (state: GameState, player: PlayerId, points: number) =>
  points * doubleTimes(state, player);

/**
 * rules.md, Round end: Double's part of `final`, what a letter scored after
 * every hook, Curse included.
 */
export const doublePart = (state: GameState, player: PlayerId, final: number) =>
  final - final / doubleTimes(state, player);

/** Adds `part` to the player's Double part; the same player when it is 0. */
export const addDoublePart = (p: Player, part: number): Player =>
  part > 0 ? { ...p, doublePoints: (p.doublePoints ?? 0) + part } : p;

/** The player without a Double part, for a wiped round or a new one. */
export function dropDoublePart(p: Player): Player {
  if (p.doublePoints === undefined) return p;
  const rest = { ...p };
  delete rest.doublePoints;
  return rest;
}

/** Ends every Double, with one event unless `silent`; the same state when there is none. */
function end(state: GameState, scored: boolean, silent = false): GameState {
  const first = state.effects.find((e) => e.card === "double");
  if (!first) return state;
  const ended = {
    ...state,
    effects: state.effects.filter((e) => e.card !== "double"),
  };
  if (silent) return ended;
  return {
    ...ended,
    events: [
      ...state.events,
      { id: state.nextId, kind: "doubleEnded", player: first.on, scored },
    ],
    nextId: state.nextId + 1,
  };
}

/**
 * Whether a waiting card ends without an event: after a letter or an X-Ray,
 * whose own scene shows the card leaving, and in a Cut In, whose guess isn't
 * the owner's.
 */
export const endsSilently = (state: GameState) =>
  state.phase.kind === "cutInGuess" ||
  state.events.some(
    (e) => e.kind === "letterRevealed" || e.kind === "letterMissed",
  );

/** The turn or the round is over, so the Doubles are lost. */
const lose = (state: GameState) => end(state, false, endsSilently(state));

/**
 * Doubles every point its player makes from when it is played until that turn
 * or the round ends: letters, X-Ray (see `x-ray.ts`) and the word. Doubles
 * stack: two make ×4 (owner, 2026-12-20).
 */
const double: CardDefinition = {
  id: "double",
  type: "advantage",
  timing: "turn",
  needs: "nothing",

  // A second Double may be played while one is active.
  canPlay: () => true,

  play: (state, { player, index }) => ({
    ...state,
    effects: [
      ...state.effects,
      {
        id: state.nextId,
        card: "double",
        from: player,
        on: player,
        sinceRound: state.roundNumber,
        spent: false,
        // A second Double joins the first one's well.
        slot:
          waitingWells(state, player).double ??
          waitingWell(state, player, index ?? 0),
      },
    ],
    events: [
      ...state.events,
      { id: state.nextId + 1, kind: "doublePlayed", player },
    ],
    nextId: state.nextId + 2,
  }),

  scoreLetter: (state, player, points) => ({
    state,
    points: doubled(state, player, points),
  }),

  // A right guess ends the round.
  scoreGuess: (state, player, points) =>
    active(state, player).length > 0
      ? { state: end(state, true), points: doubled(state, player, points) }
      : { state, points },

  // Only the turn player plays one, and any turn starting means theirs ended.
  turnStart: (state) => ({ state: lose(state), skip: false }),

  roundEnd: lose,
};

export default double;
