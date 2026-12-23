import type { CardDefinition, GameState, PlayerId } from "../types";

/** At most one: `canTarget` refuses a second Block on the same player. */
const blockOn = (state: GameState, player: PlayerId) =>
  state.effects.find((e) => e.card === "block" && e.on === player);

/**
 * The target loses their next turn (cards.md, Block). The effect waits
 * (`spent: false`) until that turn, then stays as "just lost a turn"
 * (`spent: true`) until their next played turn starts, so nobody is blocked
 * twice in a row. Out players are passed over without hooks and `newRound`
 * keeps effects, so a Block waits for the target's next real turn.
 */
const block: CardDefinition = {
  id: "block",
  type: "attack",
  timing: "turn",
  needs: "target",

  canTarget: (state, _from, target) => !blockOn(state, target),

  canPlay: (state, player) =>
    state.players.some(
      (p) => p.id !== player && !p.away && !blockOn(state, p.id),
    ),

  play(state, { player }, _meta, choice) {
    if (choice?.kind !== "target") return state;
    return {
      ...state,
      effects: [
        ...state.effects,
        {
          id: state.nextId,
          card: "block",
          from: player,
          on: choice.target,
          sinceRound: state.roundNumber,
          spent: false,
        },
      ],
      nextId: state.nextId + 1,
    };
  },

  turnStart(state, player) {
    const effect = blockOn(state, player);
    if (!effect) return { state, skip: false };
    if (!effect.spent) {
      return {
        state: {
          ...state,
          effects: state.effects.map((e) =>
            e === effect ? { ...e, spent: true } : e,
          ),
        },
        skip: true,
      };
    }
    return {
      state: { ...state, effects: state.effects.filter((e) => e !== effect) },
      skip: false,
    };
  },

  mark: (state, player) =>
    blockOn(state, player)?.spent === false ? "blocked" : null,
};

export default block;
