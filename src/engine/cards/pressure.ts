import { config } from "../config";
import { hasDefense } from "../reaction";
import { capTurnTime } from "../timer";
import type {
  ActiveEffect,
  CardDefinition,
  GameState,
  PlayerId,
} from "../types";

/** Waiting for their turn, or already used on the turn they are playing. */
const underPressure = (state: GameState, player: PlayerId) =>
  state.effects.some(
    (e) =>
      e.card === "pressure" &&
      e.on === player &&
      (!e.spent || state.turn?.player === player),
  );

/** Seconds the scene of this landing covers the turn player's word. */
function sceneSeconds(state: GameState, target: PlayerId): number {
  const { letThrough, sentBack } = config.pressureWaitSeconds;
  if (hasDefense(state, target)) return letThrough;
  // Sent back in this same action, by a Reverse or a Deflect with nobody to
  // pick. A picked target's hit has no scene over the word.
  return state.events.some((e) => e.kind === "attackRedirected") ? sentBack : 0;
}

/**
 * The target has 5 seconds to play (cards.md, Pressure): at once when it is
 * their turn, else on their next turn. Nobody is put under it twice, which
 * Reverse and Deflect follow too.
 */
const pressure: CardDefinition = {
  id: "pressure",
  type: "attack",
  timing: "anyTurn",
  needs: "target",

  canTarget: (state, _from, target) => !underPressure(state, target),

  canPlay: (state, player) =>
    state.players.some(
      (p) => p.id !== player && !p.away && !underPressure(state, p.id),
    ),

  play(state, { player }, { now }, choice) {
    if (choice?.kind !== "target") return state;
    const { target } = choice;
    const current = state.turn?.player === target;
    const hit: GameState = {
      ...state,
      effects: [
        ...state.effects,
        {
          id: state.nextId,
          card: "pressure",
          from: player,
          on: target,
          sinceRound: state.roundNumber,
          spent: current,
        },
      ],
      nextId: state.nextId + 1,
    };
    return current
      ? capTurnTime(
          hit,
          config.pressureSeconds * 1000,
          sceneSeconds(state, target) * 1000,
          now,
        )
      : hit;
  },

  // `allCards()` runs hooks in file order, so Block's `turnStart` has already
  // run: a Block effect still on the player means this turn is lost, and the
  // Pressure waits for the next turn they play (owner decision 43).
  turnStart(state, player) {
    if (state.effects.some((e) => e.card === "block" && e.on === player))
      return { state, skip: false };
    const mine = (e: ActiveEffect) => e.card === "pressure" && e.on === player;
    if (!state.effects.some(mine)) return { state, skip: false };
    return {
      state: {
        ...state,
        effects: state.effects
          .filter((e) => !(mine(e) && e.spent))
          .map((e) => (mine(e) ? { ...e, spent: true } : e)),
      },
      skip: false,
    };
  },

  turnSeconds: (state, player) =>
    state.effects.some(
      (e) => e.card === "pressure" && e.on === player && e.spent,
    )
      ? config.pressureSeconds
      : null,

  mark: (state, player) => (underPressure(state, player) ? "pressured" : null),
};

export default pressure;
