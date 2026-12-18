import { tv } from "tailwind-variants";

import { key } from "../../../components/HostControls/variants";
import { useShortcuts } from "../../../hooks/useShortcuts";
import { t } from "../../../i18n";
import type { Moment } from "../../moment";
import { canUndo, undoAria, undoDetail, undoKeys } from "../../undo";

const button = tv({
  base: "flex h-14 w-[330px] items-center justify-center gap-2.5 rounded-[10px] border-2 px-3.5 font-ui text-lg/[1.1] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-260",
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
    <div className="absolute bottom-5 left-5 flex h-16 w-[332px] items-end">
      <button
        type="button"
        disabled={!enabled}
        aria-keyshortcuts={undoAria}
        onClick={click}
        className={button({ disabled: !enabled })}
      >
        <svg
          aria-hidden="true"
          width="20"
          height="20"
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
        <span>
          {t("wire-undo.undo")}
          {/* The space outside the span, so the button's name keeps it too. */}
          {detail && (
            <>
              {" "}
              <span
                className={
                  enabled ? "font-normal text-brass-305" : "font-normal"
                }
              >
                {`· ${detail}`}
              </span>
            </>
          )}
        </span>
        <span aria-hidden="true" className={key()}>
          {t("ui-host-controls.keyUndo")}
        </span>
      </button>
    </div>
  );
};

export default Undo;
