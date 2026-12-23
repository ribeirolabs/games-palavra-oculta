import { getCard } from "./cards";
import type {
  Attack,
  CardId,
  DefenseCardId,
  GameState,
  PlayerId,
} from "./types";

// cards.md, Hidden defense cards: a reversed or deflected attack is a new
// attack. `from` becomes whoever sent it last, so Reverse after Deflect is
// `redirectAttack(attack, "reverse", attack.from)` and goes to the deflector.

/** The target answers with `defense` and sends the attack to `to`. */
export function redirectAttack(
  attack: Attack,
  defense: DefenseCardId,
  to: PlayerId,
): Attack {
  return {
    ...attack,
    from: attack.target,
    target: to,
    chain: [...attack.chain, { by: attack.target, defense, to }],
  };
}

/** Not back to yourself nor to an away player, and still within the attack card's own limit. */
export function canRedirectTo(
  state: GameState,
  attack: Attack,
  to: PlayerId,
): boolean {
  if (to === attack.target) return false;
  if (!state.players.some((p) => p.id === to && !p.away)) return false;
  return getCard(attack.card)?.canTarget?.(state, attack.target, to) ?? true;
}

/**
 * The game once `player` has played one `card`: `canPlay` runs while the card
 * is still held, `play` after `playDefense` took it out, so a defense's
 * `canPlay` checks this to see the same hand as its `play`.
 */
export function withoutPlayed(
  state: GameState,
  player: PlayerId,
  card: CardId,
): GameState {
  return {
    ...state,
    players: state.players.map((p) => {
      if (p.id !== player) return p;
      const i = p.hand.findIndex((h) => h.card === card);
      return i < 0 ? p : { ...p, hand: p.hand.filter((_, j) => j !== i) };
    }),
  };
}
