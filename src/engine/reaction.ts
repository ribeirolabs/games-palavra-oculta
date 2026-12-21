import { startCancelWindow } from "./cancelWindow";
import { getCard } from "./cards";
import { config } from "./config";
import { defenses } from "./deck";
import { setPauseReason, startTimer } from "./timer";
import type { ActionMeta, Attack, CardId, GameState, PlayerId } from "./types";

// cards.md, Hidden defense cards: an attack on a player with a defense opens a
// countdown; at zero it waits for the host. Every reaction timer starts and
// stops here, never in a card.

const isDefense = (card: CardId) =>
  (defenses as readonly CardId[]).includes(card);

/** Face up or down: a defense revealed by an earlier attack still counts. */
export function hasDefense(state: GameState, player: PlayerId): boolean {
  const owner = state.players.find((p) => p.id === player);
  return owner?.hand.some((h) => isDefense(h.card)) ?? false;
}

/** The one entry for a new attack: from choosing a target or a redirect. */
export function startAttack(
  state: GameState,
  attack: Attack,
  meta: ActionMeta,
): GameState {
  if (!hasDefense(state, attack.target)) return landAttack(state, attack, meta);

  const revealed: GameState = {
    ...state,
    phase: { kind: "reaction", attack },
    players: state.players.map((p) =>
      p.id === attack.target
        ? {
            ...p,
            hand: p.hand.map((h) =>
              isDefense(h.card) ? { ...h, faceUp: true } : h,
            ),
          }
        : p,
    ),
  };
  const paused = setPauseReason(revealed, "reaction", true, meta.now);
  // No `onExpire`: at zero the attack waits for the host.
  return startTimer(
    paused,
    "countdown",
    {
      kind: "reaction",
      owner: attack.target,
      durationMs: config.defenseCountdownSeconds * 1000,
    },
    meta.now,
  );
}

/** The attack hits: closes any window, then runs the attack card's rules. */
export function landAttack(
  state: GameState,
  attack: Attack,
  meta: ActionMeta,
): GameState {
  const closed = setPauseReason(
    { ...state, countdown: null, phase: { kind: "turn" } },
    "reaction",
    false,
    meta.now,
  );
  const hit: GameState = {
    ...closed,
    events: [
      ...closed.events,
      { id: closed.nextId, kind: "attackHit", attack },
    ],
    nextId: closed.nextId + 1,
  };
  const definition = getCard(attack.card);
  if (!definition) return hit;
  const landed = definition.play(
    hit,
    { player: attack.from, card: attack.card },
    meta,
    { kind: "target", target: attack.target },
  );
  // A pick opened by a landing (Card Steal) gets its own cancel window after a
  // countdown or a redirect; straight from the target pick, the play's carries
  // on (owner decisions 200 and 202). The turn timer runs again by now.
  return "play" in landed.phase && state.phase.kind !== "choosingTarget"
    ? startCancelWindow(landed, meta.now)
    : landed;
}
