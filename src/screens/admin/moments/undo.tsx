import { tv } from "tailwind-variants";

import { keyChip } from "../../../components/AdminMoment/variants";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment } from "../../moment";
import { canUndo, undoAria, undoDetail, undoKeys } from "../../undo";

const button = tv({
  base: "flex min-h-10 w-full flex-none items-center justify-center gap-2 rounded-lg border-2 px-2.5 font-ui text-[15px]/5 font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
  variants: {
    disabled: {
      false: "cursor-pointer border-iron-685 text-cream-300",
      true: "cursor-default border-iron-800 bg-iron-910 text-iron-440",
    },
  },
});

/** Desfazer under the players column, in every phase; `Ctrl Z` and `Cmd Z` press it. */
const Undo: Moment = ({ view, dispatch }) => {
  const enabled = canUndo(view);
  const undo = () => dispatch({ type: "undo" });
  const click = () => {
    undo();
    // A focused Desfazer would take the next Space or Enter as another undo.
    if (document.activeElement instanceof HTMLButtonElement)
      document.activeElement.blur();
  };
  useShortcuts(
    enabled ? Object.fromEntries(undoKeys.map((k) => [k, undo])) : {},
    { capture: true },
  );
  const detail = undoDetail(view);

  return (
    <button
      type="button"
      disabled={!enabled}
      aria-keyshortcuts={undoAria}
      onClick={click}
      className={button({ disabled: !enabled })}
    >
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        className="flex-none"
      >
        <path
          d="M9 3L3 9l6 6M4 9h10a6 6 0 0 1 0 12H8"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        />
      </svg>
      <span className="truncate">
        {t("wire-undo.undo")}
        {/* The space outside the span, so the button's name keeps it too. */}
        {detail && (
          <>
            {" "}
            <span
              className={enabled ? "font-normal text-brass-305" : "font-normal"}
            >
              {`· ${detail}`}
            </span>
          </>
        )}
      </span>
      <span aria-hidden="true" className={keyChip}>
        {t("ui-host-controls.keyUndo")}
      </span>
    </button>
  );
};

export default Undo;
