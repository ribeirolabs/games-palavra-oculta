import { config } from "../config";
import { closeRound, roundOver } from "../round";
import { setPauseReason } from "../timer";
import { startTurnFrom } from "../turn";
import type { ActionHandlers, GameState, PlayerId } from "../types";

/** Phases a player can leave from; the rest are opened by later steps. */
const leavable: readonly GameState["phase"]["kind"][] = ["turn", "roundEnd"];

/**
 * Takes the player out with their hand, waiting cards, effects and banned
 * letters. The rotation's starter moves back one seat, so the next round
 * starts with the player who sat after them (rules.md, Streaks).
 */
function remove(state: GameState, player: PlayerId, now: number): GameState {
  const { players, round } = state;
  const i = players.findIndex((p) => p.id === player);
  const before = players[(i - 1 + players.length) % players.length]?.id;
  const next: GameState = {
    ...state,
    players: players.filter((p) => p.id !== player),
    pendingCards: state.pendingCards.filter((p) => p.player !== player),
    effects: state.effects.filter((e) => e.from !== player && e.on !== player),
    round: round && {
      ...round,
      banned: round.banned.filter((b) => b.by !== player),
      startingPlayer:
        round.startingPlayer === player && before !== undefined
          ? before
          : round.startingPlayer,
    },
    // Details may point at the leaver's cards; the host is in the menu anyway.
    cardDetails: null,
  };
  return setPauseReason(next, "cardDetails", false, now);
}

/**
 * screens.md, Corrections during a game, Player leaves: removed from the
 * turn order, the scoreboard and the podium. Not with only two players left.
 */
export default {
  playerLeaves(state, { player, now }) {
    const { players, phase } = state;
    const i = players.findIndex((p) => p.id === player);
    if (i === -1 || players.length <= config.minPlayers) return state;
    if (!leavable.includes(phase.kind)) return state;
    const after = players[(i + 1) % players.length]?.id ?? player;

    const removed = remove(state, player, now);
    if (phase.kind === "roundEnd") return removed;
    const end = roundOver(removed);
    if (end) return closeRound(removed, end);
    if (state.turn?.player === player) {
      return startTurnFrom(removed, after, now);
    }
    return removed;
  },
} satisfies ActionHandlers;
