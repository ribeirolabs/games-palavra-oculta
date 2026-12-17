import { passTheTurn } from "../turn";
import type {
  CardDefinition,
  GameState,
  Letter,
  PlayerId,
  RoundState,
} from "../types";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("") as readonly Letter[];

// Nobody has called, removed or banned it (owner decision 19).
function free(round: RoundState, letter: Letter): boolean {
  return (
    !round.called.includes(letter) &&
    !round.removed.includes(letter) &&
    !round.banned.some((ban) => ban.letter === letter)
  );
}

/**
 * The seats the turn has just come round to: after the last turn player, up
 * to and including `player`. Out players are passed over without hooks, so
 * their seats are counted here. Only `player` when the last turn is unknown.
 */
function seatsReached(state: GameState, player: PlayerId): PlayerId[] {
  const ids = state.players.map((p) => p.id);
  const from = state.turn ? ids.indexOf(state.turn.player) : -1;
  const to = ids.indexOf(player);
  if (from === -1 || to === -1) return [player];
  const reached: PlayerId[] = [];
  for (let i = 1; i <= ids.length; i++) {
    const id = ids[(from + i) % ids.length];
    if (id === undefined) break;
    reached.push(id);
    if (id === player) break;
  }
  return reached;
}

/**
 * Played in the pause after a miss: bans a free letter for everyone else and
 * ends the turn. No single target, so no defense. The ban lifts when the
 * banner's next turn would start, or with the round.
 */
const bannedLetter: CardDefinition = {
  id: "banned-letter",
  type: "attack",
  timing: "afterMiss",
  needs: "letter",

  canPlay: ({ round }) =>
    round !== null && alphabet.some((letter) => free(round, letter)),

  play(state, { player }, meta, choice) {
    const { round } = state;
    if (!round || choice?.kind !== "letter" || !free(round, choice.letter))
      return state;
    const next: GameState = {
      ...state,
      round: {
        ...round,
        banned: [...round.banned, { letter: choice.letter, by: player }],
      },
    };
    return passTheTurn(next, meta.now);
  },

  turnStart(state, player) {
    const { round } = state;
    if (!round || round.banned.length === 0) return { state, skip: false };
    const reached = seatsReached(state, player);
    const banned = round.banned.filter((ban) => !reached.includes(ban.by));
    if (banned.length === round.banned.length) return { state, skip: false };
    return { state: { ...state, round: { ...round, banned } }, skip: false };
  },
};

export default bannedLetter;
