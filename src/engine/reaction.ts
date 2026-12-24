import { startCancelWindow } from "./cancelWindow";
import { getCard } from "./cards";
import { redirectSeconds } from "./cardScene";
import { config } from "./config";
import { defenses } from "./deck";
import { revealSeconds } from "./defenseReveal";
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

  const hand = state.players.find((p) => p.id === attack.target)?.hand ?? [];
  const faceDown = hand.flatMap((h, i) =>
    isDefense(h.card) && !h.faceUp ? [i] : [],
  );
  const open: GameState = {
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
  const paused = setPauseReason(open, "reaction", true, meta.now);
  // No `onExpire`: at zero the attack waits for the host.
  const started = startTimer(
    paused,
    "countdown",
    {
      kind: "reaction",
      owner: attack.target,
      durationMs: config.defenseCountdownSeconds * 1000,
    },
    meta.now,
  );
  return holdForReveal(started, attack, faceDown, meta.now);
}

/**
 * The 5 seconds wait for the scene of a redirect in this same action, then for
 * the target's `faceDown` defenses to turn up. A countdown that starts stopped
 * waits for nothing: they are just open.
 */
function holdForReveal(
  state: GameState,
  attack: Attack,
  faceDown: number[],
  now: number,
): GameState {
  const timer = state.countdown;
  if (!timer || timer.endsAt === null) return state;
  const redirect = state.events.find((e) => e.kind === "attackRedirected");
  const before =
    redirect?.kind === "attackRedirected"
      ? redirectSeconds(redirect.defense)
      : faceDown.length > 0
        ? config.defenseRevealSeconds.arrive
        : 0;
  const ms = Math.round((before + revealSeconds(faceDown.length)) * 1000);
  if (ms === 0) return state;
  const held: GameState = {
    ...state,
    countdown: { ...timer, endsAt: timer.endsAt + ms, heldUntil: now + ms },
  };
  if (faceDown.length === 0) return held;
  return {
    ...held,
    phase: { kind: "reaction", attack, revealed: faceDown },
    events: [
      ...held.events,
      {
        id: held.nextId,
        kind: "defensesRevealed",
        attack,
        revealed: faceDown,
      },
    ],
    nextId: held.nextId + 1,
  };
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
