import { useShortcuts } from "../../../hooks/useShortcuts";
import type { Moment } from "../../moment";
import { canUndo, undoKeys } from "../../undo";

/** `Ctrl Z` and `Cmd Z` in every moment; the turn's line shows the button. Typing in an input is left alone. */
const Undo: Moment = ({ view, dispatch }) => {
  const undo = () => dispatch({ type: "undo" });
  useShortcuts(
    canUndo(view) ? Object.fromEntries(undoKeys.map((k) => [k, undo])) : {},
    { capture: true },
  );
  return null;
};

export default Undo;
