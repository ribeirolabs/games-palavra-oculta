import { canRedirectTo } from "../redirect";
import type { CardDefinition } from "../types";

/**
 * Sends the attack on its holder to another player, never the one who sent
 * it (cards.md, Deflect). Out players can still deflect. With nobody the
 * attack can go to, it can't be played, so the game never waits on an
 * impossible pick; in a two-player game that is always. `playDefense` reports
 * it and `chooseRedirectTarget` opens the new countdown.
 */
const deflect: CardDefinition = {
  id: "deflect",
  type: "reaction",
  timing: "defense",
  needs: "nothing",

  canPlay: (state, player) => {
    const { phase } = state;
    if (phase.kind !== "reaction" || phase.attack.target !== player)
      return false;
    const { attack } = phase;
    return state.players.some(
      (p) => p.id !== attack.from && canRedirectTo(state, attack, p.id),
    );
  },

  play: (state) =>
    state.phase.kind === "reaction"
      ? {
          ...state,
          phase: { kind: "choosingRedirectTarget", attack: state.phase.attack },
        }
      : state,
};

export default deflect;
