import { getCard } from "../cards";
import { closeRound, roundOver } from "../round";
import type {
  ActionHandlers,
  ActionMeta,
  CardChoice,
  GameState,
} from "../types";

type ChoosingKind = "choosingPosition" | "choosingLetter" | "choosingSteal";

/**
 * Runs the card waiting in `kind` with the host's pick. A card refuses a pick
 * by returning the state it was given; the choice then stays open, so a
 * misclick doesn't spend a card that already left the hand.
 */
function choose(
  state: GameState,
  kind: ChoosingKind,
  choice: CardChoice,
  meta: ActionMeta,
): GameState {
  const { phase } = state;
  // cards.md: the game waits for a full-hand choice.
  if (
    phase.kind !== kind ||
    state.cardDetails !== null ||
    state.pendingCards.length > 0
  )
    return state;
  const definition = getCard(phase.play.card);
  if (!definition) return state;

  const ready: GameState = { ...state, phase: { kind: "turn" } };
  const next = definition.play(ready, phase.play, meta, choice);
  if (next === ready) return state;
  const end = roundOver(next);
  return end ? closeRound(next, end) : next;
}

export default {
  choosePosition: (state, { position, now, seed }) =>
    choose(
      state,
      "choosingPosition",
      { kind: "position", position },
      { now, seed },
    ),
  chooseLetter: (state, { letter, now, seed }) =>
    choose(state, "choosingLetter", { kind: "letter", letter }, { now, seed }),
  chooseSteal: (state, { from, card, now, seed }) =>
    choose(
      state,
      "choosingSteal",
      { kind: "steal", from, card },
      { now, seed },
    ),
} satisfies ActionHandlers;
