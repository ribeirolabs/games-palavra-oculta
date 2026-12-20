import type { HostAction } from "../../components/HostControls/HostControls";
import type { HostView } from "../../engine/types";
import { t } from "../../i18n";
import type { Dispatch } from "../../storage/useGame";
import { canUndo, undoAria, undoDetail } from "../undo";

/** Desfazer for a moment's control line. Its keys are the undo moment's. */
export function undoAction(view: HostView, dispatch: Dispatch): HostAction {
  const what = undoDetail(view);
  return {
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
}
