import type { HostAction } from "../../components/HostControls/HostControls";
import { UndoIcon } from "../../components/HostControls/UndoIcon";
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
    icon: <UndoIcon />,
    disabled: !canUndo(view),
    onClick: () => {
      dispatch({ type: "undo" });
      // A focused Desfazer would take the next Space or Enter as another undo.
      if (document.activeElement instanceof HTMLButtonElement)
        document.activeElement.blur();
    },
  };
}
