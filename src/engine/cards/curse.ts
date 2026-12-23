import type { CardDefinition, GameState, PlayerId } from "../types";

const curseOn = (state: GameState, player: PlayerId) =>
  state.effects.find((e) => e.card === "curse" && e.on === player);

/**
 * The target's next correct letter scores nothing, and that lifts the curse.
 * The letter still counts for streaks and the prize. Wrong letters (0 points),
 * word guesses and X-Ray leave it on, and it carries into the next round.
 * Each Curse is its own effect, so two need two correct letters.
 */
const curse: CardDefinition = {
  id: "curse",
  type: "attack",
  timing: "turn",
  needs: "target",

  // Anyone else present can be cursed, out players included, and at least two
  // players are always present.
  canPlay: () => true,

  play(state, play, _meta, choice) {
    if (choice?.kind !== "target") return state;
    return {
      ...state,
      effects: [
        ...state.effects,
        {
          id: state.nextId,
          card: "curse",
          from: play.player,
          on: choice.target,
          sinceRound: state.roundNumber,
          spent: false,
        },
      ],
      nextId: state.nextId + 1,
    };
  },

  scoreLetter(state, player, points) {
    const effect = curseOn(state, player);
    if (points === 0 || !effect) return { state, points };
    return {
      state: { ...state, effects: state.effects.filter((e) => e !== effect) },
      points: 0,
    };
  },

  mark: (state, player) => (curseOn(state, player) ? "cursed" : null),
};

export default curse;
