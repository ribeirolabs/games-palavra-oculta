import { stealVictim } from "../cards/card-steal";
import { deflectFallback } from "../cards/deflect";
import { config } from "../config";
import { leaveShop } from "../getting/shop";
import { toHeldCard } from "../hand";
import { startAttack } from "../reaction";
import { closeRound, roundOver } from "../round";
import { setPauseReason } from "../timer";
import { startTurnFrom } from "../turn";
import { hostView } from "../view";
import type {
  ActionHandlers,
  ActionMeta,
  CardPlay,
  GameState,
  HeldCard,
  PlayerId,
} from "../types";

/** Phases a player can leave from; the rest are opened by later steps. */
export const leavable: readonly GameState["phase"]["kind"][] = [
  "turn",
  "choosingTarget",
  "choosingPosition",
  "choosingLetter",
  "choosingSteal",
  "reaction",
  "choosingRedirectTarget",
  "afterMiss",
  "cutInGuess",
  "roundEnd",
  "shop",
];

/**
 * screens.md, Player away: at least two players stay present. Taking an away
 * player out never leaves fewer.
 */
export function tooFewWithout(state: GameState, player: PlayerId): boolean {
  const present = state.players.filter((p) => !p.away && p.id !== player);
  return present.length < config.minPlayers;
}

/**
 * Back to the turn: no hit and no card hook; revealed defenses stay up. A
 * Card Steal marker only lives while its choice is open, so it goes too.
 */
export function endStep(state: GameState, now: number): GameState {
  const closed: GameState = {
    ...state,
    phase: { kind: "turn" },
    effects: state.effects.filter((e) => e.card !== "card-steal"),
    countdown: null,
  };
  return setPauseReason(
    setPauseReason(closed, "reaction", false, now),
    "afterMiss",
    false,
    now,
  );
}

/** Ends an attack or its pick with the card back in its player's hand. */
export function giveBack(
  state: GameState,
  { player, card, roundsLeft }: CardPlay,
  now: number,
): GameState {
  const back: HeldCard = { card, faceUp: true, roundsLeft: roundsLeft ?? null };
  return endStep(
    {
      ...state,
      players: state.players.map((p) =>
        p.id === player ? { ...p, hand: [...p.hand, back] } : p,
      ),
    },
    now,
  );
}

/**
 * Ends whatever waits on the leaver. An attack on them goes back to the
 * player who played it; one they played, sent or deflected is discarded
 * (owner decision 31). Someone else's Pressure goes back to its player when
 * the turn player leaves (owner's answer, 2026-12-20).
 */
function endWaiting(
  state: GameState,
  player: PlayerId,
  now: number,
): GameState {
  const { phase } = state;
  const turnPlayer = state.turn?.player;
  if (phase.kind === "reaction" || phase.kind === "choosingRedirectTarget") {
    const { attack } = phase;
    // Without `caster`, a save from when only the turn player could attack.
    const caster = attack.caster ?? turnPlayer ?? attack.from;
    const back = () => giveBack(state, { ...attack, player: caster }, now);
    if (player === caster || player === attack.from) return endStep(state, now);
    if (player === attack.target) return back();
    if (attack.chain.some((link) => link.by === player))
      return endStep(state, now);
    return player === turnPlayer ? back() : state;
  }
  if (
    phase.kind === "choosingTarget" &&
    player === turnPlayer &&
    player !== phase.play.player
  )
    return giveBack(state, phase.play, now);
  if (phase.kind === "choosingSteal" && player === stealVictim(state)) {
    // Like an attack on the leaver: the Card Steal goes back to the thief,
    // who after a Reverse or Deflect is the redirector, even when the leaver
    // is the turn player (owner decision 45).
    const thief = phase.play.player;
    return endStep(
      {
        ...state,
        players: state.players.map((p) =>
          p.id === thief && !p.hand.some((h) => h.card === "card-steal")
            ? { ...p, hand: [...p.hand, toHeldCard("card-steal")] }
            : p,
        ),
      },
      now,
    );
  }
  const owner =
    phase.kind === "choosingTarget" ||
    phase.kind === "choosingPosition" ||
    phase.kind === "choosingLetter" ||
    phase.kind === "choosingSteal"
      ? phase.play.player
      : phase.kind === "afterMiss" || phase.kind === "cutInGuess"
        ? phase.player
        : null;
  // The turn player leaving ends any step too: their turn passes next.
  return owner !== null && (player === owner || player === turnPlayer)
    ? endStep(state, now)
    : state;
}

/**
 * A choice the leave left with nothing to pick: no target or no redirect
 * target. A Deflect with nobody else left falls back on the attacker when it
 * can (owner decision 99). Otherwise `end` cancels the play: a leave discards
 * its card, as for a leaving deflector (owner decisions 31 and 37).
 */
export function endDeadEnd(
  state: GameState,
  meta: ActionMeta,
  end: (state: GameState) => GameState = (s) => endStep(s, meta.now),
): GameState {
  const { phase } = state;
  if (phase.kind === "choosingRedirectTarget") {
    const back = deflectFallback(state, phase.attack);
    if (back) return startAttack(state, back, meta);
  }
  const stuck =
    (phase.kind === "choosingTarget" ||
      phase.kind === "choosingRedirectTarget") &&
    hostView(state).targets.length === 0;
  return stuck ? end(state) : state;
}

/** Details may point at a card or an attack that is gone; the host is in the menu anyway. */
export function closeDetails(state: GameState, now: number): GameState {
  return setPauseReason(
    { ...state, cardDetails: null },
    "cardDetails",
    false,
    now,
  );
}

/**
 * Takes the player out with their hand, waiting cards, effects and banned
 * letters. The rotation's starter moves back one seat, so the next round
 * starts with the player who sat after them (rules.md, Streaks).
 */
function remove(state: GameState, player: PlayerId, now: number): GameState {
  const { players, round } = state;
  const i = players.findIndex((p) => p.id === player);
  const before = players[(i - 1 + players.length) % players.length]?.id;
  const next: GameState = {
    ...state,
    players: players.filter((p) => p.id !== player),
    pendingCards: state.pendingCards.filter((p) => p.player !== player),
    effects: state.effects.filter((e) => e.from !== player && e.on !== player),
    round: round && {
      ...round,
      banned: round.banned.filter((b) => b.by !== player),
      startingPlayer:
        round.startingPlayer === player && before !== undefined
          ? before
          : round.startingPlayer,
    },
  };
  return closeDetails(next, now);
}

/**
 * screens.md, Corrections during a game, Player leaves: removed from the
 * turn order, the scoreboard and the podium. Not when it would leave fewer
 * than two present players.
 */
export default {
  playerLeaves(state, { player, now, seed }) {
    const { players, phase } = state;
    const i = players.findIndex((p) => p.id === player);
    if (i === -1 || tooFewWithout(state, player)) return state;
    if (!leavable.includes(phase.kind)) return state;
    const after = players[(i + 1) % players.length]?.id ?? player;

    const removed = endDeadEnd(
      remove(endWaiting(state, player, now), player, now),
      { now, seed },
    );
    if (phase.kind === "shop")
      return leaveShop(state, removed, player, { now, seed });
    if (phase.kind === "roundEnd") return removed;
    const end = roundOver(removed);
    if (end) return closeRound(removed, end);
    if (state.turn?.player === player) {
      // Hooks read who played last: the seat before the leaver stands in, so
      // the walk starts where the leaver sat (owner decision 46).
      const before = players[(i - 1 + players.length) % players.length]?.id;
      const turn = removed.turn && {
        ...removed.turn,
        player: before ?? removed.turn.player,
      };
      return startTurnFrom({ ...removed, turn }, after, now);
    }
    return removed;
  },
} satisfies ActionHandlers;
