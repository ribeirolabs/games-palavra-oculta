import { getCard } from "../cards";
import { startAttack } from "../reaction";
import { setPauseReason } from "../timer";
import type { ActionHandlers, GameEvent, GameState } from "../types";

/**
 * The target answers the attack, before or after the countdown's zero
 * ("Someone may answer just before the host clicks"). A defense reports what
 * it did through the phase its `play` returns: `turn` cancels the attack,
 * `reaction` with a new attack is a Reverse or a Deflect that fell back on
 * the attacker, `choosingRedirectTarget` is a Deflect with a pick. Timers
 * and events stay here, never in the card.
 */
export default {
  playDefense(state, { card, by, now, seed }) {
    const { phase } = state;
    if (
      phase.kind !== "reaction" ||
      state.cardDetails !== null ||
      state.pendingCards.length > 0
    )
      return state;
    const { attack } = phase;
    if (by !== undefined && by !== attack.target) return state;
    const target = state.players.find((p) => p.id === attack.target);
    const index = target?.hand.findIndex((h) => h.card === card) ?? -1;
    const definition = getCard(card);
    if (!target || index < 0 || !definition) return state;
    if (!definition.canPlay(state, target.id)) return state;

    const meta = { now, seed };
    const without: GameState = {
      ...state,
      countdown: null,
      players: state.players.map((p) =>
        p === target ? { ...p, hand: p.hand.filter((_, i) => i !== index) } : p,
      ),
    };
    const next = definition.play(without, { player: target.id, card }, meta);
    const redirected =
      next.phase.kind === "choosingRedirectTarget" ||
      (next.phase.kind === "reaction" && next.phase.attack !== attack);
    const event: GameEvent = {
      id: next.nextId,
      kind: redirected ? "attackRedirected" : "attackDefended",
      attack,
      defense: card,
      index,
    };
    const told: GameState = {
      ...next,
      events: [...next.events, event],
      nextId: next.nextId + 1,
    };

    if (redirected && told.phase.kind === "reaction")
      return startAttack(told, told.phase.attack, meta);
    // Deflect keeps the turn stopped until the new target is chosen.
    if (redirected) return told;
    // Cancelled, or a faulty card: never leave the turn stopped or the
    // window open with no countdown.
    const after =
      told.phase.kind === "reaction" ? { kind: "turn" as const } : told.phase;
    return setPauseReason({ ...told, phase: after }, "reaction", false, now);
  },
} satisfies ActionHandlers;
