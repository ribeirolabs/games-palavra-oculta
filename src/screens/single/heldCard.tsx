import type { ReactNode } from "react";

import { HostControls } from "../../components/HostControls/HostControls";
import { IncomingCard } from "../../components/IncomingCard/IncomingCard";
import type { HostView } from "../../engine/types";
import { isHeldCard } from "../../engine/view";
import { useRevealing } from "../../hooks/useRevealing";
import { useShortcuts } from "../../hooks/useShortcuts";
import { t } from "../../i18n";
import type { Dispatch } from "../../storage/useGame";
import { PausedLine } from "./PausedLine";
import { undoAction } from "./undoAction";

/**
 * A streak or prize card shown until Continuar, drawn by the turn's own
 * stage, so the stage under it never remounts (a second stage would restart
 * every animation on it). A round end keeps the choice moment's stage. `null` when none is held, or while its
 * scene still plays. Call it before any return: it must be mounted when the
 * card arrives.
 */
export function useHeldCard(
  view: HostView,
  dispatch: Dispatch,
): { overlay: ReactNode; controls: ReactNode; inert: boolean } | null {
  const revealing = useRevealing(view);
  const pending = view.pendingCards[0];
  const held =
    !revealing && pending && isHeldCard(pending, view.players) ? pending : null;
  // Only the layers above this one: `isCovered` also counts the card.
  const inert =
    view.cardDetails !== null ||
    view.pauseReasons.includes("menu") ||
    view.pauseReasons.includes("peek");
  // The engine refuses Continuar under the host's pause.
  const paused = view.pauseReasons.includes("manual");
  const resume = () =>
    dispatch({ type: "setPause", reason: "manual", paused: false });
  const keep = () => {
    const owner = view.players.find((p) => p.id === held?.player);
    if (held && owner)
      dispatch({
        type: "resolveIncomingCard",
        pending: held.id,
        discard: owner.hand.length,
      });
  };
  useShortcuts(
    !held || inert ? {} : paused ? { Space: resume } : { Enter: keep },
    { capture: true },
  );
  if (!held) return null;

  const owner = view.players.find((p) => p.id === held.player);
  return {
    inert,
    overlay: (
      <IncomingCard
        step="reveal"
        playerName={owner?.name ?? held.player}
        card={held.card}
        source={held.source}
        hand={owner?.hand ?? []}
        onOpenCard={() =>
          dispatch({
            type: "openCardDetails",
            details: { kind: "pending", id: held.id },
          })
        }
      />
    ),
    controls: paused ? (
      <PausedLine view={view} dispatch={dispatch} />
    ) : (
      <HostControls
        tone="gold"
        actions={[
          {
            label: t("ui-host-controls.resume"),
            keys: [t("ui-host-controls.keyEnter")],
            shortcut: "Enter",
            tone: "gold",
            onClick: keep,
          },
          undoAction(view, dispatch),
        ]}
        onMenu={() =>
          dispatch({ type: "setPause", reason: "menu", paused: true })
        }
      />
    ),
  };
}
