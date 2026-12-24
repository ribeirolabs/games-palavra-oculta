import { isDefense } from "../deck";
import type {
  CardChoice,
  CardDefinition,
  GameState,
  HeldCard,
  PlayerId,
} from "../types";

/** The victim's face-up defenses, and other face-up cards the thief doesn't hold. */
function takeable(
  state: GameState,
  thief: PlayerId,
  victim: PlayerId,
): HeldCard[] {
  const own = state.players.find((p) => p.id === thief)?.hand ?? [];
  const hand = state.players.find((p) => p.id === victim)?.hand ?? [];
  return hand.filter(
    (h) =>
      h.faceUp && (isDefense(h.card) || !own.some((o) => o.card === h.card)),
  );
}

/**
 * Who is being robbed while `choosingSteal` is open: the `card-steal` marker
 * effect from the thief. Screens read the same marker from `view.effects`.
 */
export function stealVictim(state: GameState): PlayerId | null {
  const { phase } = state;
  if (phase.kind !== "choosingSteal") return null;
  return (
    state.effects.find(
      (e) => e.card === "card-steal" && e.from === phase.play.player,
    )?.on ?? null
  );
}

/** The host's pick. A wrong one is refused by returning `state`, which keeps the choice open. */
function pick(
  state: GameState,
  thief: PlayerId,
  choice: Extract<CardChoice, { kind: "steal" }>,
): GameState {
  const marker = state.effects.find(
    (e) => e.card === "card-steal" && e.from === thief,
  );
  if (!marker || marker.on !== choice.from) return state;
  const stolen = takeable(state, thief, choice.from).find(
    (h) => h.card === choice.card,
  );
  if (!stolen) return state;
  return take(
    { ...state, effects: state.effects.filter((e) => e !== marker) },
    thief,
    choice.from,
    stolen,
  );
}

/**
 * Moves the card as it is (face up, rounds left kept) straight into the
 * thief's hand: the Card Steal played left room, so no full-hand choice.
 */
function take(
  state: GameState,
  thief: PlayerId,
  victim: PlayerId,
  stolen: HeldCard,
): GameState {
  return {
    ...state,
    players: state.players.map((p) =>
      p.id === victim
        ? { ...p, hand: p.hand.filter((h) => h !== stolen) }
        : p.id === thief
          ? { ...p, hand: [...p.hand, stolen] }
          : p,
    ),
    events: [
      ...state.events,
      {
        id: state.nextId,
        kind: "cardEarned",
        player: thief,
        card: stolen.card,
        source: "steal",
        waits: false,
        from: victim,
      },
    ],
    nextId: state.nextId + 1,
  };
}

/**
 * cards.md, Card Steal: take one face-up card from another player, as long as
 * you don't already have it, unless it is a defense. An attack, so it lands
 * through the defense step first; after a Reverse or Deflect the thief is
 * whoever sent it last.
 */
const cardSteal: CardDefinition = {
  id: "card-steal",
  type: "attack",
  timing: "turn",
  needs: "target",

  // A face-down card counts: the attack reveals defenses, and counting every
  // face-down card gives nothing away.
  canTarget: (state, from, target) =>
    state.players.some(
      (p) => p.id === target && p.hand.some((h) => !h.faceUp),
    ) || takeable(state, from, target).length > 0,

  // Checked before the played copy leaves the hand: without it, so another
  // player's Card Steal can be taken.
  canPlay(state, player) {
    const played: GameState = {
      ...state,
      players: state.players.map((p) =>
        p.id === player
          ? { ...p, hand: p.hand.filter((h) => h.card !== "card-steal") }
          : p,
      ),
    };
    return state.players.some(
      (p) =>
        p.id !== player &&
        !p.away &&
        cardSteal.canTarget!(played, player, p.id),
    );
  },

  play(state, { player: thief }, _meta, choice) {
    if (choice?.kind === "steal") return pick(state, thief, choice);
    if (choice?.kind !== "target") return state;
    const victim = choice.target;
    const effects = state.effects.filter((e) => e.card !== "card-steal");
    const [first, ...others] = takeable(state, thief, victim);
    // Nothing left to take: spent, no card.
    if (!first) return { ...state, effects };
    // Nothing to choose: one card, or copies of one defense.
    if (others.every((h) => h.card === first.card))
      return take({ ...state, effects }, thief, victim, first);
    return {
      ...state,
      effects: [
        ...effects,
        {
          id: state.nextId,
          card: "card-steal",
          from: thief,
          on: victim,
          sinceRound: state.roundNumber,
          spent: false,
        },
      ],
      nextId: state.nextId + 1,
      phase: {
        kind: "choosingSteal",
        play: { player: thief, card: "card-steal" },
      },
    };
  },
};

export default cardSteal;
