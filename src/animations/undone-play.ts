import { useCallback, useState } from "react";

import type { PlayerId, PublicView } from "../engine/types";

// An undo has no event, so its scenes are told by what changed between two views.

export const handOf = (view: PublicView, id: PlayerId | undefined) =>
  view.players.find((p) => p.id === id)?.hand ?? [];

/** What opens over the stage sits under the scene's layer. */
export const covered = (view: PublicView) =>
  view.cardDetails !== null ||
  view.pauseReasons.some((reason) => reason === "menu" || reason === "peek");

/** What a scene without an event stands on: it stops when any of this changes. */
export const ground = (view: PublicView) =>
  JSON.stringify([
    view.events,
    view.phase,
    view.turn?.player,
    handOf(view, view.turn?.player),
    view.tiles,
    covered(view),
  ]);

/**
 * The scene `sceneOf` finds between a view and the one before, until it ends or
 * the game moves on. It compares them while rendering, so a scene that has to
 * stop is gone before another one measures the stage. Each one mounts anew, by `key`.
 */
export function useUndone<S extends { after: PublicView }>(
  view: PublicView,
  sceneOf: (before: PublicView, after: PublicView) => S | null,
) {
  const [{ last, scene, plays }, setState] = useState<{
    last: PublicView;
    scene: S | null;
    /** Scenes so far. */
    plays: number;
  }>({ last: view, scene: null, plays: 0 });
  if (last !== view) {
    const started = sceneOf(last, view);
    setState({
      last: view,
      scene:
        started ??
        (scene && ground(scene.after) === ground(view) ? scene : null),
      plays: started ? plays + 1 : plays,
    });
  }
  const onDone = useCallback(
    () => setState((state) => ({ ...state, scene: null })),
    [],
  );
  return { scene, key: plays, onDone };
}

export interface UndonePlay {
  card: "double" | "all-or-nothing";
  /** Where the card is back in the turn player's hand. */
  index: number;
  /** Another Double is still on. */
  second: boolean;
}

/** The turn player's Double or Tudo ou nada whose play this change took back. */
export function undonePlay(
  before: PublicView,
  after: PublicView,
): UndonePlay | null {
  const player = after.turn?.player;
  const played = before.effects.at(-1);
  const same = (read: (view: PublicView) => unknown) =>
    JSON.stringify(read(before)) === JSON.stringify(read(after));
  if (
    !player ||
    played?.on !== player ||
    (played.card !== "double" && played.card !== "all-or-nothing") ||
    after.events.length > 0 ||
    after.phase.kind !== "turn" ||
    !same((view) => [view.roundNumber, view.turn?.player, view.tiles]) ||
    JSON.stringify(before.effects.slice(0, -1)) !==
      JSON.stringify(after.effects)
  )
    return null;
  const { card } = played;
  const held = (view: PublicView) =>
    handOf(view, player).filter((c) => !c.faceDown && c.card === card).length;
  if (held(after) !== held(before) + 1) return null;
  return {
    card,
    index: handOf(after, player).findIndex(
      (c) => !c.faceDown && c.card === card,
    ),
    second:
      card === "double" &&
      after.effects.some((e) => e.card === card && e.on === player),
  };
}
