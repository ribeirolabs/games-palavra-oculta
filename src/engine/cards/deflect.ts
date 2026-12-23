import { canRedirectTo, redirectAttack, withoutPlayed } from "../redirect";
import type { Attack, CardDefinition, GameState } from "../types";

/** With nobody but the attacker able to take it: the attack sent back to them, or null. */
export function deflectFallback(
  state: GameState,
  attack: Attack,
): Attack | null {
  const pick = state.players.some(
    (p) => p.id !== attack.from && canRedirectTo(state, attack, p.id),
  );
  return !pick && canRedirectTo(state, attack, attack.from)
    ? redirectAttack(attack, "deflect", attack.from)
    : null;
}

/**
 * Sends the attack on its holder to another player, the one who sent it
 * included (cards.md, Deflect). Out players can still deflect. When nobody
 * but the attacker can take it (always so with two players present), it goes back to
 * the attacker as Reverse does, without a pick (owner decision 98); when the
 * attacker can't take it either, it can't be played, so the game never waits
 * on an impossible pick. `playDefense` reports it; `chooseRedirectTarget`
 * opens the new countdown after a pick, `playDefense` after a fall-back.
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
    const played = withoutPlayed(state, player, "deflect");
    return played.players.some((p) => canRedirectTo(played, attack, p.id));
  },

  play: (state) => {
    if (state.phase.kind !== "reaction") return state;
    const { attack } = state.phase;
    const back = deflectFallback(state, attack);
    return {
      ...state,
      phase: back
        ? { kind: "reaction", attack: back }
        : { kind: "choosingRedirectTarget", attack },
    };
  },
};

export default deflect;
