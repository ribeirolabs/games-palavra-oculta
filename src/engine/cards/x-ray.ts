import type { CardDefinition } from "../types";
import { spend } from "./double";
import { hiddenCount, letterAt, positionsOf } from "../word";

/**
 * Reveals one hidden position's letter everywhere. Scores 1 per position only
 * when it appears more than once (each waiting Double doubles it, and they
 * are then used up). No streak, no prize: revealing the prize position loses
 * it.
 */
const xRay: CardDefinition = {
  id: "x-ray",
  type: "advantage",
  timing: "turn",
  needs: "position",

  canPlay: (state) =>
    state.round !== null &&
    hiddenCount(state.round.word, state.round.revealed) > 0,

  play(state, { player }, _meta, choice) {
    const round = state.round;
    if (!round || choice?.kind !== "position") return state;
    const letter = letterAt(round.word, choice.position);
    if (letter === null || round.revealed.includes(choice.position)) {
      return state;
    }

    const positions = positionsOf(round.word, letter);
    const scored = positions.length > 1 ? positions.length : 0;
    // Scoring nothing leaves every waiting Double for the next letter.
    const { points, state: spent } =
      scored > 0 ? spend(state, player, scored) : { points: 0, state };

    return {
      ...state,
      players: state.players.map((p) =>
        p.id === player
          ? {
              ...p,
              score: p.score + points,
              roundPoints: p.roundPoints + points,
            }
          : p,
      ),
      round: {
        ...round,
        revealed: [...round.revealed, ...positions],
        called: [...round.called, letter],
        prizeLost:
          round.prizeLost ||
          (round.prizePosition !== null &&
            positions.includes(round.prizePosition)),
      },
      effects: spent.effects,
      events: [
        ...state.events,
        {
          id: state.nextId,
          kind: "letterRevealed",
          player,
          letter,
          positions,
          prize: false,
          points,
        },
      ],
      nextId: state.nextId + 1,
    };
  },
};

export default xRay;
