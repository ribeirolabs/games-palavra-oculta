import { canRedirectTo, redirectAttack, withoutPlayed } from "../redirect";
import type { CardDefinition } from "../types";

/**
 * Sends the attack back to whoever sent it last: the attacker, or after a
 * Deflect the deflector (cards.md, Hidden defense cards). Refused where the
 * attack card's own limit forbids that player. Out players can still reverse.
 * `playDefense` opens the new countdown or lands the attack.
 */
const reverse: CardDefinition = {
  id: "reverse",
  type: "reaction",
  timing: "defense",
  needs: "nothing",

  canPlay: (state, player) =>
    state.phase.kind === "reaction" &&
    state.phase.attack.target === player &&
    canRedirectTo(
      withoutPlayed(state, player, "reverse"),
      state.phase.attack,
      state.phase.attack.from,
    ),

  play: (state) => {
    if (state.phase.kind !== "reaction") return state;
    const { attack } = state.phase;
    return {
      ...state,
      phase: {
        kind: "reaction",
        attack: redirectAttack(attack, "reverse", attack.from),
      },
    };
  },
};

export default reverse;
