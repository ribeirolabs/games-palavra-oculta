import { useShortcuts } from "../../../hooks/useShortcuts";
import type { Moment } from "../../moment";
import { canUndo, undoKeys } from "../../undo";

/** `Ctrl Z` and `Cmd Z` in every moment; the turn's line shows the button. Not while a guess is open, even when its input lost the focus. */
const Undo: Moment = ({ view, dispatch, panel }) => {
  const undo = () => dispatch({ type: "undo" });
  useShortcuts(
    canUndo(view) && panel !== "guess"
      ? Object.fromEntries(undoKeys.map((k) => [k, undo]))
      : {},
    { capture: true },
  );
  return null;
};

export default Undo;
