import { toHeldCard } from "../hand";
import { closeRound } from "../round";
import { setPauseReason } from "../timer";
import type { ActionHandlers, CardId, GameState, PlayerId } from "../types";

/** The card of an open pick, countdown or Cut In guess, and who played it. */
function openCard({ phase, turn }: GameState): {
  player: PlayerId;
  card: CardId;
  roundsLeft?: number | null;
} | null {
  if ("attack" in phase) {
    const { caster, from, card, roundsLeft } = phase.attack;
    // Without `caster`, a save from when only the turn player could attack.
    return { player: caster ?? turn?.player ?? from, card, roundsLeft };
  }
  if (phase.kind === "cutInGuess") return { ...phase, card: "cut-in" };
  // After a redirect `play.player` is the redirector, but only the turn player
  // can have played the Card Steal.
  if (phase.kind === "choosingSteal")
    return { ...phase.play, player: turn?.player ?? phase.play.player };
  return "play" in phase ? phase.play : null;
}

/**
 * rules.md, Round end, Word skipped: the round ends as if every player were
 * out. A card still open never acted, so it goes back to who played it.
 */
export default {
  skipWord(state, { now }) {
    // cards.md, Hand rules: nothing else happens while a card waits.
    if (!state.turn || !state.round || state.pendingCards.length > 0)
      return state;
    const open = openCard(state);
    const next: GameState = {
      ...state,
      // The skip ends the round, not the open step: Double ends in silence only
      // on a Cut In guess.
      phase: { kind: "turn" },
      players: state.players.map((p) => {
        if (p.id !== open?.player) return p;
        const back = toHeldCard(open.card);
        // Undefined in older saves and for a Card Steal: the card's own count.
        const { roundsLeft = back.roundsLeft } = open;
        return { ...p, hand: [...p.hand, { ...back, roundsLeft }] };
      }),
      // Card Steal's marker only lives while its pick is open.
      effects: state.effects.filter((e) => e.card !== "card-steal"),
      cardDetails: null,
    };
    return closeRound(setPauseReason(next, "cardDetails", false, now), {
      kind: "nobody",
      skipped: true,
    });
  },
} satisfies ActionHandlers;
