import {
  HostControls,
  type HostAction,
} from "../../components/HostControls/HostControls";
import type { HostView } from "../../engine/types";
import { t } from "../../i18n";
import type { Dispatch } from "../../storage/useGame";
import { canUndo, undoAria, undoDetail } from "../undo";
import { togglePause, turnState } from "./turnState";

/** The turn's control line while no word guess is open. */
export function TurnControls({
  view,
  now,
  dispatch,
  onGuess,
  onCards,
}: {
  view: HostView;
  now: number;
  dispatch: Dispatch;
  onGuess: () => void;
  onCards: () => void;
}) {
  const { locked, paused, atZero, limited, canPass } = turnState(view, now);
  const player = view.players.find((p) => p.id === view.turn?.player);
  const name = player?.name ?? "";
  const playableSlots = (player?.hand ?? []).flatMap((held, i) =>
    !held.faceDown && view.playable.includes(held.card) ? [i + 1] : [],
  );
  const passTurn = () => dispatch({ type: "passTurn" });
  const onMenu = () =>
    dispatch({ type: "setPause", reason: "menu", paused: true });

  const guessAction = (tone: HostAction["tone"]): HostAction => ({
    label: t("ui-host-controls.guessWord"),
    keys: [t("ui-host-controls.keyEnter")],
    shortcut: "Enter",
    tone,
    disabled: locked,
    onClick: onGuess,
  });
  const passAction = (tone?: HostAction["tone"]): HostAction => ({
    label: t("ui-host-controls.passTurn"),
    keys: [t("ui-host-controls.keyPass")],
    shortcut: "Shift+ArrowRight",
    tone,
    disabled: !canPass,
    onClick: passTurn,
  });
  // wire-card-play adds the digit chips with their keys and reads the panel.
  const cards: HostAction[] =
    playableSlots.length > 0
      ? [
          {
            label: t("ui-host-controls.cards"),
            disabled: locked,
            onClick: onCards,
          },
        ]
      : [];
  // Its keys are the undo moment's.
  const what = undoDetail(view);
  const undoAction: HostAction = {
    label: what ? t("wire-undo.undoWhat", { what }) : t("wire-undo.undo"),
    shortLabel: what ? t("wire-undo.undo") : undefined,
    keys: [t("ui-host-controls.keyUndo")],
    shortcut: undoAria,
    icon: (
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
        <path
          d="M9 3L3 9l6 6M4 9h10a6 6 0 0 1 0 12H8"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        />
      </svg>
    ),
    disabled: !canUndo(view),
    onClick: () => {
      dispatch({ type: "undo" });
      // A focused Desfazer would take the next Space or Enter as another undo.
      if (document.activeElement instanceof HTMLButtonElement)
        document.activeElement.blur();
    },
  };
  const running: HostAction[] = [
    ...cards,
    {
      label: t(paused ? "ui-host-controls.resume" : "ui-host-controls.pause"),
      keys: [t("ui-host-controls.keySpace")],
      shortcut: "Space",
      onClick: () => togglePause(view, dispatch),
    },
    passAction(),
    undoAction,
  ];

  if (paused) {
    return (
      <HostControls
        lead={guessAction("outline")}
        status={{ text: t("ui-host-controls.paused"), tone: "quiet" }}
        actions={running}
        onMenu={onMenu}
      />
    );
  } else if (atZero) {
    return (
      <HostControls
        tone="danger"
        status={{
          text: t("ui-host-controls.timeUp", { name }),
          tone: "danger",
        }}
        actions={[guessAction("accent"), passAction("danger"), undoAction]}
        onMenu={onMenu}
      />
    );
  } else if (limited) {
    return (
      <HostControls
        // The stage lights the player's panel, so the line names no one.
        status={{ text: t("ui-host-controls.noLetters") }}
        actions={[guessAction("outline"), ...running]}
        onMenu={onMenu}
      />
    );
  } else {
    return (
      <HostControls
        lead={guessAction("outline")}
        actions={running}
        onMenu={onMenu}
      />
    );
  }
}
