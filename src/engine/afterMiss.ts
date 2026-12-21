import { getCard } from "./cards";
import { afterWipe } from "./cards/all-or-nothing";
import { config } from "./config";
import { setPauseReason, startTimer } from "./timer";
import type { ActionMeta, GameState, PlayerId } from "./types";

export type OfferAfterMiss = (
  state: GameState,
  player: PlayerId,
  meta: ActionMeta,
) => GameState | null;

/**
 * Called by letters and guesses after a miss is counted and before the turn
 * passes. Returns the state in the `afterMiss` phase when the player can use
 * an after-miss card, or `null`, and then the caller passes the turn:
 * `offerAfterMiss(next, player, action) ?? passTheTurn(...)`.
 * The pause stops the turn timer; its countdown has no `onExpire`, so at zero
 * it waits for the host to play a card or move on (`declineAfterMiss`).
 */
export const offerAfterMiss: OfferAfterMiss = (state, player, { now }) => {
  // Only the turn player's miss: a Cut In miss lets the turn continue.
  if (state.turn?.player !== player) return null;
  const owner = state.players.find((p) => p.id === player);
  // A miss that puts the player out leaves nothing to save.
  if (!owner || owner.out) return null;
  const cards = owner.hand
    .map((held) => held.card)
    .filter((card) => {
      const definition = getCard(card);
      return (
        definition?.timing === "afterMiss" && definition.canPlay(state, player)
      );
    });
  if (cards.length === 0) return null;
  const missed = state.events.find(
    (e) => e.kind === "letterMissed" && e.player === player,
  );
  const paused = setPauseReason(
    {
      ...state,
      phase: {
        kind: "afterMiss",
        player,
        cards,
        ...(missed?.kind === "letterMissed" && { missed: missed.letter }),
      },
    },
    "afterMiss",
    true,
    now,
  );
  return startTimer(
    paused,
    "countdown",
    {
      kind: "afterMiss",
      owner: player,
      durationMs: config.afterMissSeconds * 1000,
    },
    // Only this countdown waits: the turn timer above stops at the real `now`.
    // Nor does it count while the wrong letter's scene still hides the prompt.
    Math.max(
      afterWipe(state, player, now, false),
      now + (missed ? config.wrongLetterSceneMs : 0),
    ),
  );
};
