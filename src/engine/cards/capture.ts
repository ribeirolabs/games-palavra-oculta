import type { CardDefinition } from "../types";

/**
 * Cancels the attack on its holder and keeps the attack card, face up, with
 * its rounds left. A card already held is discarded instead. The Capture has
 * already left the hand, so there is always room: no full-hand choice.
 * `playDefense` does the rest: removes the card, stops the countdown, reports
 * it and lets the turn go on.
 */
const capture: CardDefinition = {
  id: "capture",
  type: "reaction",
  timing: "defense",
  needs: "nothing",

  canPlay: (state, player) =>
    state.phase.kind === "reaction" && state.phase.attack.target === player,

  play: (state, { player }) => {
    if (state.phase.kind !== "reaction") return state;
    const { card, roundsLeft } = state.phase.attack;
    return {
      ...state,
      phase: { kind: "turn" },
      players: state.players.map((p) =>
        p.id !== player || p.hand.some((h) => h.card === card)
          ? p
          : {
              ...p,
              hand: [
                ...p.hand,
                { card, faceUp: true, roundsLeft: roundsLeft ?? null },
              ],
            },
      ),
    };
  },
};

export default capture;
