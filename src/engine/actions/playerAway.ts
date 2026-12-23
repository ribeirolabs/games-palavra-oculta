import { stealVictim } from "../cards/card-steal";
import { lastPlaceHold } from "../getting/last-place";
import { awayInShop } from "../getting/shop";
import { closeRound, roundOver } from "../round";
import { passTheTurn } from "../turn";
import type {
  ActionHandlers,
  Attack,
  CardPlay,
  GameState,
  PlayerId,
} from "../types";
import {
  closeDetails,
  endDeadEnd,
  endStep,
  giveBack,
  leavable,
  tooFewWithout,
} from "./playerLeaves";

/** Any time a player can be removed, but not during a Cut In guess. */
const allowed = ({ phase }: GameState) =>
  leavable.includes(phase.kind) && phase.kind !== "cutInGuess";

/** Their full-hand choice or shown card waits, the last-place one included. */
const theirCardWaits = (state: GameState, player: PlayerId) =>
  state.pendingCards.some((p) => p.player === player) ||
  lastPlaceHold(state)?.includes(player) === true;

/** The attack as its caster's play. Without `caster`, a save from when only the turn player could attack. */
const castPlay = (state: GameState, attack: Attack): CardPlay => ({
  ...attack,
  player: attack.caster ?? state.turn?.player ?? attack.from,
});

/** Ends the open pick or countdown with its card back in its player's hand. */
function returnCard(state: GameState, now: number): GameState {
  const { phase, turn } = state;
  if ("attack" in phase)
    return giveBack(state, castPlay(state, phase.attack), now);
  if (!("play" in phase)) return endStep(state, now);
  // A redirected Card Steal is its thief's play; only the turn player can have
  // played the card.
  const player =
    phase.kind === "choosingSteal"
      ? (turn?.player ?? phase.play.player)
      : phase.play.player;
  return giveBack(state, { ...phase.play, player }, now);
}

/**
 * Who the open step can't go on without. The turn player always, since their
 * turn passes. Not an earlier deflector (owner decision 234).
 */
function neededBy(state: GameState): (PlayerId | null | undefined)[] {
  const { phase, turn } = state;
  if ("attack" in phase) {
    const { attack } = phase;
    const caster = castPlay(state, attack).player;
    return [turn?.player, caster, attack.from, attack.target];
  }
  if ("play" in phase)
    return [turn?.player, phase.play.player, stealVictim(state)];
  return phase.kind === "afterMiss" ? [turn?.player, phase.player] : [];
}

/**
 * screens.md, Corrections during a game, Player away: they keep their score,
 * hand and seat, but get no turns and nothing waits on them.
 */
export default {
  playerAway(state, { player, now, seed }) {
    const meta = { now, seed };
    const found = state.players.find((p) => p.id === player);
    if (!found || found.away || !allowed(state)) return state;
    if (theirCardWaits(state, player) || tooFewWithout(state, player))
      return state;
    if (state.phase.kind === "shop")
      return awayInShop(state, player, true, meta);

    const ended = neededBy(state).includes(player)
      ? returnCard(state, now)
      : state;
    const marked: GameState = {
      ...ended,
      players: ended.players.map((p) =>
        p.id === player ? { ...p, away: true } : p,
      ),
    };
    const next = endDeadEnd(closeDetails(marked, now), meta, (s) =>
      returnCard(s, now),
    );
    if (next.phase.kind === "roundEnd") return next;
    const end = roundOver(next);
    if (end) return closeRound(next, end);
    return next.turn?.player === player ? passTheTurn(next, now) : next;
  },

  playerBack(state, { player, now, seed }) {
    const found = state.players.find((p) => p.id === player);
    if (!found?.away || !allowed(state)) return state;
    if (state.phase.kind === "shop")
      return awayInShop(state, player, false, { now, seed });
    return {
      ...state,
      players: state.players.map((p) => {
        if (p.id !== player) return p;
        const present = { ...p };
        delete present.away;
        return present;
      }),
    };
  },
} satisfies ActionHandlers;
