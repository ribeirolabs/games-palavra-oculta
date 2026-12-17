import type { CardDefinition } from "../types";

/**
 * Cancels the attack on its holder, during the defense countdown or after its
 * zero. Out players can still shield. `playDefense` does the rest: removes
 * the card, stops the countdown, reports it and lets the turn go on.
 */
const shield: CardDefinition = {
  id: "shield",
  type: "reaction",
  timing: "defense",
  needs: "nothing",

  canPlay: (state, player) =>
    state.phase.kind === "reaction" && state.phase.attack.target === player,

  // Returning to the turn is the "cancelled" answer: the attack never lands.
  play: (state) => ({ ...state, phase: { kind: "turn" } }),
};

export default shield;
