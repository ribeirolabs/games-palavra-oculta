import { allCards } from "./cards";
import type { GameState, PauseReason, RoundEnd } from "./types";
import { hiddenCount, hiddenPositions } from "./word";

/**
 * How the round ends after letters or outs, or `null` while it goes on. A
 * correct guess isn't detected here: its action names the guesser.
 */
export function roundOver(state: GameState): RoundEnd | null {
  const { round } = state;
  if (round === null) return null;
  if (hiddenCount(round.word, round.revealed) === 0) {
    return { kind: "completed" };
  }
  // screens.md: a player who leaves is removed from the game, but one who is
  // away stays in `players`, and only present players can go on.
  if (state.players.every((p) => p.out || p.away)) return { kind: "nobody" };
  return null;
}

/** Pauses that belong to a window, which closes with the round. */
const windowReasons: readonly PauseReason[] = ["reaction", "afterMiss"];

/**
 * Ends the round after scoring: card hooks run, timers stop, and only a
 * correct guess carries its guesser's streak
 * (a still-frozen carried streak is left alone). Points, hands, effects and the
 * word stay for the round-end screen; the next round resets them.
 */
export function closeRound(
  state: GameState,
  end: RoundEnd,
  /** Positions still hidden, when the caller revealed them before closing. */
  hidden?: number[],
): GameState {
  if (state.round === null || state.phase.kind === "roundEnd") return state;
  const hooked = allCards().reduce((s, card) => card.roundEnd?.(s) ?? s, state);
  const carrier = end.kind === "guessed" ? end.by : null;
  const revealed =
    hidden ?? hiddenPositions(state.round.word, state.round.revealed);
  return {
    ...hooked,
    players: hooked.players.map((p) =>
      // rules.md: a carried streak stays frozen until its owner's first turn.
      p.id === carrier || p.streakFrozen ? p : { ...p, streak: 0 },
    ),
    phase: {
      kind: "roundEnd",
      end,
      ...(end.kind !== "completed" && { revealed }),
      // With nobody left in, the last player just went out.
      ...(state.turn &&
        end.kind !== "nobody" && { lastPlayer: state.turn.player }),
    },
    turn: null,
    turnTimer: null,
    countdown: null,
    pauseReasons: hooked.pauseReasons.filter((r) => !windowReasons.includes(r)),
    events: [
      ...hooked.events,
      {
        id: hooked.nextId,
        kind: "roundEnded",
        end,
        revealed,
      },
    ],
    nextId: hooked.nextId + 1,
  };
}
